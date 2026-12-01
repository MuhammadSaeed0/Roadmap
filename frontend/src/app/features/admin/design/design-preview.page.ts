import '../../../core/i18n/design-strings';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ConceptId, CONCEPT_IDS } from '../../../core/design/design.model';
import { I18nService } from '../../../core/i18n/i18n.service';
import { TranslatePipe } from '../../../core/i18n/pipes';
import { IconComponent } from '../../../shared/icon.component';
import { DesignTabsComponent } from './design-tabs.component';

type PreviewPage = 'landing' | 'dashboard' | 'topic';
type Device = 'phone' | 'tablet' | 'desktop';

const PAGE_PATHS: Record<PreviewPage, string> = {
  // Signed in, "/" is the dashboard; the front page is mounted on an owner-only route so it shows as visitors see it.
  landing: '/admin/design/landing', dashboard: '/', topic: '/topics/1',
};
const WIDTHS: Record<Device, number> = { phone: 390, tablet: 768, desktop: 1440 };
const HEIGHTS: Record<Device, number> = { phone: 844, tablet: 1024, desktop: 900 };

/**
 * Owner only (ownerGuard and, for drafts, the API). Shows the real site in frames at real screen widths, so media
 * queries apply as on a device, in a redesign concept beside the current design. Nothing here changes what
 * visitors see: the concept is applied inside the frame only, and only for the owner (core/design/design.service.ts).
 */
@Component({
  selector: 'app-design-preview-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, TranslatePipe, DesignTabsComponent],
  styleUrl: './design-preview.page.css',
  template: `
    <app-design-tabs />
    <header class="dp-head">
      <h1>{{ 'design.title' | t }}</h1>
      <p class="muted">{{ 'design.lead' | t }}</p>
    </header>

    <div class="dp-bar" role="group">
      <div class="dp-field">
        <span class="dp-label" id="dp-concept">{{ 'design.concept' | t }}</span>
        <div class="segmented" role="radiogroup" aria-labelledby="dp-concept">
          @for (c of concepts; track c) {
            <button type="button" role="radio" [attr.aria-checked]="concept() === c" [class.active]="concept() === c" (click)="concept.set(c)">
              {{ 'design.concepts.' + c + '.name' | t }}</button>
          }
        </div>
      </div>
      <div class="dp-field">
        <span class="dp-label" id="dp-page">{{ 'design.page' | t }}</span>
        <div class="segmented" role="radiogroup" aria-labelledby="dp-page">
          @for (p of pages; track p) {
            <button type="button" role="radio" [attr.aria-checked]="page() === p" [class.active]="page() === p" (click)="page.set(p)">
              {{ 'design.pages.' + p | t }}</button>
          }
        </div>
      </div>
      <div class="dp-field">
        <span class="dp-label" id="dp-device">{{ 'design.device' | t }}</span>
        <div class="segmented" role="radiogroup" aria-labelledby="dp-device">
          @for (d of devices; track d) {
            <button type="button" role="radio" [attr.aria-checked]="device() === d" [class.active]="device() === d" (click)="device.set(d)">
              <app-icon [name]="d === 'phone' ? 'smartphone' : d === 'tablet' ? 'app-window' : 'monitor'" [size]="16" /> {{ 'design.devices.' + d | t }}</button>
          }
        </div>
      </div>
      <label class="dp-check">
        <input type="checkbox" [checked]="compare()" (change)="compare.set($any($event.target).checked)" [disabled]="concept() === 'current'" />
        {{ 'design.compare' | t }}
      </label>
    </div>

    <section class="dp-notes" [attr.aria-label]="'design.concepts.' + concept() + '.name' | t">
      <h2>{{ 'design.concepts.' + concept() + '.name' | t }} <span class="muted">· {{ 'design.concepts.' + concept() + '.tagline' | t }}</span></h2>
      <dl>
        @for (n of noteKeys; track n) {
          <div><dt>{{ 'design.notes.' + n | t }}</dt><dd>{{ 'design.concepts.' + concept() + '.' + n | t }}</dd></div>
        }
      </dl>
    </section>

    <div class="dp-stage" #stage [class.dp-two]="showCompare()">
      @for (f of frames(); track f.key) {
        <figure class="dp-frame">
          <figcaption>
            <span>{{ f.label }}</span>
            <a [href]="f.href" target="_blank" rel="noopener">{{ 'design.openTab' | t }} <app-icon name="external" [size]="14" /></a>
          </figcaption>
          <div class="dp-viewport" [style.width.px]="width() * scale()" [style.height.px]="height() * scale()">
            <iframe [src]="f.src" [title]="f.label" [style.width.px]="width()" [style.height.px]="height()"
                    [style.transform]="'scale(' + scale() + ')'" loading="lazy"></iframe>
          </div>
        </figure>
      }
    </div>
  `,
})
export default class DesignPreviewPage {
  private readonly i18n = inject(I18nService);
  private readonly sanitizer = inject(DomSanitizer);
  protected readonly concepts = CONCEPT_IDS;
  protected readonly pages: PreviewPage[] = ['landing', 'dashboard', 'topic'];
  protected readonly devices: Device[] = ['phone', 'tablet', 'desktop'];
  protected readonly noteKeys = ['philosophy', 'structure', 'better', 'drawbacks', 'speed'];

  protected readonly concept = signal<ConceptId>('journey');
  protected readonly page = signal<PreviewPage>('landing');
  protected readonly device = signal<Device>('desktop');
  protected readonly compare = signal(false);
  protected readonly showCompare = computed(() => this.compare() && this.concept() !== 'current');

  protected readonly width = computed(() => WIDTHS[this.device()]);
  protected readonly height = computed(() => HEIGHTS[this.device()]);

  private readonly stage = viewChild.required<ElementRef<HTMLElement>>('stage');
  private readonly stageWidth = signal(1200);
  /** Frames are drawn at the device's real width and scaled down to fit, so the page's media queries match the device. */
  protected readonly scale = computed(() => {
    const columns = this.showCompare() ? 2 : 1;
    const available = (this.stageWidth() - (columns - 1) * 16) / columns;
    return Math.min(1, Math.max(0.2, available / this.width()));
  });

  protected readonly frames = computed(() => {
    const page = this.page();
    const pageName = this.i18n.t('design.pages.' + page);
    const make = (c: ConceptId) => {
      const href = `${PAGE_PATHS[page]}?design-preview=${c}`;
      const name = c === 'current' ? this.i18n.t('design.current') : this.i18n.t(`design.concepts.${c}.name`);
      return { key: `${c}-${page}`, href, src: this.url(href), label: this.i18n.t('design.previewOf', { name, page: pageName }) };
    };
    return this.showCompare() ? [make('current'), make(this.concept())] : [make(this.concept())];
  });

  private readonly urls = new Map<string, SafeResourceUrl>();
  /** Same-origin paths only, built from fixed lists above; cached so a frame doesn't reload on every check. */
  private url(path: string): SafeResourceUrl {
    let u = this.urls.get(path);
    if (!u) { u = this.sanitizer.bypassSecurityTrustResourceUrl(path); this.urls.set(path, u); }
    return u;
  }

  constructor() {
    const observer = typeof ResizeObserver === 'function'
      ? new ResizeObserver(entries => this.stageWidth.set(entries[0].contentRect.width)) : null;
    queueMicrotask(() => observer?.observe(this.stage().nativeElement));
    inject(DestroyRef).onDestroy(() => observer?.disconnect());
  }
}
