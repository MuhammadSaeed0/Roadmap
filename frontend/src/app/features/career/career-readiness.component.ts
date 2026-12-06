import { InterviewEnglishStore } from '../interviews/interview-english.store';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { ApiError } from '../../core/api-error';
import { I18nService } from '../../core/i18n/i18n.service';
import { FormatNumberPipe, LocalizePipe, TranslatePipe } from '../../core/i18n/pipes';
import { FeaturesService } from '../../core/features.service';
import { createLoader } from '../../core/loader';
import { shareLabel } from '../../core/market-gap';
import { MarketGapSkill, PortfolioItem, Reason, ReadinessArea } from '../../core/models';
import { ToastService } from '../../core/ui-services';
import { isolateLatin } from '../../shared/bidi';
import { IconComponent } from '../../shared/icon.component';
import { ErrorStateComponent, ProgressBarComponent, SkeletonComponent } from '../../shared/ui.components';

const AREA_ICONS: Record<string, string> = {
  coreTopics: 'book', confidence: 'target', projects: 'folder', features: 'layers',
  testing: 'shield', debugging: 'bug', interview: 'chat', portfolio: 'award',
};

@Component({
  selector: 'app-career-readiness',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent, TranslatePipe, LocalizePipe, FormatNumberPipe,
    ProgressBarComponent, SkeletonComponent, ErrorStateComponent],
  template: `
    <p class="muted">{{ 'career.subtitle' | t }}</p>
    <p class="callout callout-info"><app-icon name="info" /> {{ 'career.disclaimer' | t }}</p>

    @if (data.initialLoading()) {
      <div class="grid grid-2">@for (i of [1, 2, 3, 4]; track i) { <div class="card"><app-skeleton [rows]="4" /></div> }</div>
    } @else if (data.error()) {
      <app-error-state [error]="data.error()" (retry)="data.reload()" />
    } @else if (data.value(); as r) {
      <section class="card focus-card" aria-labelledby="gaps-h" data-tour="career-gaps">
        <h2 id="gaps-h" class="card-title"><app-icon name="target" /> {{ 'career.topGaps' | t }}</h2>
        @if (r.topGaps.length === 0) {
          <p>{{ 'career.noGaps' | t }}</p>
        } @else {
          <div class="chips">
            @for (g of r.topGaps; track g) { <a class="chip chip-warn chip-link" [href]="'#area-' + g">{{ 'career.areas.' + g + '.title' | t }}</a> }
          </div>
        }
      </section>

      <!-- The job-market gap: the most-asked skills in junior ads whose topics are not all done yet, each to its next topic. -->
      @if (marketGapOn) {
      <section class="card" aria-labelledby="market-gap-h" data-tour="career-market-gap">
        <h2 id="market-gap-h" class="card-title"><app-icon name="chart" /> {{ 'marketGap.careerTitle' | t }}</h2>
        @if (gap.value(); as g) {
          @if (g.total === 0) {
            <p class="muted small">{{ 'marketGap.careerEmpty' | t }}</p>
          } @else if (g.items.length === 0) {
            <p class="small">{{ 'marketGap.careerNone' | t }}</p>
          } @else {
            <p class="muted small">{{ 'marketGap.careerLead' | t }}</p>
            <ul class="evidence market-gap-list" role="list">
              @for (item of g.items; track item.skill.tag) {
                <li>
                  <a [routerLink]="['/topics', item.nextTopic.id]"><span [innerHTML]="iso(item.skill, 'name')"></span> <span class="muted tiny" [innerHTML]="iso(item.nextTopic, 'title')"></span></a>
                  <strong class="gap-share">{{ share(item.skill) }}</strong>
                </li>
              }
            </ul>
          }
          <a class="gap-all" routerLink="/market-gap">{{ 'marketGap.seeAll' | t }} <app-icon name="chevron-right" [size]="14" /></a>
        } @else if (gap.initialLoading()) {
          <app-skeleton [rows]="3" />
        }
      </section>
      }

      <div class="grid grid-2" data-tour="career-areas">
        @for (a of r.areas; track a.key) {
          <!-- Each area folds: its name, level and score show; the reasons and evidence open on a tap. The first gap starts open. -->
          <details class="card area-card" [id]="'area-' + a.key" [attr.data-level]="a.level" [open]="a.key === r.topGaps[0]">
            <summary class="area-summary">
              <div class="area-head">
                <span class="area-icon"><app-icon [name]="icon(a.key)" /></span>
                <h2 class="grow">{{ 'career.areas.' + a.key + '.title' | t }}</h2>
                <span class="level-pill" [attr.data-level]="a.level">{{ 'career.levels.' + a.level | t }}</span>
                <app-icon class="area-chevron" name="chevron-down" [size]="16" />
              </div>
              <app-progress-bar [value]="a.score" [tone]="tone(a)" [label]="'career.areas.' + a.key + '.title' | t" />
            </summary>
            <p class="small"><strong>{{ 'career.why' | t }}:</strong> {{ 'career.areas.' + a.key + '.why' | t }}</p>
            <p class="label">{{ 'career.evidenceTitle' | t }}</p>
            <ul class="evidence" role="list">
              @for (e of a.evidence; track e.code) {
                <li><span>{{ 'career.evidence.' + e.code | t }}</span>
                  @if (e.code === 'codeReviews') { <strong>{{ 'career.outOf' | t: { n: e.value, total: e.target } }}</strong> }
                  @else { <strong>{{ e.value | fmtNum: 1 }} / {{ e.target | fmtNum }}</strong> }</li>
              }
              @if (a.key === 'interview') {
                <!-- Saved with the account (the recordings themselves never leave the browser). -->
                <li class="english-line"><a routerLink="/interviews" [queryParams]="{ mode: 'english' }">{{ 'career.englishExercises' | t }}</a>
                  <strong>{{ 'career.outOf' | t: { n: english.practisedCount(), total: english.total } }}</strong></li>
              }
            </ul>
            <p class="next-step"><app-icon name="arrow-right" [size]="14" />
              @if (stepLink(a.nextStep); as link) { <a [routerLink]="link">{{ stepText(a.nextStep) }}</a> }
              @else { <span>{{ stepText(a.nextStep) }}</span> }
            </p>
          </details>
        }
      </div>

      <!-- The portfolio checklist is long: folded until asked for, with how much is ticked on the summary. -->
      <details class="card portfolio-fold" id="portfolio" data-tour="career-portfolio">
        <summary>
          <h2 id="port-h" class="card-title"><app-icon name="award" /> {{ 'career.portfolio' | t }}</h2>
          <span class="muted small">{{ doneItems(r.portfolio) }} / {{ allItems(r.portfolio) }}</span>
          <app-icon class="area-chevron" name="chevron-down" [size]="16" />
        </summary>
        <p class="muted small">{{ 'career.portfolioIntro' | t }}</p>
        <div class="table-scroll">
          <table class="table portfolio-table">
            <caption class="sr-only">{{ 'career.portfolio' | t }}</caption>
            <thead>
              <tr>
                <th scope="col">{{ 'career.portfolio' | t }}</th>
                @for (p of r.portfolio; track p.projectId) {
                  <th scope="col"><a [routerLink]="['/projects', p.projectId]">{{ p | loc: 'title' }}</a>
                    @if (p.isReviewed) { <span class="badge reviewed-badge"><app-icon name="check-circle" [size]="12" /> {{ 'reviews.reviewedBadge' | t }}</span> }</th>
                }
              </tr>
            </thead>
            <tbody>
              @for (item of r.portfolio[0]?.items ?? []; track item.id; let i = $index) {
                <tr>
                  <th scope="row"><span class="block">{{ item | loc: 'title' }}</span><span class="tiny muted">{{ item | loc: 'description' }}</span></th>
                  @for (p of r.portfolio; track p.projectId) {
                    <td class="center">
                      <input type="checkbox" [checked]="p.items[i].isDone" (change)="toggle(p.projectId, p.items[i])"
                             [attr.aria-label]="(p | loc: 'title') + ': ' + (item | loc: 'title')" />
                    </td>
                  }
                </tr>
              }
            </tbody>
          </table>
        </div>
      </details>
    }
  `,
  styles: `
    .area-summary, .portfolio-fold > summary { list-style: none; cursor: pointer; }
    .area-summary::-webkit-details-marker, .portfolio-fold > summary::-webkit-details-marker { display: none; }
    .area-summary { display: flex; flex-direction: column; gap: 10px; min-height: 44px; }
    .area-chevron { flex: none; color: var(--muted); transition: transform .15s; }
    details[open] > summary .area-chevron { transform: rotate(180deg); }
    .portfolio-fold > summary { display: flex; align-items: center; gap: 10px; min-height: 44px; }
    .portfolio-fold > summary .card-title { margin: 0; flex: 1; min-width: 0; }
    .portfolio-fold[open] > summary { margin-bottom: 10px; }
    .chip-link { min-height: 36px; display: inline-flex; align-items: center; }
    .market-gap-list { margin: 8px 0; padding: 0; list-style: none; }
    .market-gap-list li { align-items: center; }
    .market-gap-list a { display: inline-flex; flex-wrap: wrap; align-items: baseline; gap: 2px 8px; min-height: 44px; align-content: center; min-width: 0; }
    .gap-share { white-space: nowrap; }
    .gap-all { display: inline-flex; align-items: center; gap: 2px; min-height: 44px; font-weight: 600; }
    @media (max-width: 960px) {
      .next-step a { display: inline-flex; align-items: center; min-height: 44px; }
      .chip-link { min-height: 44px; }
    }
    @media (prefers-reduced-motion: reduce) { .area-chevron { transition: none; } }
  `,
})
/** Job readiness: eight evidence-based areas, the top gaps and the portfolio checklist. A tab of the Developer Level page. */
export class CareerReadinessComponent {
  private readonly api = inject(ApiService);
  private readonly i18n = inject(I18nService);
  private readonly toast = inject(ToastService);
  /** Interview-English exercises the account practised (from /interviews, English mode). */
  protected readonly english = inject(InterviewEnglishStore);
  private readonly englishLoad = this.english.load();
  protected readonly data = createLoader(() => this.api.careerReadiness());
  /** The market-gap card is parked with the report (Features:MarketGap); while it is off nothing is asked for. */
  protected readonly marketGapOn = inject(FeaturesService).flags.marketGap === true;
  protected readonly gap = createLoader(() => this.marketGapOn ? this.api.marketGapMine() : Promise.resolve({ total: 0, items: [] }));

