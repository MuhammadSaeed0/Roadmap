import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/pipes';
import { createLoader } from '../../core/loader';
import { JOB_COUNTRIES, JOB_ROLES, parseCountry, parseRole, shareLabel } from '../../core/market-gap';
import { JobCountry, JobRoleType, MarketGapSkill } from '../../core/models';
import { isolateLatin } from '../../shared/bidi';
import { IconComponent } from '../../shared/icon.component';
import { EmptyStateComponent, ErrorStateComponent, SkeletonComponent } from '../../shared/ui.components';

/**
 * /market-gap: the skills real junior job ads ask for, most-asked first, with the share of the filtered ads (and their
 * count), the roadmap phase and a link to the topic that teaches each. Public, like /jobs; the filters live in the link
 * (?country=EG&roleType=backend) so a filtered view can be shared. At phone width each table row becomes a labelled
 * block (.table-stack), with no sideways scrolling.
 */
@Component({
  selector: 'app-market-gap-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent, TranslatePipe, EmptyStateComponent, ErrorStateComponent, SkeletonComponent],
  template: `
    <article class="gap-page" [attr.lang]="i18n.lang()">
      <h1>{{ 'marketGap.title' | t }}</h1>
      <p class="muted">{{ 'marketGap.lead' | t }}</p>
      <p class="callout callout-info"><app-icon name="info" /> <span>{{ 'marketGap.disclaimer' | t }}</span></p>

      <div class="filters">
        <label class="field">
          <span class="label">{{ 'marketGap.country' | t }}</span>
          <select class="input" [value]="country() ?? ''" (change)="setFilter('country', $any($event.target).value)">
            <option value="">{{ 'marketGap.all' | t }}</option>
            @for (c of countries; track c) { <option [value]="c" [selected]="country() === c">{{ 'marketGap.countries.' + c | t }}</option> }
          </select>
        </label>
        <label class="field">
          <span class="label">{{ 'marketGap.role' | t }}</span>
          <select class="input" [value]="role() ?? ''" (change)="setFilter('roleType', $any($event.target).value)">
            <option value="">{{ 'marketGap.all' | t }}</option>
            @for (r of roles; track r) { <option [value]="r" [selected]="role() === r">{{ 'marketGap.roles.' + r | t }}</option> }
          </select>
        </label>
      </div>

      @if (data.initialLoading()) {
        <div class="card"><app-skeleton [rows]="6" /></div>
      } @else if (data.error()) {
        <app-error-state [error]="data.error()" (retry)="data.reload()" />
      } @else if (data.value(); as r) {
        @if (r.total === 0) {
          <div class="card"><app-empty-state icon="search" [title]="'marketGap.empty' | t" [message]="'marketGap.emptyHint' | t" /></div>
        } @else {
          <p class="window" aria-live="polite">{{ windowText() }}</p>
          <div class="card table-card">
            <table class="table table-stack">
              <caption class="sr-only">{{ 'marketGap.caption' | t }}</caption>
              <thead>
                <tr>
                  <th scope="col">{{ 'marketGap.skill' | t }}</th>
                  <th scope="col">{{ 'marketGap.demand' | t }}</th>
                  <th scope="col">{{ 'marketGap.phase' | t }}</th>
                  <th scope="col">{{ 'marketGap.topic' | t }}</th>
                </tr>
              </thead>
              <tbody>
                @for (s of r.skills; track s.tag) {
                  <tr>
                    <th scope="row" [attr.data-label]="'marketGap.skill' | t"><span [innerHTML]="iso(s, 'name')"></span></th>
                    <td [attr.data-label]="'marketGap.demand' | t">
                      <span class="share">
                        <span class="share-bar" aria-hidden="true"><span [style.width.%]="s.share"></span></span>
                        <span class="share-text">{{ share(s) }}</span>
                      </span>
                    </td>
                    <td [attr.data-label]="'marketGap.phase' | t">
                      @if (s.phase; as p) { <span [innerHTML]="iso(p, 'title')"></span> } @else { <span class="muted">{{ 'marketGap.notInRoadmap' | t }}</span> }
                    </td>
                    <td [attr.data-label]="'marketGap.topic' | t">
                      @if (s.topics[0]; as topic) {
                        <a class="topic-link" [routerLink]="['/topics', topic.id]"><span [innerHTML]="iso(topic, 'title')"></span> <app-icon name="chevron-right" [size]="14" /></a>
                      } @else { <span class="muted">{{ 'marketGap.notInRoadmap' | t }}</span> }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      }
    </article>
  `,
  styles: `
    .gap-page { width: 100%; max-width: 56rem; margin: 0 auto; padding: 1.5rem 1rem 2.5rem; display: grid; gap: 14px; }
    .gap-page h1 { font-size: 1.75rem; margin: 0; }
    .gap-page p { margin: 0; }
    .callout { display: flex; gap: 8px; align-items: flex-start; }
    .filters { display: flex; flex-wrap: wrap; gap: 12px; }
    .filters .field { display: grid; gap: 4px; flex: 1 1 12rem; min-width: 0; }
    .filters select { min-height: 44px; width: 100%; }
    .window { font-weight: 600; }
    .share { display: inline-flex; align-items: center; gap: 8px; }
    .share-bar { inline-size: 64px; block-size: 6px; border-radius: 3px; background: var(--surface-2); overflow: hidden; flex: none; }
    .share-bar > span { display: block; block-size: 100%; background: var(--accent); }
    .share-text { white-space: nowrap; }
    .topic-link { display: inline-flex; align-items: center; gap: 2px; min-height: 44px; font-weight: 600; }
  `,
})
export default class MarketGapPage {
  protected readonly i18n = inject(I18nService);
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly countries = JOB_COUNTRIES;
  protected readonly roles = JOB_ROLES;
  private readonly query = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });
  protected readonly country = computed(() => parseCountry(this.query().get('country')));
  protected readonly role = computed(() => parseRole(this.query().get('roleType')));

  protected readonly data = createLoader(() => this.api.marketGap(this.country(), this.role()), { immediate: false });

  protected readonly windowText = computed(() => {
    const r = this.data.value();
    if (!r?.total) return '';
    return this.i18n.t('marketGap.window', {
      n: r.total, from: this.i18n.formatDate(r.oldestPostedAt), to: this.i18n.formatDate(r.newestPostedAt),
    });
  });

  constructor() {
    effect(() => {
      this.country();
      this.role();
      void this.data.reload();
    });
  }

  protected share(s: MarketGapSkill): string { return shareLabel(this.i18n, s); }

  /** A name or title with its English runs (C#, ASP.NET Core) isolated, so they keep their order in Arabic. */
  protected iso(obj: object, field: string): string { return isolateLatin(this.i18n.loc(obj, field), this.i18n.lang()); }

  protected setFilter(name: 'country' | 'roleType', value: string): void {
    const next: JobCountry | JobRoleType | null = name === 'country' ? parseCountry(value) : parseRole(value);
    void this.router.navigate([], { relativeTo: this.route, queryParams: { [name]: next }, queryParamsHandling: 'merge', replaceUrl: true });
  }
}
