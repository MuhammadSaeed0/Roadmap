import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/pipes';
import { createLoader } from '../../core/loader';
import { INTERVIEW_OUTCOMES, InterviewOutcome, InterviewStageKind, JobCountry, JobRoleType, STAGE_KINDS } from '../../core/models';
import { IconComponent } from '../../shared/icon.component';
import { EmptyStateComponent, ErrorStateComponent, SkeletonComponent } from '../../shared/ui.components';

const ROLES: JobRoleType[] = ['Backend', 'Fullstack', 'Support', 'Other'];
const COUNTRIES: JobCountry[] = ['EG', 'SA', 'AE', 'KW', 'QA', 'Other'];
const SEARCH_DELAY_MS = 300;

function pick<T extends string>(value: string | null, allowed: readonly T[]): T | null {
  return value && (allowed as readonly string[]).includes(value) ? (value as T) : null;
}

/**
 * /interview-experiences: real interviews told anonymously and approved by an administrator. The filters live in the
 * address (?q=&roleType=&country=&stageKind=&outcome=&question=) so a filtered view can be shared, and /interviews links
 * here with ?question=<id> for the experiences that asked that question. One column at phone width.
 */
@Component({
  selector: 'app-experiences-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslatePipe, IconComponent, EmptyStateComponent, ErrorStateComponent, SkeletonComponent],
  template: `
    <article class="xp" [attr.lang]="i18n.lang()">
      <div class="row-between">
        <h1>{{ 'experiences.title' | t }}</h1>
        <a class="btn btn-primary btn-sm share" [routerLink]="signedIn() ? '/interview-experiences/new' : '/sign-in'"
          [queryParams]="signedIn() ? null : { returnUrl: '/interview-experiences/new' }">
          <app-icon name="plus" [size]="14" /> {{ 'experiences.shareYours' | t }}</a>
      </div>
      <p class="muted">{{ 'experiences.lead' | t }}</p>

      @if (data.value(); as d) {
        <p class="summary" aria-live="polite">
          <strong>{{ 'experiences.approvedCount' | t: { n: d.approvedCount } }}</strong>
          @if (d.from && d.to) { <span class="muted"> · {{ 'experiences.dateRange' | t: { from: monthLabel(d.from), to: monthLabel(d.to) } }}</span> }
        </p>
      }

      @if (questionId(); as qid) {
        <p class="callout callout-info filter-note">
          <app-icon name="filter" [size]="15" /> {{ 'experiences.filteredByQuestion' | t }}
          <a [routerLink]="['/interviews']" [queryParams]="{ question: qid }">{{ 'experiences.openQuestion' | t }}</a>
          <button type="button" class="btn btn-ghost btn-xs" (click)="setFilter('question', null)">{{ 'experiences.clearFilter' | t }}</button>
        </p>
      }

      <div class="toolbar filters" role="search">
        <div class="field grow">
          <label for="xp-q" class="sr-only">{{ 'experiences.searchPlaceholder' | t }}</label>
          <div class="input-icon">
            <app-icon name="search" [size]="16" />
            <input id="xp-q" type="search" class="input input-sm" [placeholder]="'experiences.searchPlaceholder' | t" [value]="search()" (input)="onSearch($any($event.target).value)" />
          </div>
        </div>
        <label class="sr-only" for="xp-role">{{ 'marketGap.role' | t }}</label>
        <select id="xp-role" class="input input-sm" (change)="setFilter('roleType', $any($event.target).value)">
          <option value="">{{ 'experiences.anyRole' | t }}</option>
          @for (r of roles; track r) { <option [value]="r" [selected]="roleType() === r">{{ 'marketGap.roles.' + r | t }}</option> }
        </select>
        <label class="sr-only" for="xp-country">{{ 'marketGap.country' | t }}</label>
        <select id="xp-country" class="input input-sm" (change)="setFilter('country', $any($event.target).value)">
          <option value="">{{ 'experiences.anyCountry' | t }}</option>
          @for (c of countries; track c) { <option [value]="c" [selected]="country() === c">{{ 'marketGap.countries.' + c | t }}</option> }
        </select>
        <label class="sr-only" for="xp-kind">{{ 'experiences.stageKind' | t }}</label>
        <select id="xp-kind" class="input input-sm" (change)="setFilter('stageKind', $any($event.target).value)">
          <option value="">{{ 'experiences.anyStage' | t }}</option>
          @for (k of kinds; track k) { <option [value]="k" [selected]="stageKind() === k">{{ 'experiences.kinds.' + k | t }}</option> }
        </select>
        <label class="sr-only" for="xp-outcome">{{ 'experiences.outcome' | t }}</label>
        <select id="xp-outcome" class="input input-sm" (change)="setFilter('outcome', $any($event.target).value)">
          <option value="">{{ 'experiences.anyOutcome' | t }}</option>
          @for (o of outcomes; track o) { <option [value]="o" [selected]="outcome() === o">{{ 'experiences.outcomes.' + o | t }}</option> }
        </select>
      </div>

      @if (data.initialLoading()) {
        <div class="card"><app-skeleton [rows]="6" /></div>
      } @else if (data.error()) {
        <app-error-state [error]="data.error()" (retry)="data.reload()" />
      } @else if (data.value(); as d) {
        @if (d.items.length === 0) {
          <div class="card">
            <app-empty-state icon="chat" [title]="(d.approvedCount === 0 ? 'experiences.emptyAll' : 'experiences.emptyFiltered') | t" [message]="'experiences.emptyHint' | t" />
          </div>
        } @else {
          <ul class="xp-list" role="list">
            @for (e of d.items; track e.id) {
              <li class="card xp-card">
                <header class="xp-head">
                  <h2 dir="auto">{{ e.roleTitle }}</h2>
                  <span class="chip chip-sm" [attr.data-outcome]="e.outcome">{{ 'experiences.outcomes.' + e.outcome | t }}</span>
                </header>
                <p class="small muted meta">
                  {{ 'marketGap.roles.' + e.roleType | t }} · {{ 'marketGap.countries.' + e.country | t }} ·
                  {{ 'experiences.sizes.' + e.companySize | t }} · {{ monthLabel(e.interviewedAt) }}
                </p>

                <h3 class="label">{{ 'experiences.stagesSection' | t }}</h3>
                <ol class="stages" role="list">
                  @for (s of e.stages; track $index) {
                    <li class="stage">
                      <span class="dot" aria-hidden="true"></span>
                      <div class="stage-body">
                        <strong dir="auto">{{ s.name }}</strong>
                        <span class="small muted"> · {{ 'experiences.kinds.' + s.kind | t }}
                          @if (s.durationMinutes) { · {{ 'experiences.minutes' | t: { n: s.durationMinutes } }} }</span>
                        @if (s.notes) { <p class="small notes" dir="auto">{{ s.notes }}</p> }
                      </div>
                    </li>
                  }
                </ol>

                <h3 class="label">{{ 'experiences.questionsSection' | t }}</h3>
                <ul class="questions">
                  @for (q of e.questions; track $index) {
                    <li><span dir="auto">{{ q.text }}</span>
                      @if (q.questionId) {
                        <a class="small bank-link" [routerLink]="['/interviews']" [queryParams]="{ question: q.questionId }">
                          <app-icon name="book" [size]="12" /> {{ 'experiences.inBank' | t }}</a>
                      }
                    </li>
                  }
                </ul>

                @if (e.takeHome; as th) {
                  <h3 class="label">{{ 'experiences.takeHomeSection' | t }}</h3>
                  <p class="small takehome"><span dir="auto">{{ th.description }}</span> @if (th.hours) { <span class="muted">({{ 'experiences.hours' | t: { n: th.hours } }})</span> }</p>
                }
              </li>
            }
          </ul>
        }
      }
    </article>
  `,
  styles: `
    .xp { width: 100%; max-width: 52rem; margin: 0 auto; padding: 1.5rem 1rem 2.5rem; display: grid; gap: 14px; min-width: 0; grid-template-columns: minmax(0, 1fr); }
    .xp h1 { font-size: 1.6rem; margin: 0; }
    .xp p { margin: 0; }
    .share { min-height: 40px; }
    .filters { flex-wrap: wrap; }
    .filters .grow { flex: 1 1 100%; }
    .filters select { flex: 1 1 140px; }
    .filter-note { display: flex; flex-wrap: wrap; gap: 6px 10px; align-items: center; }
    .xp-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; grid-template-columns: minmax(0, 1fr); }
    .xp-card { display: grid; gap: 8px; margin: 0; min-width: 0; overflow-wrap: anywhere; }
    .xp-head { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: space-between; }
    .xp-head h2 { font-size: 1.1rem; margin: 0; }
    h3.label { margin-top: 6px; }
    .stages { list-style: none; margin: 0; padding: 0; display: grid; gap: 0; }
    .stage { display: grid; grid-template-columns: 14px minmax(0, 1fr); gap: 10px; position: relative; padding-bottom: 10px; }
    .stage:not(:last-child)::before { content: ''; position: absolute; inset-inline-start: 6px; top: 14px; bottom: 0; width: 2px; background: var(--border); }
    .dot { width: 14px; height: 14px; border-radius: 50%; background: var(--accent); margin-top: 3px; }
    .notes { color: var(--text-2); margin-top: 2px; }
    .questions { margin: 0; padding-inline-start: 1.2rem; display: grid; gap: 6px; }
    .bank-link { display: inline-flex; gap: 4px; align-items: center; margin-inline-start: 6px; white-space: nowrap; }
    .chip[data-outcome='Offer'] { background: var(--success-soft); color: var(--success); }
    .chip[data-outcome='Rejected'] { background: var(--danger-soft, var(--warning-soft)); color: var(--danger); }
  `,
})
export default class ExperiencesPage {
  protected readonly i18n = inject(I18nService);
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);

  protected readonly roles = ROLES;
  protected readonly countries = COUNTRIES;
  protected readonly kinds = STAGE_KINDS;
  protected readonly outcomes = INTERVIEW_OUTCOMES;

  private readonly query = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });
  protected readonly roleType = computed(() => pick(this.query().get('roleType'), ROLES));
  protected readonly country = computed(() => pick(this.query().get('country'), COUNTRIES));
  protected readonly stageKind = computed(() => pick<InterviewStageKind>(this.query().get('stageKind'), STAGE_KINDS));
  protected readonly outcome = computed(() => pick<InterviewOutcome>(this.query().get('outcome'), INTERVIEW_OUTCOMES));
  protected readonly questionId = computed(() => Number(this.query().get('question')) || null);
  private readonly term = computed(() => this.query().get('q') ?? '');
  protected readonly search = signal(this.route.snapshot.queryParamMap.get('q') ?? '');
  protected readonly signedIn = computed(() => !!this.auth.account());
  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  protected readonly data = createLoader(() => this.api.interviewExperiences({
    q: this.term() || null, roleType: this.roleType(), country: this.country(), stageKind: this.stageKind(),
    outcome: this.outcome(), questionId: this.questionId(),
  }), { immediate: false });

  constructor() {
    // Any filter in the address changed: read the list again.
    effect(() => {
      this.term(); this.roleType(); this.country(); this.stageKind(); this.outcome(); this.questionId();
      untracked(() => void this.data.reload());
    });
    inject(DestroyRef).onDestroy(() => { if (this.searchTimer) clearTimeout(this.searchTimer); });
  }

  protected setFilter(name: 'roleType' | 'country' | 'stageKind' | 'outcome' | 'question' | 'q', value: string | null): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: { [name]: value || null }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected onSearch(value: string): void {
    this.search.set(value);
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.setFilter('q', value.trim() || null), SEARCH_DELAY_MS);
  }

  protected monthLabel(date: string): string {
    const [y, m] = date.split('-').map(Number);
    return new Intl.DateTimeFormat(this.i18n.locale(), { month: 'long', year: 'numeric', timeZone: 'UTC' })
      .format(new Date(Date.UTC(y, m - 1, 1)));
  }
}