  protected share(skill: MarketGapSkill): string { return shareLabel(this.i18n, skill); }
  protected iso(obj: object, field: string): string { return isolateLatin(this.i18n.loc(obj, field), this.i18n.lang()); }

  protected icon(key: string): string { return AREA_ICONS[key] ?? 'target'; }
  protected allItems(portfolio: { items: PortfolioItem[] }[]): number { return portfolio.reduce((n, p) => n + p.items.length, 0); }
  protected doneItems(portfolio: { items: PortfolioItem[] }[]): number { return portfolio.reduce((n, p) => n + p.items.filter(i => i.isDone).length, 0); }
  protected tone(a: ReadinessArea): 'danger' | 'warning' | 'accent' | 'success' {
    return a.level === 'gap' ? 'danger' : a.level === 'developing' ? 'warning' : a.level === 'solid' ? 'accent' : 'success';
  }

  protected stepText(step: Reason): string { return this.i18n.reason('career.steps', step.code, step.params); }

  protected stepLink(step: Reason): unknown[] | null {
    if (step.params?.['topicId']) return ['/topics', step.params['topicId']];
    if (step.params?.['projectId']) return ['/projects', step.params['projectId']];
    switch (step.code) {
      case 'practiceDebugging': return ['/practice'];
      case 'practiceInterview': return ['/interviews'];
      case 'rateConfidence': case 'keepReviewing': return ['/roadmap'];
      case 'tryChangeRequests': case 'polishPortfolio': case 'writeMoreTests': return ['/projects'];
      default: return null;
    }
  }

  protected async toggle(projectId: number, item: PortfolioItem): Promise<void> {
    try {
      await this.api.setPortfolio(projectId, item.id, !item.isDone);
      await this.data.reload();
    } catch (e) {
      this.toast.error(this.i18n.errorMessage(ApiError.from(e)));
    }
  }
}
