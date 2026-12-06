import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiError } from '../../core/api-error';
import { ApiService } from '../../core/api.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { FormatDatePipe, LocalizePipe, TranslatePipe } from '../../core/i18n/pipes';
import { createLoader } from '../../core/loader';
import { ReviewChecklistItem, ReviewRequest, ReviewStatus, ReviewVerdict } from '../../core/models';
import { ConfirmService, ToastService } from '../../core/ui-services';
import { IconComponent } from '../../shared/icon.component';
import { EmptyStateComponent, ErrorStateComponent, PageHeaderComponent, SkeletonComponent } from '../../shared/ui.components';
import { ReviewResultComponent } from './review-result.component';
import { ReviewScaleComponent } from './review-scale.component';

type Tab = 'open' | 'reviewing' | 'requested' | 'all';
const STATUSES: ReviewStatus[] = ['Open', 'Claimed', 'Completed', 'Cancelled'];

/**
 * Peer reviews: requests I can take, reviews I'm doing, and the reviews I asked for. An admin also gets "All requests"
 * (/api/admin/review-requests) with a status filter, to reject a request or put a claimed one back. /admin/reviews lands here.
 * A main-project review marks each portfolio checklist item pass / needs work, with exactly three fixes, a note and the scores.
 */
@Component({
  selector: 'app-reviews-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent, TranslatePipe, FormatDatePipe, PageHeaderComponent, SkeletonComponent,
    ErrorStateComponent, EmptyStateComponent, ReviewScaleComponent, ReviewResultComponent, LocalizePipe],
  styles: `
    .list { display: flex; flex-direction: column; gap: 12px; list-style: none; margin: 0; padding: 0; }
    .list .card { margin: 0; display: flex; flex-direction: column; gap: 10px; }
    .meta { margin: 0; }
    .verdicts { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
    .verdict { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; align-items: center; }
    .verdict-name { font-size: 0.86rem; }
    .toggle { display: inline-flex; gap: 2px; }
    .toggle button { min-height: 36px; padding: 4px 10px; border: 1px solid var(--border); background: var(--surface-2); border-radius: var(--radius-xs); font-weight: 600; color: var(--text-2); cursor: pointer; }
    .toggle button[aria-pressed='true'][data-v='pass'] { background: var(--success); border-color: var(--success); color: #fff; }
    .toggle button[aria-pressed='true'][data-v='needsWork'] { background: var(--warning); border-color: var(--warning); color: #fff; }
    fieldset { border: 0; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; min-width: 0; }
    legend { font-weight: 650; font-size: 0.92rem; padding: 0; margin-bottom: 4px; }
    .status-filter { display: grid; gap: 4px; max-width: 16rem; margin-bottom: 12px; }
    .status-filter select { min-height: 44px; }
    @media (max-width: 480px) { .verdict { grid-template-columns: 1fr; } .toggle button { flex: 1; min-height: 44px; } .toggle { display: flex; } }
  `,
  template: `
    <app-page-header [title]="'reviews.title' | t" [subtitle]="'reviews.subtitle' | t" />

    <div class="tabs" role="tablist" data-tour="reviews-tabs" [attr.aria-label]="'reviews.title' | t">
      @for (t of visibleTabs(); track t) {
        <button type="button" role="tab" [id]="'rv-tab-' + t" [attr.aria-selected]="tab() === t" [attr.aria-controls]="'rv-panel-' + t"
                [class.active]="tab() === t" (click)="setTab(t)">
          {{ 'reviews.tabs.' + t | t }} @if (count(t); as n) { <span class="chip-count">{{ n }}</span> }
        </button>
      }
    </div>

    @if (tab() === 'all') {
      <label class="status-filter">
        <span class="label">{{ 'reviews.admin.status' | t }}</span>
        <select class="input" [value]="status() ?? ''" (change)="setStatus($any($event.target).value)">
          <option value="">{{ 'reviews.admin.any' | t }}</option>
          @for (s of statuses; track s) { <option [value]="s" [selected]="status() === s">{{ 'reviews.status.' + s | t }}</option> }
        </select>
      </label>
    }

    @if (data.initialLoading()) {
      <div class="card"><app-skeleton [rows]="5" /></div>
    } @else if (data.error()) {
      <app-error-state [error]="data.error()" (retry)="data.reload()" />
    } @else if (data.value(); as d) {
      <div role="tabpanel" [id]="'rv-panel-' + tab()" [attr.aria-labelledby]="'rv-tab-' + tab()" data-tour="reviews-list">
        @if (items().length === 0) {
          <app-empty-state icon="check-circle" [title]="'reviews.empty.' + tab() | t" [message]="'reviews.emptyHint.' + tab() | t">
            @if (tab() === 'requested') { <a routerLink="/projects" class="btn btn-secondary btn-sm">{{ 'nav.projects' | t }}</a> }
          </app-empty-state>
        } @else {
          <ul class="list" role="list">
            @for (r of items(); track r.id) {
              <li>
                <article class="card">
                  <div class="row-between">
                    <h2 class="section-title meta"><app-icon name="folder" /> {{ i18n.pick(r.projectTitleEn, r.projectTitleAr) }}</h2>
                    <span class="badge" [attr.data-status]="r.status === 'Completed' ? 'Completed' : r.status === 'Claimed' ? 'InProgress' : null">{{ 'reviews.status.' + r.status | t }}</span>
                  </div>
                  <p class="row-gap tiny muted meta">
                    <span>{{ 'reviews.by' | t: { name: r.requesterName } }}</span>
                    <span>{{ r.createdAt | fmtDate }}</span>
                    @if (r.reviewerName && !r.isReviewer) { <span>{{ 'reviews.reviewer' | t: { name: r.reviewerName } }}</span> }
                  </p>
                  <a class="small" [href]="r.repositoryUrl" target="_blank" rel="noopener noreferrer nofollow" dir="ltr">
                    <app-icon name="external" [size]="13" /> {{ r.repositoryUrl }}</a>
                  @if (r.progress != null && !r.isMine) { <p class="tiny muted meta">{{ 'reviews.progress' | t: { n: r.progress } }}</p> }

                  @if (r.isReviewer && r.status === 'Claimed') {
                    <p class="small muted meta">{{ (r.projectId ? 'reviews.howToFull' : 'reviews.howTo') | t }}</p>
                    @if (r.projectId && checklist().length) {
                      <fieldset>
                        <legend>{{ 'reviews.checklistTitle' | t }}</legend>
                        <ul class="verdicts" role="list">
                          @for (item of checklist(); track item.key) {
                            <li class="verdict">
                              <span class="verdict-name" [id]="'rv' + r.id + '-c-' + item.key">{{ item | loc: 'title' }}</span>
                              <span class="toggle" role="group" [attr.aria-labelledby]="'rv' + r.id + '-c-' + item.key">
                                @for (v of verdicts; track v) {
                                  <button type="button" [attr.data-v]="v" [attr.aria-pressed]="verdictOf(r.id, item.key) === v"
                                          (click)="setVerdict(r.id, item.key, v)">{{ 'reviews.verdict.' + v | t }}</button>
                                }
                              </span>
                            </li>
                          }
                        </ul>
                      </fieldset>
                      <fieldset>
                        <legend>{{ 'reviews.fixesTitle' | t }}</legend>
                        <p class="tiny muted meta">{{ 'reviews.fixesHint' | t }}</p>
                        @for (i of [0, 1, 2]; track i) {
                          <div class="field">
                            <label [for]="'rv-fix-' + r.id + '-' + i">{{ 'reviews.fix' | t: { n: i + 1 } }}</label>
                            <input class="input" maxlength="500" dir="auto" [id]="'rv-fix-' + r.id + '-' + i"
                                   [value]="fixesOf(r.id)[i]" (input)="setFix(r.id, i, $any($event.target).value)" />
                          </div>
                        }
                      </fieldset>
                    }
                    <fieldset>
                      <legend>{{ 'reviews.scoresTitle' | t }}</legend>
                      <app-review-scale [criteria]="d.criteria" [scores]="draft(r.id)" [idPrefix]="'rv' + r.id + '-'" (changed)="setScore(r.id, $event)" />
                    </fieldset>
                    <div class="field">
                      <label [for]="'rv-notes-' + r.id">{{ 'reviews.noteLabel' | t }}</label>
                      <textarea class="input" rows="3" maxlength="4000" dir="auto" [id]="'rv-notes-' + r.id" #notes></textarea>
                    </div>
                    <div class="row-gap">
                      <button type="button" class="btn btn-primary btn-sm" [disabled]="busy() || !complete(r, d.criteria)" (click)="submit(r, notes.value)">{{ 'reviews.submit' | t }}</button>
                      <button type="button" class="btn btn-ghost btn-sm" [disabled]="busy()" (click)="release(r)">{{ 'reviews.release' | t }}</button>
                    </div>
                  } @else if (r.status === 'Completed' && r.scores) {
                    <app-review-result [review]="r" [checklist]="checklist()" [criteria]="d.criteria" />
                  }

                  @if (tab() === 'open') {
                    <div><button type="button" class="btn btn-primary btn-sm" [disabled]="busy()" (click)="claim(r)">{{ 'reviews.claim' | t }}</button></div>
                  }
                  @if (tab() === 'all' && (r.status === 'Open' || r.status === 'Claimed')) {
                    <div class="row-gap">
                      @if (r.status === 'Claimed') { <button type="button" class="btn btn-ghost btn-sm" [disabled]="busy()" (click)="adminUpdate(r, 'reopen')">{{ 'reviews.admin.reopen' | t }}</button> }
                      <button type="button" class="btn btn-ghost btn-sm btn-danger-text" [disabled]="busy()" (click)="adminUpdate(r, 'cancel')">{{ 'reviews.admin.reject' | t }}</button>
                    </div>
                  }
                  @if (r.isMine && (r.status === 'Open' || r.status === 'Claimed')) {
                    <div><button type="button" class="btn btn-ghost btn-sm btn-danger-text" [disabled]="busy()" (click)="cancel(r)">{{ 'reviews.cancel' | t }}</button></div>
                  }
                </article>
              </li>
            }
          </ul>
        }
      </div>
    }
  `,
})
export default class ReviewsPage {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  protected readonly i18n = inject(I18nService);

