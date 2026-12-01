import '../../../core/i18n/design-strings';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { I18nService } from '../../../core/i18n/i18n.service';
import { TranslatePipe } from '../../../core/i18n/pipes';
import { DesignTabsComponent } from './design-tabs.component';
import { FINDINGS, MEASURED_ON, METRICS } from './site-health.data';

/** Owner only: the measured state of the site (site-health.data.ts), updated with each round of work. */
@Component({
  selector: 'app-design-report-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, DesignTabsComponent],
  styles: `
    :host { display: block; }
    h1 { margin: 0 0 6px; font-size: 1.5rem; }
    .lead { margin: 0 0 4px; max-width: 72ch; line-height: 1.7; }
    h2 { font-size: 1.1rem; margin: 28px 0 12px; }
    .table-wrap { overflow-x: auto; border: 1px solid var(--border); border-radius: var(--radius-sm); background: var(--surface); }
    table { width: 100%; border-collapse: collapse; font-size: 0.92rem; }
    th, td { padding: 10px 14px; text-align: start; border-top: 1px solid var(--border); vertical-align: top; }
    thead th { border-top: 0; color: var(--muted); font-weight: 500; font-size: 0.82rem; }
    td.num { font-variant-numeric: tabular-nums; white-space: nowrap; }
    .findings { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; }
    .finding { padding: 16px; border: 1px solid var(--border); border-radius: var(--radius-sm); background: var(--surface); }
    .finding-head { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 8px; }
    .finding-head h3 { margin: 0; font-size: 1rem; flex: 1 1 260px; }
    .finding dl { margin: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 8px 20px; }
    .finding dt { font-size: 0.8rem; color: var(--muted); }
    .finding dd { margin: 0; font-size: 0.9rem; line-height: 1.7; color: var(--text-2); }
    .where { font-size: 0.8rem; }
    .chip[data-sev='high'] { background: var(--danger-soft); color: var(--danger); }
    .chip[data-sev='medium'] { background: var(--warning-soft); color: var(--warning); }
    .chip[data-status='fixed'], .chip[data-status='ok'] { background: var(--success-soft); color: var(--success); }
    .chip[data-status='approval'] { background: var(--info-soft); color: var(--info); }
    .rollback { margin-top: 28px; padding: 16px; border-radius: var(--radius-sm); background: var(--surface-2); line-height: 1.7; }
  `,
  template: `
    <app-design-tabs />
    <h1>{{ 'design.report.title' | t }}</h1>
    <p class="lead muted">{{ 'design.report.lead' | t }}</p>
    <p class="small muted">{{ 'design.report.measured' | t: { date: measuredOn } }}</p>

    <h2>{{ 'design.report.metrics' | t }}</h2>
    <div class="table-wrap">
      <table>
        <thead><tr><th>{{ 'design.report.metric' | t }}</th><th>{{ 'design.report.before' | t }}</th><th>{{ 'design.report.after' | t }}</th></tr></thead>
        <tbody>
          @for (m of metrics; track m.en) {
            <tr><td>{{ i18n.pick(m.en, m.ar) }}</td><td class="num"><bdi dir="ltr">{{ m.before }}</bdi></td><td class="num"><bdi dir="ltr">{{ m.after }}</bdi></td></tr>
          }
        </tbody>
      </table>
    </div>

    <h2>{{ 'design.report.findings' | t }}</h2>
    <ul class="findings" role="list">
      @for (f of findings; track f.id) {
        <li class="finding">
          <div class="finding-head">
            <h3>{{ i18n.pick(f.en.title, f.ar.title) }}</h3>
            <span class="chip chip-sm">{{ 'design.report.areas.' + f.area | t }}</span>
            <span class="chip chip-sm" [attr.data-sev]="f.severity">{{ 'design.report.severities.' + f.severity | t }}</span>
            <span class="chip chip-sm" [attr.data-status]="f.status">{{ 'design.report.statuses.' + f.status | t }}</span>
          </div>
          <dl>
            <div><dt>{{ 'design.report.impact' | t }}</dt><dd>{{ i18n.pick(f.en.impact, f.ar.impact) }}</dd></div>
            <div><dt>{{ 'design.report.fix' | t }}</dt><dd>{{ i18n.pick(f.en.fix, f.ar.fix) }}</dd></div>
          </dl>
          <p class="where muted"><bdi dir="ltr"><code>{{ f.where }}</code></bdi></p>
        </li>
      }
    </ul>

    <div class="rollback"><strong>{{ 'design.report.rollback' | t }}</strong> · {{ 'design.report.rollbackText' | t }}</div>
  `,
})
export default class DesignReportPage {
  protected readonly i18n = inject(I18nService);
  protected readonly metrics = METRICS;
  protected readonly findings = FINDINGS;
  protected readonly measuredOn = MEASURED_ON;
}
