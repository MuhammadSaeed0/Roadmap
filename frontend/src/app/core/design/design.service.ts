import { DOCUMENT } from '@angular/common';
import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { AuthService } from '../auth.service';
import { CONCEPT_IDS, CURRENT_DESIGN, ConceptId, DesignConfig, designCss, isCurrentDesign, normalizeDesign } from './design.model';

/** Name of the extra stylesheet (angular.json, inject: false); it is only downloaded when a design needs it. */
export const DESIGN_STYLESHEET = 'design-concepts.css';
export const DESIGN_MESSAGE = 'devpath-design';
const PREVIEW_PARAM = 'design-preview';

/**
 * Draws the site in the published design, or, for the main administrator only, in a design being previewed.
 * The published design arrives inside index.html (written by the server), so visitors make no extra request; with
 * the current design nothing is added to the page at all.
 */
@Injectable({ providedIn: 'root' })
export class DesignService {
  private readonly document = inject(DOCUMENT);
  private readonly auth = inject(AuthService);

  /** The design everyone sees. */
  readonly published = signal<DesignConfig>(this.readPublished());
  /** A concept or draft the owner is looking at in a preview frame; never set for anyone else. */
  private readonly preview = signal<DesignConfig | null>(null);
  readonly config = computed(() => this.preview() ?? this.published());
  readonly previewing = computed(() => this.preview() !== null);
  readonly skins = computed(() => this.config().skins);
  readonly nav = computed(() => this.config().nav);
  readonly hero = computed(() => this.config().hero);
  readonly sections = computed(() => this.config().sections.filter(s => s.visible).map(s => s.id));

  /** ?design-preview=<concept> or =draft (the studio then sends the draft by message), read once on load. */
  private readonly requested = this.readRequestedPreview();

  constructor() {
    effect(() => {
      const config = this.config();
      untracked(() => this.apply(config));
    });
    if (this.requested) {
      // Only the owner may see unpublished designs; the server refuses drafts to everyone else as well.
      effect(() => {
        if (!this.auth.isOwner()) return;
        untracked(() => {
          if (this.requested === 'draft') this.listenForDrafts();
          else void import('./design.concepts').then(m => this.preview.set(m.CONCEPTS[this.requested as ConceptId]));
        });
      });
    }
  }

  private readPublished(): DesignConfig {
    const el = this.document.getElementById('site-design-config');
    if (!el?.textContent) return CURRENT_DESIGN;
    try { return normalizeDesign(JSON.parse(el.textContent)); } catch { return CURRENT_DESIGN; }
  }

  private readRequestedPreview(): ConceptId | 'draft' | null {
    const value = new URLSearchParams(this.document.defaultView?.location.search ?? '').get(PREVIEW_PARAM);
    return value === 'draft' || CONCEPT_IDS.includes(value as ConceptId) ? value as ConceptId | 'draft' : null;
  }

  private listening = false;
  private listenForDrafts(): void {
    const win = this.document.defaultView;
    if (!win || win.parent === win || this.listening) return;
    this.listening = true;
    // The studio is the parent page on the same origin; anything else is ignored.
    win.addEventListener('message', (e: MessageEvent) => {
      if (e.origin !== win.location.origin || e.source !== win.parent) return;
      const data = e.data as { type?: string; config?: unknown } | null;
      if (data?.type === DESIGN_MESSAGE && this.auth.isOwner()) this.preview.set(normalizeDesign(data.config));
    });
    win.parent.postMessage({ type: DESIGN_MESSAGE + '-ready' }, win.location.origin);
  }

  private apply(c: DesignConfig): void {
    const html = this.document.documentElement;
    const head = this.document.head;
    const current = isCurrentDesign(c);
    const attrs: Record<string, string> = {
      design: '1', concept: c.concept, nav: c.nav, dash: c.dashboard, topicLayout: c.topic, density: c.density,
      shadow: c.shadow, motion: c.motion ? 'on' : 'off', font: c.font,
    };
    for (const [key, value] of Object.entries(attrs)) {
      if (current) delete html.dataset[key]; else html.dataset[key] = value;
    }
    let style = this.document.getElementById('site-design') as HTMLStyleElement | null;
    let link = this.document.getElementById('site-design-css') as HTMLLinkElement | null;
    if (current) { style?.remove(); link?.remove(); return; }
    if (!style) { style = this.document.createElement('style'); style.id = 'site-design'; head.appendChild(style); }
    style.textContent = designCss(c);
    if (!link) {
      link = this.document.createElement('link');
      link.id = 'site-design-css'; link.rel = 'stylesheet'; link.href = DESIGN_STYLESHEET;
      head.appendChild(link);
    }
  }
}
