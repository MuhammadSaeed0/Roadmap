import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { LocalizePipe, TranslatePipe } from '../../core/i18n/pipes';
import { ReviewChecklistItem, ReviewRequest } from '../../core/models';
import { IconComponent } from '../../shared/icon.component';
import { ReviewScaleComponent } from './review-scale.component';

/** A finished code review: each portfolio checklist item marked pass or needs work, the three fixes, the note and the scores. */
@Component({
  selector: 'app-review-result',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, LocalizePipe, IconComponent, ReviewScaleComponent],
  styles: `
    :host { display: flex; flex-direction: column; gap: 10px; }
    h3 { font-size: 0.92rem; margin: 0; }
    .verdicts, .fixes { margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
    .verdicts { list-style: none; }
    .fixes { padding-inline-start: 1.25rem; }
    .verdicts li { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; align-items: center; font-size: 0.86rem; }
    .chip { white-space: nowrap; }
    .chip-ok { background: var(--success-soft); color: var(--success); border-color: transparent; }
  `,
  template: `
    @if (review().criteria; as verdicts) {
      <h3>{{ 'reviews.checklistTitle' | t }}</h3>
      <ul class="verdicts" role="list">
        @for (item of checklist(); track item.key) {
          @if (verdicts[item.key]; as v) {
            <li>
              <span>{{ item | loc: 'title' }}</span>
              <span class="chip chip-sm" [class.chip-ok]="v === 'pass'" [class.chip-warn]="v === 'needsWork'">
                <app-icon [name]="v === 'pass' ? 'check' : 'alert'" [size]="12" /> {{ 'reviews.verdict.' + v | t }}</span>
            </li>
          }
        }
      </ul>
    }
    @if (review().threeFixes?.length) {
      <h3>{{ 'reviews.fixesTitle' | t }}</h3>
      <ol class="fixes">@for (f of review().threeFixes; track $index) { <li dir="auto">{{ f }}</li> }</ol>
    }
    @if (review().notes) { <p class="small" dir="auto">{{ review().notes }}</p> }
    @if (review().scores && criteria().length) {
      <h3>{{ 'reviews.scoresTitle' | t }}</h3>
      <app-review-scale [criteria]="criteria()" [scores]="review().scores!" [readonly]="true" [idPrefix]="'res' + review().id + '-'" />
    }
  `,
})
export class ReviewResultComponent {
  readonly review = input.required<ReviewRequest>();
  readonly checklist = input<ReviewChecklistItem[]>([]);
  readonly criteria = input<string[]>([]);
}
