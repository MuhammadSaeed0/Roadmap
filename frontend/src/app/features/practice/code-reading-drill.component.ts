import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal, untracked, viewChild } from '@angular/core';
import { FormArray, FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LocalizePipe, TranslatePipe } from '../../core/i18n/pipes';
import { CodeReading } from '../../core/models';
import { CodeReaderComponent } from '../../shared/code-reader.component';
import { IconComponent } from '../../shared/icon.component';

/**
 * A code-reading drill: the file in a read-only viewer with line numbers, then five questions. The explained answers
 * (with the lines they point at) come from the API only after the learner has saved an answer to every question.
 */
@Component({
  selector: 'app-code-reading-drill',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, LocalizePipe, IconComponent, CodeReaderComponent],
  template: `
    @let r = reading();
    @if (r.source; as s) {
      <p class="reading-source">
        <app-icon name="route" [size]="15" />
        <span>{{ 'codeReading.fromPhase' | t }} <strong>{{ s | loc: 'phaseTitle' }}</strong> · {{ s | loc: 'topicTitle' }}</span>
        <span class="reading-source-links">
          <a class="btn btn-ghost btn-xs" routerLink="/roadmap" [queryParams]="{ view: 'list', phaseId: s.phaseId }">{{ 'codeReading.openPhase' | t }}</a>
          <a class="btn btn-ghost btn-xs" [routerLink]="['/topics', s.topicId]">{{ 'codeReading.openTopic' | t }}</a>
        </span>
      </p>
    }
    <p class="small muted">{{ 'codeReading.intro' | t }}</p>
    <app-code-reader #reader [code]="code()" [language]="language()" [fileName]="r.fileName"
                     [lineLabel]="'codeReading.lines' | t: { n: r.lineCount }" [highlighted]="marked()" />

    <h2 class="section-title reading-questions-title"><app-icon name="help" /> {{ 'codeReading.questions' | t }}</h2>
    <ol class="reading-questions">
      @for (q of r.questions; track q.kind; let i = $index) {
        <li class="reading-question">
          <span class="reading-kind">{{ 'codeReading.kinds.' + q.kind | t }}</span>
          <p class="reading-ask"><label [for]="'reading-' + i">{{ q | loc: 'question' }}</label></p>
          <textarea class="input" rows="3" [id]="'reading-' + i" [formControl]="answers.at(i)"
                    [placeholder]="'codeReading.answerPlaceholder' | t"
                    [attr.aria-invalid]="tried() && !answers.at(i).value.trim()"></textarea>
          @if (r.answersUnlocked && q.answerEn) {
            <div class="reading-answer">
              <p class="reading-answer-title"><app-icon name="check-circle" [size]="14" /> {{ 'codeReading.explained' | t }}</p>
              <p>{{ q | loc: 'answer' }}</p>
              @if (q.lines?.length) {
                <p class="reading-line-chips">
                  @for (n of q.lines; track n) {
                    <button type="button" class="chip chip-sm" [class.chip-active]="marked().includes(n)" (click)="show(q.lines!, n)"
                            [attr.aria-label]="'codeReading.showLine' | t: { n: n }">{{ n }}</button>
                  }
                </p>
              }
            </div>
          }
        </li>
      }
    </ol>
    @if (!r.answersUnlocked) {
      <p class="small muted"><app-icon name="lock" [size]="13" /> {{ 'codeReading.locked' | t }}</p>
    }
    @if (tried() && !complete()) { <p class="field-error">{{ 'codeReading.missing' | t }}</p> }
    <div class="row-gap">
      <button type="button" class="btn btn-primary" [disabled]="busy()" (click)="submit()">
        <app-icon name="check" [size]="15" /> {{ 'codeReading.save' | t }}
      </button>
    </div>
  `,
})
export class CodeReadingDrillComponent {
  private readonly reader = viewChild.required<CodeReaderComponent>('reader');

  readonly reading = input.required<CodeReading>();
  readonly code = input.required<string>();
  readonly language = input<string | null>(null);
  readonly busy = input(false);
  /** The five answers, in question order. */
  readonly save = output<string[]>();

  protected readonly answers = new FormArray(Array.from({ length: 5 }, () => new FormControl('', { nonNullable: true })));
  private readonly values = signal<string[]>(['', '', '', '', '']);
  protected readonly tried = signal(false);
  protected readonly complete = computed(() => this.values().every(v => v.trim().length > 0));
  protected readonly marked = signal<number[]>([]);

  constructor() {
    this.answers.valueChanges.subscribe(v => this.values.set(v.map(x => x ?? '')));
    // Fill the boxes with the saved attempt when the drill loads (or after saving).
    effect(() => {
      const mine = this.reading().myAnswers;
      untracked(() => {
        if (mine?.length === 5) this.answers.setValue(mine, { emitEvent: true });
      });
    });
  }

  protected submit(): void {
    this.tried.set(true);
    if (!this.complete()) return;
    this.save.emit(this.answers.getRawValue().map(a => a.trim()));
  }

  /** Marks the lines an answer points at and scrolls the file to the one clicked. */
  protected show(lines: number[], line: number): void {
    this.marked.set(lines);
    this.reader().scrollToLine(line);
  }
}
