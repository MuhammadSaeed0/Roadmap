import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FeaturesService } from '../../core/features.service';
import { RouterLink } from '@angular/router';
import { ApiError } from '../../core/api-error';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/pipes';
import { ToastService } from '../../core/ui-services';
import { IconComponent } from '../../shared/icon.component';
import { AdminApiService, JobAdImportResult } from './admin-api.service';

/**
 * The "Job ads" tab: imports a JSON array of real junior job ads for /market-gap. The server checks every row on its own
 * and saves the good ones; the rejected rows are listed here with their reasons, so the file can be fixed and sent again.
 */
@Component({
  selector: 'app-admin-job-ads',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, IconComponent, RouterLink],
  template: `
    <section class="card stack" aria-labelledby="job-ads-h">
      <h2 id="job-ads-h" class="card-title"><app-icon name="upload" /> {{ 'marketGap.admin.title' | t }}</h2>
      <p class="muted small">{{ 'marketGap.admin.help' | t }}</p>
      <p class="muted small">{{ 'marketGap.admin.rules' | t }}</p>
      <div class="field">
        <label for="job-ads-file">{{ 'marketGap.admin.file' | t }}</label>
        <input id="job-ads-file" class="input" type="file" accept="application/json,.json" (change)="read($event)"
               [attr.aria-invalid]="!!fileError()" [attr.aria-describedby]="fileError() ? 'job-ads-error' : null" />
        @if (fileError()) { <small id="job-ads-error" class="field-error" role="alert">{{ fileError() }}</small> }
        @if (rows(); as r) { <small class="muted">{{ 'marketGap.admin.rows' | t: { n: r.length } }}</small> }
      </div>
      <div class="actions">
        <button type="button" class="btn btn-primary" [disabled]="!rows()?.length || busy()" (click)="send()">{{ 'marketGap.admin.import' | t }}</button>
        @if (marketGapOn) { <a class="btn btn-ghost" routerLink="/market-gap">{{ 'marketGap.seeAll' | t }}</a> }
      </div>

      @if (result(); as res) {
        <p class="callout callout-info" role="status">{{ 'marketGap.admin.imported' | t: { n: res.imported } }}</p>
        @if (res.rejected.length) {
          <h3>{{ 'marketGap.admin.rejected' | t }} ({{ res.rejected.length }})</h3>
          <table class="table table-stack rejected">
            <thead><tr><th scope="col">{{ 'marketGap.admin.row' | t }}</th><th scope="col">{{ 'marketGap.admin.reasons' | t }}</th></tr></thead>
            <tbody>
              @for (r of res.rejected; track r.index) {
                <tr>
                  <th scope="row" [attr.data-label]="'marketGap.admin.row' | t">
                    <span>{{ r.index + 1 }}</span>
                    @if (r.sourceUrl) { <bdi dir="ltr" class="tiny muted url">{{ r.sourceUrl }}</bdi> }
                  </th>
                  <td [attr.data-label]="'marketGap.admin.reasons' | t"><ul>@for (e of r.errors; track $index) { <li>{{ e }}</li> }</ul></td>
                </tr>
              }
            </tbody>
          </table>
        }
      }
    </section>
  `,
  styles: `
    .actions { display: flex; flex-wrap: wrap; gap: 8px; }
    .actions .btn { min-height: 44px; }
    .rejected ul { margin: 0; padding-inline-start: 1.1rem; }
    .rejected .url { display: block; overflow-wrap: anywhere; }
  `,
})
export class AdminJobAdsComponent {
  private readonly api = inject(AdminApiService);
  /** The report page is parked (Features:MarketGap); the ads can still be imported for when it comes back. */
  protected readonly marketGapOn = inject(FeaturesService).flags.marketGap === true;
  private readonly i18n = inject(I18nService);
  private readonly toast = inject(ToastService);

  protected readonly rows = signal<unknown[] | null>(null);
  protected readonly fileError = signal('');
  protected readonly busy = signal(false);
  protected readonly result = signal<JobAdImportResult | null>(null);

  protected async read(event: Event): Promise<void> {
    this.rows.set(null);
    this.result.set(null);
    this.fileError.set('');
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    try {
      const parsed: unknown = JSON.parse(await file.text());
      if (!Array.isArray(parsed)) throw new Error('not an array');
      this.rows.set(parsed);
    } catch {
      this.fileError.set(this.i18n.t('marketGap.admin.invalidJson'));
    }
  }

  protected async send(): Promise<void> {
    const rows = this.rows();
    if (!rows?.length) return;
    this.busy.set(true);
    try {
      this.result.set(await this.api.importJobAds(rows));
    } catch (e) {
      this.toast.error(this.i18n.errorMessage(ApiError.from(e)));
    } finally {
      this.busy.set(false);
    }
  }
}
