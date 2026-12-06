import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiError } from '../../core/api-error';
import { ApiService } from '../../core/api.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/pipes';
import { ReviewChecklistItem, ReviewRequest } from '../../core/models';
import { ToastService } from '../../core/ui-services';
import { IconComponent } from '../../shared/icon.component';
import { ReviewResultComponent } from './review-result.component';
import { ReviewScaleComponent } from './review-scale.component';

/** The same rule as the API (PeerReviewService.IsGitHubRepository): https://github.com/owner/repo, optionally deeper. */
const GITHUB_REPOSITORY = /^https?:\/\/(www\.)?github\.com\/[A-Za-z0-9-]+\/[A-Za-z0-9._-]+(\/.*)?$/i;
export function isGitHubRepository(url: string | null | undefined): boolean { return !!url && GITHUB_REPOSITORY.test(url.trim()); }

/** Why a main project can't ask for a code review yet, checked in the API's order; null when it can. */
export type ReviewBlock = 'repository' | 'progress' | 'github' | 'pending';
export function reviewBlock(repositoryUrl: string | null | undefined, progress: number, latest: ReviewRequest | null): ReviewBlock | null {
  if (!repositoryUrl?.trim()) return 'repository';
  if (progress <= 0) return 'progress';
  if (!isGitHubRepository(repositoryUrl)) return 'github';
  if (latest && (latest.status === 'Open' || latest.status === 'Claimed')) return 'pending';
  return null;
}

/**
 * Code review of a project by another learner (or an admin).
 * - Main project ("main"): sits in the repository card, right under its save button: a "Request review" button that is
 *   disabled with the reason underneath while a rule fails, the status chip, and the finished review.
 * - Project library ("library"): the older card, for a finished project with a repository link.
 */
@Component({
  selector: 'app-peer-review-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent, TranslatePipe, ReviewScaleComponent, ReviewResultComponent],
  styles: `
    .code-review { display: flex; flex-direction: column; gap: 10px; border-top: 1px solid var(--border); padding-top: 12px; margin-top: 12px; }
    .code-review .head { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    .code-review .head h3 { font-size: 0.95rem; margin: 0; flex: 1 1 auto; min-width: 0; }
    .code-review .actions { display: flex; flex-wrap: wrap; gap: 8px; }
    .code-review .actions .btn { min-height: 44px; }
    .status-chip[data-status='Completed'] { background: var(--success-soft); color: var(--success); border-color: transparent; }
    .status-chip[data-status='Claimed'] { background: var(--accent-soft, var(--surface-2)); }
    .block { margin: 0; }
    @media (max-width: 480px) { .code-review .actions .btn { flex: 1 1 100%; justify-content: center; } }
  `,
  template: `
    @if (kind() === 'main') {
      <div class="code-review" aria-labelledby="code-review-h">
        <div class="head">
          <h3 id="code-review-h"><app-icon name="user" [size]="16" /> {{ 'reviews.cardTitle' | t }}</h3>
          @if (latest(); as r) {
            <span class="chip chip-sm status-chip" [attr.data-status]="r.status" role="status" [attr.aria-label]="('reviews.statusLabel' | t) + ': ' + ('reviews.status.' + r.status | t)">
              {{ 'reviews.status.' + r.status | t }}</span>
          }
        </div>
        @if (!latest() || latest()!.status === 'Cancelled') { <p class="small muted block">{{ 'reviews.requestHint' | t }}</p> }
        @if (latest(); as r) {
          @if (r.status === 'Claimed' && r.reviewerName) { <p class="small block">{{ 'reviews.inReview' | t: { name: r.reviewerName } }}</p> }
          @if (r.status === 'Completed') {
            <p class="small block">{{ 'reviews.done' | t: { name: r.reviewerName ?? ('discussions.deleted' | t) } }}</p>
            <app-review-result [review]="r" [checklist]="checklist()" [criteria]="criteria()" />
          }
        }
        <div class="actions">
          @if (block() !== 'pending') {
            <button type="button" class="btn btn-secondary btn-sm" [disabled]="busy() || !!block()" (click)="ask()"
                    [attr.aria-describedby]="block() ? 'code-review-block' : null">
              <app-icon name="message-square" [size]="14" /> {{ (latest()?.status === 'Completed' ? 'reviews.requestCodeAgain' : 'reviews.requestCode') | t }}</button>
          }
          <a class="btn btn-ghost btn-sm" routerLink="/reviews" [queryParams]="{ tab: 'requested' }">{{ 'reviews.title' | t }}</a>
        </div>
        @if (block(); as b) { <p id="code-review-block" class="tiny muted block">{{ 'reviews.block.' + b | t }}</p> }
      </div>
    } @else {
      <section class="card stack" aria-labelledby="peer-h">
        <h2 id="peer-h" class="card-title"><app-icon name="user" /> {{ 'reviews.cardTitle' | t }}</h2>
        @if (latest(); as r) {
          @switch (r.status) {
            @case ('Open') { <p class="small">{{ 'reviews.waiting' | t }}</p> }
            @case ('Claimed') { <p class="small">{{ 'reviews.inReview' | t: { name: r.reviewerName ?? '' } }}</p> }
            @case ('Completed') {
              <p class="small">{{ 'reviews.done' | t: { name: r.reviewerName ?? ('discussions.deleted' | t) } }}</p>
              @if (r.scores && criteria().length) { <app-review-scale [criteria]="criteria()" [scores]="r.scores" [readonly]="true" idPrefix="peer-" /> }
              @if (r.notes) { <p class="small" dir="auto">{{ r.notes }}</p> }
            }
          }
        } @else {
          <p class="small muted">{{ 'reviews.cardIntro' | t }}</p>
          @if (!finished()) { <p class="tiny muted">{{ 'reviews.needFinished' | t }}</p> }
          @else if (!hasRepository()) { <p class="tiny muted">{{ 'reviews.needRepository' | t }}</p> }
        }
        <div class="row-gap">
          @if (!latest() || latest()!.status === 'Completed') {
            <button type="button" class="btn btn-secondary btn-sm" [disabled]="busy() || !finished() || !hasRepository()" (click)="ask()">
              {{ (latest() ? 'reviews.askAgain' : 'reviews.ask') | t }}</button>
          }
          <a class="btn btn-ghost btn-sm" routerLink="/reviews">{{ 'reviews.title' | t }}</a>
        </div>
      </section>
    }
  `,
})
export class PeerReviewCardComponent {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  private readonly i18n = inject(I18nService);