  protected readonly tabs: Tab[] = ['open', 'reviewing', 'requested', 'all'];
  protected readonly statuses = STATUSES;
  protected readonly verdicts: ReviewVerdict[] = ['pass', 'needsWork'];
  protected readonly tab = signal<Tab>('open');
  protected readonly status = signal<ReviewStatus | null>(null);
  protected readonly busy = signal(false);
  private readonly drafts = signal<Record<number, Record<string, number>>>({});
  private readonly verdictDrafts = signal<Record<number, Record<string, ReviewVerdict>>>({});
  private readonly fixDrafts = signal<Record<number, string[]>>({});

  protected readonly data = createLoader(() => this.api.reviewRequests());
  /** Admins only: every request of the chosen status. */
  private readonly adminData = createLoader(() => this.api.adminReviewRequests(this.status()), { immediate: false });
  protected readonly isAdmin = computed(() => !!this.data.value()?.isAdmin);
  protected readonly visibleTabs = computed(() => this.tabs.filter(t => t !== 'all' || this.isAdmin()));
  protected readonly checklist = computed<ReviewChecklistItem[]>(() => this.data.value()?.checklist ?? []);
  protected readonly items = computed(() => {
    const d = this.data.value();
    if (!d) return [];
    switch (this.tab()) {
      case 'open': return d.open;
      case 'reviewing': return d.reviewing;
      case 'requested': return d.requested;
      case 'all': return this.adminData.value()?.all ?? [];
    }
  });

