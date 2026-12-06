import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { LocalizePipe, TranslatePipe } from '../../core/i18n/pipes';
import { createLoader } from '../../core/loader';
import { IconComponent } from '../../shared/icon.component';
import { EmptyStateComponent, ErrorStateComponent, SkeletonComponent } from '../../shared/ui.components';

/**
 * /showcase ("مشاريع المتعلمين"): learners' projects with a live link and a finished code review, listed only when the
 * learner turned it on from the project page. The server applies all three conditions. One card per row on a phone;
 * long links wrap instead of overflowing.
 */
@Component({
  selector: 'app-showcase-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslatePipe, LocalizePipe, IconComponent, EmptyStateComponent, ErrorStateComponent, SkeletonComponent],
  template: `
    <article class="showcase" [attr.lang]="i18n.lang()">
      <h1>{{ 'showcase.title' | t }}</h1>
      <p class="muted">{{ 'showcase.lead' | t }}</p>

      @if (data.initialLoading()) {
        <div class="grid-cards">@for (i of [1, 2, 3]; track i) { <div class="card"><app-skeleton [rows]="4" /></div> }</div>
      } @else if (data.error()) {
        <app-error-state [error]="data.error()" (retry)="data.reload()" />
      } @else if (data.value(); as items) {
        @if (items.length === 0) {
          <div class="card">
            <app-empty-state icon="globe" [title]="'showcase.empty' | t" [message]="'showcase.emptyHint' | t">
              <a class="btn btn-secondary btn-sm" routerLink="/deploy">{{ 'deploy.title' | t }}</a>
            </app-empty-state>
          </div>
        } @else {
          <ul class="grid-cards" role="list">
            @for (p of items; track p.liveUrl) {
              <li class="card item">
                <div class="head">
                  <h2>{{ p | loc: 'title' }}</h2>
                  @if (p.isReviewed) { <span class="badge reviewed-badge"><app-icon name="check-circle" [size]="12" /> {{ 'reviews.reviewedBadge' | t }}</span> }
                </div>
                <p class="small muted" dir="ltr">{{ p.techStack }}</p>
                @if (p.learnerName) { <p class="small">{{ 'showcase.by' | t: { name: p.learnerName } }}</p> }
                <dl class="links">
                  <div><dt>{{ 'projects.live.label' | t }}</dt>
                    <dd><a dir="ltr" [href]="p.liveUrl" target="_blank" rel="noopener noreferrer nofollow ugc">{{ p.liveUrl }}</a></dd></div>
                  @if (p.repositoryUrl) {
                    <div><dt>{{ 'projects.repository' | t }}</dt>
                      <dd><a dir="ltr" [href]="p.repositoryUrl" target="_blank" rel="noopener noreferrer nofollow ugc">{{ p.repositoryUrl }}</a></dd></div>
                  }
                </dl>
                @if (p.liveStatus === 'down') { <span class="chip chip-sm chip-warn"><app-icon name="alert" [size]="12" /> {{ 'projects.live.status.down' | t }}</span> }
                <a class="btn btn-primary btn-sm open" [href]="p.liveUrl" target="_blank" rel="noopener noreferrer nofollow ugc">
                  {{ 'showcase.open' | t }} <app-icon name="external" [size]="13" /></a>
              </li>
            }
          </ul>
        }
      }
      <p class="small"><a routerLink="/deploy">{{ 'showcase.addYours' | t }}</a></p>
    </article>
  `,
  styles: `
    .showcase { width: 100%; max-width: 64rem; margin: 0 auto; padding: 1.5rem 1rem 2.5rem; display: grid; gap: 14px; min-width: 0; }
    .showcase h1 { font-size: 1.75rem; margin: 0; }
    .showcase p { margin: 0; }
    .grid-cards { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; grid-template-columns: repeat(auto-fill, minmax(min(100%, 18rem), 1fr)); }
    .item { display: flex; flex-direction: column; gap: 8px; margin: 0; min-width: 0; }
    .head { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: space-between; }
    .head h2 { font-size: 1.1rem; margin: 0; }
    .links { margin: 0; display: grid; gap: 6px; }
    .links dt { font-size: 0.78rem; color: var(--text-2); }
    .links dd { margin: 0; overflow-wrap: anywhere; word-break: break-word; font-size: 0.86rem; }
    .open { align-self: flex-start; min-height: 44px; margin-top: auto; }
  `,
})
export default class ShowcasePage {
  protected readonly i18n = inject(I18nService);
  private readonly api = inject(ApiService);
  protected readonly data = createLoader(() => this.api.showcase());
}
