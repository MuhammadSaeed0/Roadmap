import '../../../core/i18n/design-strings';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, HostListener, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ApiService } from '../../../core/api.service';
import { ApiError } from '../../../core/api-error';
import { CONCEPTS } from '../../../core/design/design.concepts';
import {
  CONCEPT_IDS, CURRENT_DESIGN, ConceptId, DesignConfig, LandingSectionId, SiteDesignVersion, TOKEN_KEYS, TokenKey, normalizeDesign,
} from '../../../core/design/design.model';
import { DESIGN_MESSAGE } from '../../../core/design/design.service';
import { FormatDatePipe, TranslatePipe } from '../../../core/i18n/pipes';
import { I18nService } from '../../../core/i18n/i18n.service';
import { createLoader } from '../../../core/loader';
import { ConfirmService, ToastService } from '../../../core/ui-services';
import { IconComponent } from '../../../shared/icon.component';
import { DesignTabsComponent } from './design-tabs.component';

type Theme = 'light' | 'dark';
type PreviewPage = 'landing' | 'dashboard' | 'topic';
type Device = 'phone' | 'tablet' | 'desktop';

/** The values styles.css gives each token, shown when a design doesn't change it. */
const DEFAULT_TOKENS: Record<Theme, Record<TokenKey, string>> = {
  light: {
    bg: '#f4f6fb', surface: '#ffffff', 'surface-2': '#f2f5fa', 'surface-3': '#e7ecf4', border: '#e3e8f0', 'border-strong': '#cdd5e1',
    text: '#0f172a', 'text-2': '#3f4b5f', muted: '#5f6b80', accent: '#4f46e5', 'accent-hover': '#4338ca', 'accent-soft': '#eef0ff',
    'accent-text': '#4338ca', 'on-accent': '#ffffff',
  },
  dark: {
    bg: '#0a0f1e', surface: '#111a2d', 'surface-2': '#162038', 'surface-3': '#1d2945', border: '#22304d', 'border-strong': '#334566',
    text: '#e7ecf6', 'text-2': '#bac4d8', muted: '#8f9bb6', accent: '#818cf8', 'accent-hover': '#a5b4fc', 'accent-soft': '#1f2547',
    'accent-text': '#b4bcff', 'on-accent': '#0b1020',
  },
};
/** Text and background pairs that must stay readable (WCAG AA, 4.5:1). */
const PAIRS: [TokenKey, TokenKey][] = [['text', 'bg'], ['text', 'surface'], ['text-2', 'surface'], ['muted', 'surface'], ['on-accent', 'accent'], ['accent-text', 'surface']];
const PAGE_PATHS: Record<PreviewPage, string> = { landing: '/admin/design/landing', dashboard: '/', topic: '/topics/1' };
const WIDTHS: Record<Device, number> = { phone: 390, tablet: 768, desktop: 1440 };
const HISTORY_LIMIT = 60;