  constructor() {
    inject(ActivatedRoute).queryParamMap.pipe(takeUntilDestroyed()).subscribe(q => {
      const t = q.get('tab') as Tab;
      this.tab.set(this.tabs.includes(t) ? t : 'open');
      const s = q.get('status') as ReviewStatus;
      this.status.set(STATUSES.includes(s) ? s : null);
      if (this.tab() === 'all') void this.adminData.reload();
    });
  }

  protected setTab(tab: Tab): void {
    void this.router.navigate([], { queryParams: { tab: tab === 'open' ? null : tab, status: tab === 'all' ? this.status() : null }, replaceUrl: true });
  }

  protected setStatus(value: string): void {
    const s = STATUSES.includes(value as ReviewStatus) ? value as ReviewStatus : null;
    void this.router.navigate([], { queryParams: { tab: 'all', status: s }, replaceUrl: true });
  }

  protected verdictOf(id: number, key: string): ReviewVerdict | undefined { return this.verdictDrafts()[id]?.[key]; }
  protected setVerdict(id: number, key: string, v: ReviewVerdict): void {
    this.verdictDrafts.update(d => ({ ...d, [id]: { ...(d[id] ?? {}), [key]: v } }));
  }
  protected fixesOf(id: number): string[] { return this.fixDrafts()[id] ?? ['', '', '']; }
  protected setFix(id: number, i: number, value: string): void {
    this.fixDrafts.update(d => { const f = [...(d[id] ?? ['', '', ''])]; f[i] = value; return { ...d, [id]: f }; });
  }

