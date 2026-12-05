import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { FeaturesService } from '../../core/features.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/pipes';
import { createLoader } from '../../core/loader';
import { SITE_OWNER, whatsappUrl } from '../../core/site-owner';
import { IconComponent } from '../../shared/icon.component';
import { textRuns } from '../legal/legal.content';
import { groupKind } from '../community/community.page';
import { publicPhases } from '../roadmap/public-roadmap.page';
import { faqDoc } from './faq.content';

/**
 * /faq: short answers to the questions beginners ask before they start, readable by anyone, signed in or not, in the
 * language of the toggle (words in faq.content.ts). An accordion: the first answer is open. The time answer uses the
 * published roadmap's lesson hours (the same sum /roadmap shows); the last answer links the learners' groups
 * (Community:Links), the owner's WhatsApp and email (core/site-owner.ts) when they are set.
 */
@Component({
  selector: 'app-faq-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslatePipe, IconComponent, NgTemplateOutlet],
  template: `
    <article class="info-page" [attr.lang]="i18n.lang()">
      <h1>{{ doc().title }}</h1>
      <p class="info-lead">{{ doc().lead }}</p>

      <div class="faq-list">
        @for (item of items(); track item.id; let first = $first) {
          <details class="faq" [open]="first" [id]="'faq-' + item.id">
            <summary><span>{{ item.question }}</span> <app-icon name="chevron-down" [size]="18" /></summary>
            <div class="faq-answer">
              @for (p of item.answer; track $index) { <p><ng-container *ngTemplateOutlet="mixed; context: { $implicit: p }" /></p> }
              @if (item.id === 'contact') {
                @if (groups.length || owner.email || whatsapp) {
                  <p class="muted small">{{ doc().contactTitle }}</p>
                  <div class="faq-actions">
                    @for (g of groups; track g.url) {
                      <a class="btn btn-secondary" [href]="g.url" target="_blank" rel="noopener noreferrer">{{ 'community.join.' + g.kind | t }}</a>
                    }
                    @if (whatsapp) { <a class="btn btn-secondary" [href]="whatsapp" target="_blank" rel="noopener noreferrer">{{ 'footer.whatsapp' | t }}</a> }
                    @if (owner.email) { <a class="btn btn-secondary" [href]="'mailto:' + owner.email">{{ 'footer.contact' | t }}</a> }
                  </div>
                }
              }
              @if (item.link; as l) {
                <a class="btn btn-ghost faq-link" [routerLink]="l.path">{{ l.label }} <app-icon name="chevron-right" [size]="15" /></a>
              }
            </div>
          </details>
        }
      </div>
    </article>

    <!-- Arabic text: each English run (.NET, C#, PDF) is isolated so it keeps its order and the punctuation stays put. -->
    <ng-template #mixed let-text>@for (r of runs(text); track $index) {@if (r.ltr) {<bdi dir="ltr">{{ r.text }}</bdi>} @else {<ng-container>{{ r.text }}</ng-container>}}</ng-template>
  `,
  styles: `
    .info-page { width: 100%; max-width: 46rem; margin: 0 auto; padding: 1.5rem 1rem 2.5rem; line-height: 1.75; }
    .info-page h1 { font-size: 1.75rem; margin: 0 0 .5rem; }
    .info-lead { color: var(--muted, inherit); margin: 0 0 1.25rem; }
    .faq-list { display: grid; gap: 10px; }
    .faq { border: 1px solid var(--border); border-radius: var(--radius-sm); background: var(--surface); }
    .faq summary {
      display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 48px;
      padding: 10px 14px; cursor: pointer; font-weight: 600; list-style: none;
    }
    .faq summary::-webkit-details-marker { display: none; }
    .faq summary .icon { flex: none; transition: transform .15s; }
    .faq[open] summary .icon { transform: rotate(180deg); }
    .faq-answer { padding: 0 14px 14px; display: grid; gap: 10px; }
    .faq-answer p { margin: 0; }
    .faq-actions { display: flex; flex-wrap: wrap; gap: 8px; }
    .faq-answer .btn { min-height: 44px; display: inline-flex; align-items: center; gap: 4px; justify-self: start; }
    @media (prefers-reduced-motion: reduce) { .faq summary .icon { transition: none; } }
  `,
})
export default class FaqPage {
  protected readonly i18n = inject(I18nService);
  private readonly api = inject(ApiService);
  protected readonly owner = SITE_OWNER;
  protected readonly whatsapp = whatsappUrl(SITE_OWNER.whatsapp);
  protected readonly groups = inject(FeaturesService).flags.communityLinks.map((url) => ({ url, kind: groupKind(url) }));
  protected readonly doc = computed(() => faqDoc(this.i18n.lang()));

  private readonly catalog = createLoader(() => this.api.catalog());
  private readonly tracks = createLoader(() => this.api.tracks().catch(() => undefined));
  /** The published roadmap's lesson hours; 0 until they arrive or when they can't be read. */
  private readonly hours = computed(() => {
    const catalog = this.catalog.value();
    return catalog && !this.tracks.loading() ? publicPhases(catalog, this.tracks.value()).reduce((sum, p) => sum + p.hours, 0) : 0;
  });

  /** The answers with {hours} filled in, or that sentence replaced while the number is unknown. */
  protected readonly items = computed(() => {
    const doc = this.doc();
    const hours = this.hours();
    return doc.items.map((item) => ({
      ...item,
      answer: item.answer.map((p) => !p.includes('{hours}') ? p : hours > 0 ? p.replace('{hours}', String(hours)) : doc.hoursUnknown),
    }));
  });

  protected readonly runs = (text: string) => (this.i18n.lang() === 'ar' ? textRuns(text) : [{ text, ltr: false }]);
}