function luminance(hex: string): number {
  const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/**
 * The owner's design studio: change colours, type, shape, the menu and page layouts and the order of the front
 * page's sections, see the real pages change at once in a frame, keep versions, and publish one for every visitor.
 * Nothing reaches visitors until Publish; Undo/Redo cover every change; earlier versions can be published again.
 */
@Component({
  selector: 'app-design-studio-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, TranslatePipe, FormatDatePipe, DesignTabsComponent],
  styleUrl: './design-studio.page.css',
  templateUrl: './design-studio.page.html',
})
export default class DesignStudioPage {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  protected readonly i18n = inject(I18nService);
  private readonly sanitizer = inject(DomSanitizer);

  protected readonly concepts = CONCEPT_IDS;
  protected readonly tokenKeys = TOKEN_KEYS;
  protected readonly pages: PreviewPage[] = ['landing', 'dashboard', 'topic'];
  protected readonly devices: Device[] = ['phone', 'tablet', 'desktop'];

  // ----- the design being edited, with undo/redo -----
  protected readonly draft = signal<DesignConfig>(CURRENT_DESIGN);
  private readonly past = signal<DesignConfig[]>([]);
  private readonly future = signal<DesignConfig[]>([]);
  protected readonly canUndo = computed(() => this.past().length > 0);
  protected readonly canRedo = computed(() => this.future().length > 0);
  protected readonly name = signal('');
  /** The version being edited, when it is a draft that can be saved in place. */
  protected readonly editing = signal<SiteDesignVersion | null>(null);
  private readonly savedState = signal(JSON.stringify({ name: '', config: CURRENT_DESIGN }));
  protected readonly dirty = computed(() => JSON.stringify({ name: this.name(), config: this.draft() }) !== this.savedState());
  protected readonly busy = signal(false);

  protected readonly versions = createLoader(() => this.api.designVersions());
  protected readonly live = computed(() => this.versions.value()?.find(v => v.status === 'Published') ?? null);

  // ----- preview -----
  protected readonly theme = signal<Theme>('light');
  protected readonly page = signal<PreviewPage>('landing');
  protected readonly device = signal<Device>('desktop');
  protected readonly width = computed(() => WIDTHS[this.device()]);
  private readonly frameBox = viewChild<ElementRef<HTMLElement>>('frameBox');
  private readonly frame = viewChild<ElementRef<HTMLIFrameElement>>('frame');
  private readonly boxWidth = signal(900);
  protected readonly scale = computed(() => Math.min(1, Math.max(0.2, this.boxWidth() / this.width())));
  private readonly urls = new Map<string, SafeResourceUrl>();
  protected readonly frameSrc = computed(() => {
    const path = `${PAGE_PATHS[this.page()]}?design-preview=draft`;
    let u = this.urls.get(path);
    if (!u) { u = this.sanitizer.bypassSecurityTrustResourceUrl(path); this.urls.set(path, u); }
    return u;
  });

  protected readonly tokenValue = (theme: Theme, key: TokenKey) => this.draft()[theme][key] ?? DEFAULT_TOKENS[theme][key];
  protected readonly lowContrast = computed(() => {
    const out: { theme: Theme; fg: TokenKey; bg: TokenKey; ratio: string }[] = [];
    for (const theme of ['light', 'dark'] as Theme[])
      for (const [fg, bg] of PAIRS) {
        const ratio = contrast(this.tokenValue(theme, fg), this.tokenValue(theme, bg));
        if (ratio < 4.5) out.push({ theme, fg, bg, ratio: ratio.toFixed(1) });
      }
    return out;
  });

  constructor() {
    // The preview frame asks for the draft when it is ready; after that every change is sent as it happens.
    const onMessage = (e: MessageEvent) => {
      const win = this.frame()?.nativeElement.contentWindow;
      if (e.origin !== location.origin || !win || e.source !== win) return;
      if ((e.data as { type?: string })?.type === DESIGN_MESSAGE + '-ready') this.send();
    };
    window.addEventListener('message', onMessage);
    effect(() => { this.draft(); untracked(() => this.send()); });
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(en => this.boxWidth.set(en[0].contentRect.width)) : null;
    effect(() => { const box = this.frameBox(); if (box) untracked(() => observer?.observe(box.nativeElement)); });
    inject(DestroyRef).onDestroy(() => { window.removeEventListener('message', onMessage); observer?.disconnect(); });
    // The editor starts from the live design, so a first change is a change to what visitors see.
    effect(() => {
      const live = this.live();
      if (live && untracked(() => !this.dirty() && !this.editing() && !this.past().length)) untracked(() => this.open(live));
    });
  }

  private send(): void {
    this.frame()?.nativeElement.contentWindow?.postMessage({ type: DESIGN_MESSAGE, config: this.draft() }, location.origin);
  }

  // ----- editing -----
  protected change(patch: Partial<DesignConfig>): void {
    const next = normalizeDesign({ ...this.draft(), ...patch });
    if (JSON.stringify(next) === JSON.stringify(this.draft())) return;
    this.past.update(p => [...p, this.draft()].slice(-HISTORY_LIMIT));
    this.future.set([]);
    this.draft.set(next);
  }

  protected undo(): void {
    const past = this.past();
    if (!past.length) return;
    this.future.update(f => [this.draft(), ...f]);
    this.draft.set(past[past.length - 1]);
    this.past.set(past.slice(0, -1));
  }

  protected redo(): void {
    const [next, ...rest] = this.future();
    if (!next) return;
    this.past.update(p => [...p, this.draft()]);
    this.draft.set(next);
    this.future.set(rest);
  }

  @HostListener('document:keydown', ['$event'])
  protected onKey(e: KeyboardEvent): void {
    if (!(e.ctrlKey || e.metaKey) || (e.target as HTMLElement | null)?.closest('input[type=text], textarea')) return;
    const key = e.key.toLowerCase();
    if (key === 'z' && !e.shiftKey) { e.preventDefault(); this.undo(); }
    else if (key === 'y' || (key === 'z' && e.shiftKey)) { e.preventDefault(); this.redo(); }
  }

  protected startFrom(id: ConceptId): void { this.change({ ...CONCEPTS[id] }); }

  protected setToken(theme: Theme, key: TokenKey, value: string): void {
    this.change({ [theme]: { ...this.draft()[theme], [key]: value } });
  }

  protected clearToken(theme: Theme, key: TokenKey): void {
    const set = { ...this.draft()[theme] };
    delete set[key];
    this.change({ [theme]: set });
  }

  protected moveSection(id: LandingSectionId, by: number): void {
    const list = [...this.draft().sections];
    const from = list.findIndex(s => s.id === id);
    const to = from + by;
    if (from < 0 || to < 0 || to >= list.length) return;
    [list[from], list[to]] = [list[to], list[from]];
    this.change({ sections: list });
  }

  protected toggleSection(id: LandingSectionId): void {
    this.change({ sections: this.draft().sections.map(s => s.id === id ? { ...s, visible: !s.visible } : s) });
  }

  // Native drag and drop: drop a section on another to take its place (the arrow buttons do the same by keyboard).
  private dragging: LandingSectionId | null = null;
  protected dragStart(id: LandingSectionId): void { this.dragging = id; }
  protected drop(target: LandingSectionId, event: DragEvent): void {
    event.preventDefault();
    const id = this.dragging;
    this.dragging = null;
    if (!id || id === target) return;
    const list = this.draft().sections.filter(s => s.id !== id);
    const moved = this.draft().sections.find(s => s.id === id)!;
    list.splice(list.findIndex(s => s.id === target), 0, moved);
    this.change({ sections: list });
  }

  protected num(event: Event): number { return Number((event.target as HTMLInputElement).value); }
  protected value(event: Event): string { return (event.target as HTMLInputElement | HTMLSelectElement).value; }
  protected checked(event: Event): boolean { return (event.target as HTMLInputElement).checked; }

  // ----- versions -----
  protected open(v: SiteDesignVersion): void {
    this.draft.set(normalizeDesign(v.config));
    this.name.set(v.name);
    this.editing.set(v.status === 'Draft' ? v : null);
    this.past.set([]); this.future.set([]);
    this.savedState.set(JSON.stringify({ name: v.name, config: this.draft() }));
  }

  /** Saves the draft in place, or as a new version when it came from a live or archived one. */
  protected async save(asCopy = false): Promise<SiteDesignVersion | null> {
    const name = this.name().trim() || this.i18n.t('design.studio.untitled');
    const body = { name, config: this.draft() };
    this.busy.set(true);
    try {
      const target = this.editing();
      const saved = target && !asCopy ? await this.api.updateDesign(target.id, body) : await this.api.createDesign(body);
      this.editing.set(saved);
      this.name.set(saved.name);
      this.savedState.set(JSON.stringify({ name: saved.name, config: this.draft() }));
      this.toast.success(this.i18n.t('design.studio.saved'));
      void this.versions.reload();
      return saved;
    } catch (e) {
      this.toast.error(this.i18n.errorMessage(ApiError.from(e)));
      return null;
    } finally {
      this.busy.set(false);
    }
  }

  protected async publishCurrent(): Promise<void> {
    if (this.lowContrast().length && !(await this.confirm.ask({ message: this.i18n.t('design.studio.publishLowContrast'), danger: true,
      confirmText: this.i18n.t('design.studio.publish') }))) return;
    if (!(await this.confirm.ask({ message: this.i18n.t('design.studio.publishConfirm'), confirmText: this.i18n.t('design.studio.publish') }))) return;
    const saved = this.dirty() || !this.editing() ? await this.save() : this.editing();
    if (saved) await this.publish(saved, false);
  }

  protected async publish(v: SiteDesignVersion, ask = true): Promise<void> {
    if (ask && !(await this.confirm.ask({ message: this.i18n.t('design.studio.restoreConfirm', { name: v.name }),
      confirmText: this.i18n.t('design.studio.publish') }))) return;
    await this.run(async () => {
      await this.api.publishDesign(v.id);
      this.toast.success(this.i18n.t('design.studio.published'));
      if (this.editing()?.id === v.id) this.editing.set(null);
    });
  }

  protected async remove(v: SiteDesignVersion): Promise<void> {
    if (!(await this.confirm.ask({ message: this.i18n.t('design.studio.deleteConfirm', { name: v.name }), danger: true,
      confirmText: this.i18n.t('common.delete') }))) return;
    await this.run(async () => {
      await this.api.deleteDesign(v.id);
      if (this.editing()?.id === v.id) this.editing.set(null);
    });
  }

  protected async resetSite(): Promise<void> {
    if (!(await this.confirm.ask({ message: this.i18n.t('design.studio.resetConfirm'), danger: true,
      confirmText: this.i18n.t('design.studio.reset') }))) return;
    await this.run(async () => {
      await this.api.resetDesign();
      this.toast.success(this.i18n.t('design.studio.resetDone'));
    });
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    try { await action(); await this.versions.reload(); }
    catch (e) { this.toast.error(this.i18n.errorMessage(ApiError.from(e))); }
    finally { this.busy.set(false); }
  }
}
