import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FeaturesService } from '../../core/features.service';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/pipes';
import { parseRole, shareLabel } from '../../core/market-gap';
import { MarketGap } from '../../core/models';
import { IconComponent } from '../../shared/icon.component';
import { textRuns } from '../legal/legal.content';
import { JobRole, JobSkill, jobsDoc, roleSkills } from './jobs.content';

/**
 * /jobs: a guide for a beginner looking for a first .NET or Angular job in Egypt and the Gulf, readable by anyone,
 * signed in or not (words in jobs.content.ts). The CV outline links to the CV builder (/cv); a visitor goes through
 * sign-up and comes back to it. No salary figures and no job promise.
 */
@Component({
  selector: 'app-jobs-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent, NgTemplateOutlet, TranslatePipe],
  template: `
    @let d = doc();
    <article class="info-page" [attr.lang]="i18n.lang()">
      <h1><ng-container *ngTemplateOutlet="mixed; context: { $implicit: d.title }" /></h1>
      <p class="info-lead"><ng-container *ngTemplateOutlet="mixed; context: { $implicit: d.lead }" /></p>
      <p class="callout callout-info"><app-icon name="info" /> <span>{{ d.noPromise }}</span></p>

      <section aria-labelledby="jobs-roles">
        <h2 id="jobs-roles">{{ d.rolesTitle }}</h2>
        <div class="roles">
          @for (role of d.roles; track role.id) {
            <section class="card role" [attr.aria-labelledby]="'role-' + role.id">
              <h3 [id]="'role-' + role.id"><ng-container *ngTemplateOutlet="mixed; context: { $implicit: role.title }" /></h3>
              @if (i18n.lang() === 'ar') { <p class="role-en" dir="ltr" lang="en">{{ role.titleEn }}</p> }
              <p><ng-container *ngTemplateOutlet="mixed; context: { $implicit: role.what }" /></p>
              <h4>{{ d.skillsLabel }}</h4>
              <ul>
                @for (s of skillsOf(role); track $index) {
                  <li>
                    <ng-container *ngTemplateOutlet="mixed; context: { $implicit: s.text }" />
                    @if (shareOf(role.id, s.tag); as share) { <span class="ad-share">{{ share }}</span> }
                  </li>
                }
              </ul>
              @if (gaps()[role.id]?.total) {
                <a class="gap-link" routerLink="/market-gap" [queryParams]="{ roleType: role.id }">{{ 'marketGap.jobsLink' | t }} <app-icon name="chevron-right" [size]="14" /></a>
              }
              <h4>{{ d.firstLabel }}</h4>
              <ol>@for (s of role.first; track $index) { <li><ng-container *ngTemplateOutlet="mixed; context: { $implicit: s }" /></li> }</ol>
              <a class="btn btn-ghost" [routerLink]="role.phase">{{ d.phaseLink }} <app-icon name="chevron-right" [size]="15" /></a>
            </section>
          }
        </div>
      </section>

      <section aria-labelledby="jobs-boards">
        <h2 id="jobs-boards">{{ d.boardsTitle }}</h2>
        <p><ng-container *ngTemplateOutlet="mixed; context: { $implicit: d.boardsLead }" /></p>
        <ul class="boards">
          @for (b of d.boards; track b.name) {
            <li><a [href]="b.url" target="_blank" rel="noopener noreferrer"><bdi dir="ltr">{{ b.name }}</bdi></a> <span class="muted small">{{ b.where }}</span></li>
          }
        </ul>
        <h3>{{ d.sendTitle }}</h3>
        <ul>@for (s of d.send; track $index) { <li><ng-container *ngTemplateOutlet="mixed; context: { $implicit: s }" /></li> }</ul>
      </section>

      <section aria-labelledby="jobs-cv">
        <h2 id="jobs-cv"><ng-container *ngTemplateOutlet="mixed; context: { $implicit: d.cvTitle }" /></h2>
        <p><ng-container *ngTemplateOutlet="mixed; context: { $implicit: d.cvLead }" /></p>
        <ol class="cv-outline">
          @for (part of d.cv; track part.heading) {
            <li><strong>{{ part.heading }}</strong>: <ng-container *ngTemplateOutlet="mixed; context: { $implicit: part.text }" /></li>
          }
        </ol>
        @if (auth.account()) {
          <a class="btn btn-primary" routerLink="/cv"><ng-container *ngTemplateOutlet="mixed; context: { $implicit: d.cvAction }" /></a>
        } @else {
          <a class="btn btn-primary" routerLink="/sign-up" [queryParams]="{ returnUrl: '/cv' }"><ng-container *ngTemplateOutlet="mixed; context: { $implicit: d.cvActionGuest }" /></a>
        }
      </section>

      <section aria-labelledby="jobs-talk">
        <h2 id="jobs-talk">{{ d.talkTitle }}</h2>
        <p>{{ d.talkLead }}</p>
        <ol>@for (s of d.talk; track $index) { <li><ng-container *ngTemplateOutlet="mixed; context: { $implicit: s }" /></li> }</ol>
        <blockquote><ng-container *ngTemplateOutlet="mixed; context: { $implicit: d.talkExample }" /></blockquote>
      </section>
    </article>

    <!-- Arabic text: each English run (.NET, ASP.NET Core, GitHub) is isolated so it keeps its order and the punctuation stays put. -->
    <ng-template #mixed let-text>@for (r of runs(text); track $index) {@if (r.ltr) {<bdi dir="ltr">{{ r.text }}</bdi>} @else {<ng-container>{{ r.text }}</ng-container>}}</ng-template>
  `,
  styles: `
    .info-page { width: 100%; max-width: 46rem; margin: 0 auto; padding: 1.5rem 1rem 2.5rem; line-height: 1.75; }
    .info-page h1 { font-size: 1.75rem; margin: 0 0 .5rem; }
    .info-page h2 { font-size: 1.25rem; margin: 2rem 0 .75rem; }
    .info-page h3 { font-size: 1.1rem; margin: 1rem 0 .25rem; }
    .info-page h4 { font-size: .95rem; margin: .75rem 0 .25rem; }
    .info-page p { margin: 0 0 .75rem; }
    .info-page ul, .info-page ol { margin: 0 0 .75rem; padding-inline-start: 1.25rem; display: grid; gap: .35rem; }
    .info-lead { color: var(--muted, inherit); }
    .callout { display: flex; gap: 8px; align-items: flex-start; }
    .roles { display: grid; gap: 12px; }
    .role { padding: 14px 16px; }
    .role h3 { margin-top: 0; }
    .role-en { color: var(--muted, inherit); font-size: .9rem; margin-top: -.25rem; }
    .ad-share { display: inline-block; margin-inline-start: 6px; padding: 0 8px; border-radius: 999px; background: var(--surface-2); color: var(--muted); font-size: .8rem; white-space: nowrap; }
    .gap-link { display: inline-flex; align-items: center; gap: 2px; min-height: 44px; font-weight: 600; }
    .boards { list-style: none; padding: 0; }
    .boards li { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; }
    .boards a { display: inline-flex; align-items: center; min-height: 44px; min-width: 44px; font-weight: 600; }
    .info-page .btn { min-height: 44px; display: inline-flex; align-items: center; gap: 4px; }
    blockquote { margin: .5rem 0 0; padding: 10px 14px; border-inline-start: 3px solid var(--accent); background: var(--surface-2); border-radius: var(--radius-sm); }
  `,
})
export default class JobsPage {
  protected readonly i18n = inject(I18nService);
  protected readonly auth = inject(AuthService);
  protected readonly doc = computed(() => jobsDoc(this.i18n.lang()));
  protected readonly runs = (text: string) => (this.i18n.lang() === 'ar' ? textRuns(text) : [{ text, ltr: false }]);
  private readonly api = inject(ApiService);
  /** The market-gap report of each role card's job type; a card without one (failed, or no ads yet) shows no shares. */
  protected readonly gaps = signal<Record<string, MarketGap | undefined>>({});

  constructor() {
    // The shares come from the market-gap report, parked with it (Features:MarketGap): off, the guide shows none.
    if (inject(FeaturesService).flags.marketGap !== true) return;
    for (const role of jobsDoc('ar').roles) {
      this.api.marketGap(null, parseRole(role.id)).then(
        report => this.gaps.update(g => ({ ...g, [role.id]: report })),
        () => undefined);   // the guide reads fine without the numbers
    }
  }

  protected skillsOf(role: JobRole): JobSkill[] { return roleSkills(role); }

  /** "45% · 9 إعلانات" for a requirement whose tag the role's ads ask for; nothing otherwise. */
  protected shareOf(roleId: string, tag: string | null): string {
    const skill = tag ? this.gaps()[roleId]?.skills.find(s => s.tag === tag) : undefined;
    return skill ? shareLabel(this.i18n, skill) : '';
  }
}