  readonly projectId = input.required<number>();
  /** "library" when projectId is a Project library project. */
  readonly kind = input<'main' | 'library'>('main');
  /** Library projects: every step done. */
  readonly finished = input(false);
  /** Library projects: a repository link is saved. */
  readonly hasRepository = input(false);
  /** Main projects: the saved repository link. */
  readonly repositoryUrl = input<string | null>(null);
  /** Main projects: progress 0-100 (completed core tasks). */
  readonly progress = input(0);

  protected readonly latest = signal<ReviewRequest | null>(null);
  protected readonly criteria = signal<string[]>([]);
  protected readonly checklist = signal<ReviewChecklistItem[]>([]);
  protected readonly busy = signal(false);
  protected readonly block = computed(() => reviewBlock(this.repositoryUrl(), this.progress(), this.latest()));

  constructor() {
    effect(() => {
      const id = this.projectId();
      const kind = this.kind();
      untracked(() => void this.load(id, kind));
    });
  }

  private async load(id: number, kind: 'main' | 'library'): Promise<void> {
    try {
      const latest = kind === 'library'
        ? this.api.guidedReviewRequest(id)
        : this.api.projectReviewRequests(id).then(list => list[0] ?? null);
      const [r, lists] = await Promise.all([latest, this.api.reviewRequests()]);
      this.latest.set(r ?? null);
      this.criteria.set(lists.criteria);
      this.checklist.set(lists.checklist ?? []);
    } catch { /* the card stays in its empty state */ }
  }

  protected async ask(): Promise<void> {
    this.busy.set(true);
    try {
      this.latest.set(await (this.kind() === 'library' ? this.api.requestGuidedReview(this.projectId()) : this.api.requestReview(this.projectId())));
      this.toast.success(this.i18n.t('reviews.asked'));
    } catch (e) {
      this.toast.error(this.i18n.errorMessage(ApiError.from(e)));
    } finally {
      this.busy.set(false);
    }
  }
}