  protected count(tab: Tab): number {
    const d = this.data.value();
    if (!d || tab === 'all') return 0;
    return tab === 'open' ? d.open.length : tab === 'reviewing' ? d.reviewing.filter(r => r.status === 'Claimed').length : 0;
  }

  protected draft(id: number): Record<string, number> { return this.drafts()[id] ?? {}; }
  /** Every score; for a main project also every checklist item and three written fixes. */
  protected complete(r: ReviewRequest, criteria: string[]): boolean {
    if (!criteria.every(c => this.draft(r.id)[c] !== undefined)) return false;
    if (!r.projectId) return true;
    return this.checklist().every(i => !!this.verdictOf(r.id, i.key)) && this.fixesOf(r.id).every(f => f.trim().length > 0);
  }
  protected setScore(id: number, e: { criterion: string; value: number }): void {
    this.drafts.update(d => ({ ...d, [id]: { ...(d[id] ?? {}), [e.criterion]: e.value } }));
  }

  private async run(work: () => Promise<unknown>, done?: string): Promise<void> {
    this.busy.set(true);
    try {
      await work();
      if (done) this.toast.success(this.i18n.t(done));
      await this.data.reload();
      if (this.tab() === 'all') await this.adminData.reload();
    } catch (e) {
      this.toast.error(this.i18n.errorMessage(ApiError.from(e)));
    } finally {
      this.busy.set(false);
    }
  }

  protected claim(r: ReviewRequest) {
    return this.run(async () => { await this.api.claimReview(r.id); this.setTab('reviewing'); }, 'reviews.claimed');
  }
  protected release(r: ReviewRequest) { return this.run(() => this.api.releaseReview(r.id)); }
  protected submit(r: ReviewRequest, notes: string) {
    const extra = r.projectId ? { criteria: this.verdictDrafts()[r.id] ?? {}, threeFixes: this.fixesOf(r.id).map(f => f.trim()) } : {};
    return this.run(() => this.api.submitReview(r.id, { scores: this.draft(r.id), notes: notes.trim() || null, ...extra }), 'reviews.submitted');
  }
  protected async adminUpdate(r: ReviewRequest, action: 'cancel' | 'reopen') {
    if (action === 'cancel' && !(await this.confirm.ask({ message: this.i18n.t('reviews.admin.rejectConfirm'), danger: true }))) return;
    await this.run(() => this.api.adminUpdateReview(r.id, action), 'reviews.admin.updated');
  }
  protected async cancel(r: ReviewRequest) {
    if (!(await this.confirm.ask({ message: this.i18n.t('reviews.cancelConfirm'), danger: true }))) return;
    await this.run(() => this.api.cancelReview(r.id));
  }
}
