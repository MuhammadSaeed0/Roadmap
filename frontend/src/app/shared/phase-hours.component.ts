import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { PHASE_PARTS, PhaseHours } from '../core/phase-hours';
import { FormatNumberPipe, TranslatePipe } from '../core/i18n/pipes';

/**
 * A phase's hours split into reading, practice, project work and review: a thin bar and a one-line legend.
 * Only phrasing content (spans), so it can sit inside a phase header that is a button.
 */
@Component({
  selector: 'app-phase-hours',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, FormatNumberPipe],
  host: { class: 'phase-hours' },
  styles: `
    :host { display: flex; flex-direction: column; gap: 4px; min-width: 0; font-size: 0.8rem; color: var(--text-2); }
    .ph-bar { display: flex; height: 6px; border-radius: 999px; overflow: hidden; background: var(--surface-2); max-width: 320px; }
    .ph-bar span { display: block; height: 100%; }
    .ph-legend { display: flex; flex-wrap: wrap; gap: 2px 10px; }
    .ph-item { display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; }
    .ph-dot { width: 8px; height: 8px; border-radius: 50%; flex: none; }
    .ph-total { font-weight: 600; color: var(--text); }
    [data-part='reading'] { background: var(--accent); }
    [data-part='practice'] { background: var(--success); }
    [data-part='project'] { background: var(--warning); }
    [data-part='review'] { background: var(--info); }
  `,
  template: `
    @if (hours().total > 0) {
      <span class="ph-bar" aria-hidden="true">
        @for (p of parts(); track p.key) { <span [attr.data-part]="p.key" [style.width.%]="p.share"></span> }
      </span>
      <span class="ph-legend">
        <span class="ph-item ph-total">{{ (label() || 'phaseHours.total') | t: { n: (hours().total | fmtNum) } }}</span>
        @for (p of parts(); track p.key) {
          <span class="ph-item" [attr.data-part-item]="p.key"><span class="ph-dot" [attr.data-part]="p.key"></span>{{ 'phaseHours.' + p.key | t: { n: (p.hours | fmtNum) } }}</span>
        }
      </span>
    }
  `,
})
export class PhaseHoursComponent {
  readonly hours = input.required<PhaseHours>();
  /** The translation key of the total ("{n} hours" by default). */
  readonly label = input<string>('');
  protected readonly parts = computed(() => {
    const h = this.hours();
    return PHASE_PARTS.map(key => ({ key, hours: h[key], share: h.total > 0 ? (h[key] / h.total) * 100 : 0 }));
  });
}
