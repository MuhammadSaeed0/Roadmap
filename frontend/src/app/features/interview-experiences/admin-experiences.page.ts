import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { ApiError } from '../../core/api-error';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/pipes';
import { createLoader } from '../../core/loader';
import { AdminExperience, ExperienceMatch, ExperienceMatchStatus, ExperienceStatus } from '../../core/models';
import { ToastService } from '../../core/ui-services';
import { IconComponent } from '../../shared/icon.component';
import { EmptyStateComponent, ErrorStateComponent, SkeletonComponent } from '../../shared/ui.components';

/**
 * /admin/experiences: the moderation queue for anonymous interview experiences. Each pending one has Approve and
 * Reject with an optional reason; approving runs the matching job, and the suggested question-bank pairs are confirmed
 * or dismissed one by one. Only confirmed pairs count on /interviews.
 */
@Component({
  selector: 'app-admin-experiences-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslatePipe, IconComponent, EmptyStateComponent, ErrorStateComponent, SkeletonComponent],
  template: `
    <article class="adm" [attr.lang]="i18n.lang()">
      <h1>{{ 'experiences.admin.title' | t }}</h1>
      <p class="muted">{{ 'experiences.admin.lead' | t }} <a routerLink="/interview-experiences">{{ 'experiences.title' | t }}</a></p>

      <div class="segmented" role="radiogroup" [attr.aria-label]="'experiences.admin.status' | t">
        @for (s of statuses; track s) {
          <button type="button" role="radio" [attr.aria-checked]="status() === s" [class.active]="status() === s" (click)="setStatus(s)">
            {{ 'experiences.admin.statuses.' + s | t }}</button>
        }
      </div>

      @if (list.initialLoading()) {
        <div class="card"><app-skeleton [rows]="6" /></div>
      } @else if (list.error()) {
        <app-error-state [error]="list.error()" (retry)="list.reload()" />
      } @else if (list.value(); as items) {
        @if (items.length === 0) {
          <div class="card"><app-empty-state icon="check-circle" [title]="'experiences.admin.empty' | t" /></div>
        }
        <ul class="adm-list" role="list">
          @for (e of items; track e.id) {
            <li class="card stack item">
              <div class="row-between">
                <h2>#{{ e.id }} · <span dir="auto">{{ e.roleTitle }}</span></h2>
                <span class="chip chip-sm">{{ 'experiences.admin.statuses.' + e.status | t }}</span>
              </div>
              <p class="small muted">
                {{ 'marketGap.roles.' + e.roleType | t }} · {{ 'marketGap.countries.' + e.country | t }} · {{ 'experiences.sizes.' + e.companySize | t }}
                · {{ e.interviewedAt.slice(0, 7) }} · {{ 'experiences.outcomes.' + e.outcome | t }}
              </p>
              <ol class="small stages">
                @for (s of e.stages; track $index) {
                  <li><strong dir="auto">{{ s.name }}</strong> · {{ 'experiences.kinds.' + s.kind | t }}
                    @if (s.durationMinutes) { · {{ 'experiences.minutes' | t: { n: s.durationMinutes } }} }
                    @if (s.notes) { <br /><span class="muted" dir="auto">{{ s.notes }}</span> }</li>
                }
              </ol>
              <ol class="questions">
                @for (q of e.questions; track $index; let i = $index) {
                  <li>
                    <span dir="auto">{{ q }}</span>
                    @for (m of matchesFor(e, i); track m.id) {
                      <div class="match" [attr.data-status]="m.status">
                        <span class="small"><app-icon name="link" [size]="12" /> <span dir="auto">{{ i18n.pick(m.questionEn, m.questionAr) }}</span>
                          <span class="muted">({{ (m.score * 100).toFixed(0) }}%)</span></span>
                        <span class="row-gap">
                          @if (m.status !== 'Confirmed') {
                            <button type="button" class="btn btn-secondary btn-xs" [disabled]="busy() === e.id" (click)="setMatch(m, 'Confirmed')">
                              <app-icon name="check" [size]="12" /> {{ 'experiences.admin.confirm' | t }}</button>
                          } @else { <span class="chip chip-sm ok">{{ 'experiences.admin.confirmed' | t }}</span> }
                          @if (m.status !== 'Dismissed') {
                            <button type="button" class="btn btn-ghost btn-xs" [disabled]="busy() === e.id" (click)="setMatch(m, 'Dismissed')">
                              {{ 'experiences.admin.dismiss' | t }}</button>
                          }
                        </span>
                      </div>
                    }
                  </li>
                }
              </ol>
              @if (e.takeHome; as th) {
                <p class="small"><strong>{{ 'experiences.takeHomeSection' | t }}:</strong> {{ th.description }}
                  @if (th.hours) { ({{ 'experiences.hours' | t: { n: th.hours } }}) }</p>
              }
              @if (e.reviewReason) { <p class="small muted">{{ 'experiences.admin.reason' | t }}: {{ e.reviewReason }}</p> }

              @if (e.status === 'Pending') {
                <div class="field">
                  <label [for]="'reason-' + e.id">{{ 'experiences.admin.reason' | t }} <span class="muted">{{ 'auth.optional' | t }}</span></label>
                  <input [id]="'reason-' + e.id" class="input" maxlength="500" [value]="reasons()[e.id] ?? ''" (input)="setReason(e.id, $any($event.target).value)" />
                </div>
                <div class="row-gap">
                  <button type="button" class="btn btn-primary" [disabled]="busy() === e.id" (click)="review(e, 'approve')">
                    <app-icon name="check" [size]="15" /> {{ 'experiences.admin.approve' | t }}</button>
                  <button type="button" class="btn btn-secondary" [disabled]="busy() === e.id" (click)="review(e, 'reject')">
                    <app-icon name="x" [size]="15" /> {{ 'experiences.admin.reject' | t }}</button>
                </div>
              } @else if (e.status === 'Approved') {
                <div class="row-gap">
                  <button type="button" class="btn btn-ghost btn-sm" [disabled]="busy() === e.id" (click)="rematch(e)">
                    <app-icon name="refresh" [size]="14" /> {{ 'experiences.admin.rematch' | t }}</button>
                </div>
              }
            </li>
          }
        </ul>
      }
    </article>
  `,
  styles: `
    .adm { width: 100%; max-width: 56rem; margin: 0 auto; padding: 1.5rem 1rem 2.5rem; display: grid; gap: 14px; min-width: 0; grid-template-columns: minmax(0, 1fr); }
    .adm h1 { font-size: 1.5rem; margin: 0; }
    .adm h2 { font-size: 1.05rem; margin: 0; }
    .adm p { margin: 0; }
    .segmented { flex-wrap: wrap; justify-self: start; }
    .adm-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; }
    .item { min-width: 0; overflow-wrap: anywhere; }
    .stages, .questions { margin: 0; padding-inline-start: 1.2rem; display: grid; gap: 6px; }
    .match { display: flex; flex-wrap: wrap; gap: 6px 10px; align-items: center; justify-content: space-between; margin-top: 4px;
      padding: 6px 8px; border-radius: var(--radius-sm); background: var(--surface-2); }
    .match[data-status='Dismissed'] { opacity: 0.6; }
    .chip.ok { background: var(--success-soft); color: var(--success); }
    .btn { min-height: 36px; }
  `,
})
export default class AdminExperiencesPage {
  protected readonly i18n = inject(I18nService);
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);

  protected readonly statuses: ExperienceStatus[] = ['Pending', 'Approved', 'Rejected'];
  protected readonly status = signal<ExperienceStatus>('Pending');
  protected readonly reasons = signal<Record<number, string>>({});
  protected readonly busy = signal<number | null>(null);
  protected readonly list = createLoader(() => this.api.adminExperiences(this.status()));

  protected setStatus(s: ExperienceStatus): void {
    this.status.set(s);
    void this.list.reload();
  }

  protected setReason(id: number, value: string): void { this.reasons.update(r => ({ ...r, [id]: value })); }

  protected matchesFor(e: AdminExperience, index: number): ExperienceMatch[] { return e.matches.filter(m => m.questionIndex === index); }

  protected review(e: AdminExperience, decision: 'approve' | 'reject'): Promise<void> {
    return this.run(e.id, () => this.api.reviewExperience(e.id, decision, this.reasons()[e.id]?.trim() || null),
      decision === 'approve' ? 'experiences.admin.approved' : 'experiences.admin.rejected');
  }

  protected rematch(e: AdminExperience): Promise<void> {
    return this.run(e.id, () => this.api.rematchExperience(e.id), 'experiences.admin.rematched');
  }

  protected setMatch(m: ExperienceMatch, status: ExperienceMatchStatus): Promise<void> {
    const owner = this.list.value()?.find(e => e.matches.some(x => x.id === m.id));
    return this.run(owner?.id ?? 0, () => this.api.setExperienceMatch(m.id, status), null);
  }

  /** Runs one action and puts the updated experience back in the list (still in place, so the admin sees its matches). */
  private async run(id: number, action: () => Promise<AdminExperience>, done: string | null): Promise<void> {
    this.busy.set(id);
    try {
      const updated = await action();
      this.list.update(items => items.map(x => (x.id === updated.id ? updated : x)));
      if (done) this.toast.success(this.i18n.t(done));
    } catch (e) {
      this.toast.error(this.i18n.errorMessage(ApiError.from(e)));
    } finally {
      this.busy.set(null);
    }
  }
}
