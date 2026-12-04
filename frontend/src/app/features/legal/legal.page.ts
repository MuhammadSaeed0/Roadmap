import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from '../../core/auth.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/pipes';
import { SITE_OWNER } from '../../core/site-owner';
import { DocKind, legalDoc, textRuns } from './legal.content';

/**
 * /about, /privacy and /terms: one page, chosen by the route's data.doc. Readable by anyone, signed in or not.
 * The words live in legal.content.ts; the owner's name, photo, channel and email in core/site-owner.ts.
 */
@Component({
  selector: 'app-legal-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslatePipe, NgTemplateOutlet],
  template: `
    <article class="legal" [attr.lang]="i18n.lang()">
      @if (kind() === 'about' && owner.photo) {
        <img class="legal-photo" [src]="owner.photo" width="160" height="160" loading="eager"
             [alt]="'legal.photoAlt' | t: { name: ownerName() }" />
      }
      <h1>{{ doc().title }}</h1>
      <p class="legal-lead"><ng-container *ngTemplateOutlet="mixed; context: { $implicit: doc().lead }" /></p>

      @for (s of doc().sections; track s.heading) {
        <section>
          <h2>{{ s.heading }}</h2>
          @for (p of s.paragraphs ?? []; track $index) { <p><ng-container *ngTemplateOutlet="mixed; context: { $implicit: p }" /></p> }
          @if (s.items?.length) {
            <ul>@for (item of s.items; track $index) { <li><ng-container *ngTemplateOutlet="mixed; context: { $implicit: item }" /></li> }</ul>
          }
        </section>
      }

      @if (kind() === 'about') {
        <div class="legal-actions">
          @if (owner.youtubeUrl) {
            <a class="btn btn-secondary" [href]="owner.youtubeUrl" target="_blank" rel="noopener">{{ 'legal.channel' | t }}</a>
          }
          @if (auth.account()) {
            <a class="btn btn-primary" routerLink="/roadmap">{{ 'legal.toRoadmap' | t }}</a>
          } @else {
            <a class="btn btn-primary" routerLink="/sign-up">{{ 'legal.start' | t }}</a>
          }
        </div>
      }
    </article>

    <!-- Arabic text: each English run (.NET, Brevo, a date) is isolated so it keeps its order and the punctuation stays put. -->
    <ng-template #mixed let-text>@for (r of runs(text); track $index) {@if (r.ltr) {<bdi dir="ltr">{{ r.text }}</bdi>} @else {<ng-container>{{ r.text }}</ng-container>}}</ng-template>
  `,
  styles: `
    .legal { width: 100%; max-width: 46rem; margin: 0 auto; padding: 1.5rem 1rem 2.5rem; line-height: 1.75; }
    .legal h1 { font-size: 1.75rem; margin: 0 0 .5rem; }
    .legal h2 { font-size: 1.15rem; margin: 1.75rem 0 .5rem; }
    .legal-lead { color: var(--muted, inherit); margin: 0 0 1rem; }
    .legal p { margin: 0 0 .75rem; }
    .legal bdi { white-space: nowrap; }
    .legal ul { margin: 0; padding-inline-start: 1.25rem; display: grid; gap: .5rem; }
    .legal-photo { display: block; width: 160px; height: 160px; border-radius: 50%; object-fit: cover; margin: 0 auto 1rem; }
    .legal-actions { display: flex; flex-wrap: wrap; gap: .75rem; margin-top: 2rem; }
    .legal-actions .btn { min-height: 44px; display: inline-flex; align-items: center; }
  `,
})
export default class LegalPage {
  protected readonly i18n = inject(I18nService);
  protected readonly auth = inject(AuthService);
  protected readonly owner = SITE_OWNER;
  protected readonly kind = toSignal(inject(ActivatedRoute).data.pipe(map((d) => (d['doc'] ?? 'about') as DocKind)), { initialValue: 'about' as DocKind });
  protected readonly doc = computed(() => legalDoc(this.kind(), this.i18n.lang()));
  protected readonly runs = (text: string) => (this.i18n.lang() === 'ar' ? textRuns(text) : [{ text, ltr: false }]);
  protected readonly ownerName = computed(() => (this.i18n.lang() === 'ar' ? this.owner.nameAr : this.owner.nameEn) || '');
}
