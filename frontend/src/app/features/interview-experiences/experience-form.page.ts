import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { ApiError } from '../../core/api-error';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/pipes';
import {
  COMPANY_SIZES, CompanySize, INTERVIEW_OUTCOMES, InterviewOutcome, InterviewStageKind, JobCountry, JobRoleType, STAGE_KINDS,
} from '../../core/models';
import { ToastService } from '../../core/ui-services';
import { IconComponent } from '../../shared/icon.component';
import { personalDataIn } from './personal-data';

export const MIN_QUESTIONS = 3;
const MAX_QUESTIONS = 30;
const MAX_STAGES = 10;

interface StageDraft { name: string; kind: InterviewStageKind; duration: string; notes: string; }

/**
 * /interview-experiences/new: tell an interview anonymously. No name, company or contact field exists, and every
 * text box is checked for links, email addresses and phone numbers before sending (the API checks again). One card per
 * stage and one line per question, each with add and remove. The experience waits for an administrator's approval.
 */
@Component({
  selector: 'app-experience-form-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslatePipe, IconComponent],
  template: `
    <article class="xp-form" [attr.lang]="i18n.lang()">
      <p class="small"><a routerLink="/interview-experiences"><app-icon name="arrow-left" [size]="14" class="flip" /> {{ 'experiences.backToList' | t }}</a></p>
      <h1>{{ 'experiences.newTitle' | t }}</h1>
      <p class="muted">{{ 'experiences.newLead' | t }}</p>
      <p class="callout callout-warn privacy" role="note"><app-icon name="shield" [size]="16" /> <strong>{{ 'experiences.privacyNote' | t }}</strong></p>

      @if (sent()) {
        <section class="card stack done" aria-live="polite">
          <h2><app-icon name="check-circle" [size]="18" /> {{ 'experiences.sentTitle' | t }}</h2>
          <p>{{ 'experiences.sentBody' | t }}</p>
          <div class="row-gap">
            <a class="btn btn-primary" routerLink="/interview-experiences">{{ 'experiences.backToList' | t }}</a>
            <button type="button" class="btn btn-secondary" (click)="reset()">{{ 'experiences.another' | t }}</button>
          </div>
        </section>
      } @else {
      <form class="stack" (submit)="$event.preventDefault(); submit()" novalidate>
        <section class="card stack">
          <h2>{{ 'experiences.jobSection' | t }}</h2>
          <div class="field">
            <label for="xp-title">{{ 'experiences.roleTitle' | t }}</label>
            <input dir="auto" id="xp-title" class="input" maxlength="100" [value]="roleTitle()" (input)="roleTitle.set($any($event.target).value)"
              [attr.aria-invalid]="!!problem('roleTitle')" [placeholder]="'experiences.roleTitlePlaceholder' | t" />
            @if (problem('roleTitle'); as p) { <span class="field-error">{{ p | t }}</span> }
          </div>
          <div class="field-row">
            <div class="field">
              <label for="xp-role">{{ 'marketGap.role' | t }}</label>
              <select id="xp-role" class="input" (change)="roleType.set($any($event.target).value)">
                @for (r of roles; track r) { <option [value]="r" [selected]="roleType() === r">{{ 'marketGap.roles.' + r | t }}</option> }
              </select>
            </div>
            <div class="field">
              <label for="xp-country">{{ 'marketGap.country' | t }}</label>
              <select id="xp-country" class="input" (change)="country.set($any($event.target).value)">
                @for (c of countries; track c) { <option [value]="c" [selected]="country() === c">{{ 'marketGap.countries.' + c | t }}</option> }
              </select>
            </div>
            <div class="field">
              <label for="xp-size">{{ 'experiences.companySize' | t }}</label>
              <select id="xp-size" class="input" (change)="companySize.set($any($event.target).value)">
                @for (s of sizes; track s) { <option [value]="s" [selected]="companySize() === s">{{ 'experiences.sizes.' + s | t }}</option> }
              </select>
            </div>
            <div class="field">
              <label for="xp-date">{{ 'experiences.interviewedAt' | t }}</label>
              <input id="xp-date" type="month" class="input" [max]="thisMonth" [value]="month()" (input)="month.set($any($event.target).value)"
                [attr.aria-invalid]="!!problem('interviewedAt')" />
              @if (problem('interviewedAt'); as p) { <span class="field-error">{{ p | t }}</span> }
            </div>
          </div>
        </section>

        <section class="card stack">
          <h2>{{ 'experiences.stagesSection' | t }}</h2>
          <ol class="stage-list" role="list">
            @for (s of stages(); track $index; let i = $index) {
              <li class="stage-card">
                <div class="row-between">
                  <strong>{{ 'experiences.stageN' | t: { n: i + 1 } }}</strong>
                  @if (stages().length > 1) {
                    <button type="button" class="btn btn-ghost btn-xs" (click)="removeStage(i)" [attr.aria-label]="'experiences.removeStage' | t: { n: i + 1 }">
                      <app-icon name="trash" [size]="14" /> {{ 'experiences.remove' | t }}</button>
                  }
                </div>
                <div class="field-row">
                  <div class="field">
                    <label [for]="'xp-sn-' + i">{{ 'experiences.stageName' | t }}</label>
                    <input dir="auto" [id]="'xp-sn-' + i" class="input" maxlength="100" [value]="s.name" (input)="setStage(i, 'name', $any($event.target).value)"
                      [attr.aria-invalid]="!!problem('stage-name-' + i)" [placeholder]="'experiences.stageNamePlaceholder' | t" />
                    @if (problem('stage-name-' + i); as p) { <span class="field-error">{{ p | t }}</span> }
                  </div>
                  <div class="field">
                    <label [for]="'xp-sk-' + i">{{ 'experiences.stageKind' | t }}</label>
                    <select [id]="'xp-sk-' + i" class="input" (change)="setStage(i, 'kind', $any($event.target).value)">
                      @for (k of kinds; track k) { <option [value]="k" [selected]="s.kind === k">{{ 'experiences.kinds.' + k | t }}</option> }
                    </select>
                  </div>
                  <div class="field narrow">
                    <label [for]="'xp-sd-' + i">{{ 'experiences.duration' | t }}</label>
                    <input [id]="'xp-sd-' + i" type="number" inputmode="numeric" min="0" max="1440" class="input" [value]="s.duration"
                      (input)="setStage(i, 'duration', $any($event.target).value)" />
                  </div>
                </div>
                <div class="field">
                  <label [for]="'xp-no-' + i">{{ 'experiences.notes' | t }} <span class="muted">{{ 'auth.optional' | t }}</span></label>
                  <textarea dir="auto" [id]="'xp-no-' + i" class="input" rows="2" maxlength="500" [value]="s.notes" (input)="setStage(i, 'notes', $any($event.target).value)"
                    [attr.aria-invalid]="!!problem('stage-notes-' + i)"></textarea>
                  @if (problem('stage-notes-' + i); as p) { <span class="field-error">{{ p | t }}</span> }
                </div>
              </li>
            }
          </ol>
          @if (stages().length < maxStages) {
            <button type="button" class="btn btn-secondary btn-sm add" (click)="addStage()"><app-icon name="plus" [size]="14" /> {{ 'experiences.addStage' | t }}</button>
          }
        </section>

        <section class="card stack">
          <h2>{{ 'experiences.questionsSection' | t }}</h2>
          <p class="small muted">{{ 'experiences.questionsHint' | t: { n: minQuestions } }}</p>
          <ol class="question-list">
            @for (q of questions(); track $index; let i = $index) {
              <li class="field">
                <div class="q-line">
                  <label class="sr-only" [for]="'xp-q-' + i">{{ 'experiences.questionN' | t: { n: i + 1 } }}</label>
                  <input dir="auto" [id]="'xp-q-' + i" class="input" maxlength="500" [value]="q" (input)="setQuestion(i, $any($event.target).value)"
                    [attr.aria-invalid]="!!problem('question-' + i)" [placeholder]="'experiences.questionPlaceholder' | t" />
                  @if (questions().length > 1) {
                    <button type="button" class="btn btn-ghost btn-icon" (click)="removeQuestion(i)" [attr.aria-label]="'experiences.removeQuestion' | t: { n: i + 1 }">
                      <app-icon name="x" [size]="16" /></button>
                  }
                </div>
                @if (problem('question-' + i); as p) { <span class="field-error">{{ p | t }}</span> }
              </li>
            }
          </ol>
          @if (problem('questions'); as p) { <p class="field-error" role="alert">{{ p | t: { n: minQuestions } }}</p> }
          @if (questions().length < maxQuestions) {
            <button type="button" class="btn btn-secondary btn-sm add" (click)="addQuestion()"><app-icon name="plus" [size]="14" /> {{ 'experiences.addQuestion' | t }}</button>
          }
        </section>

        <section class="card stack">
          <h2>{{ 'experiences.takeHomeSection' | t }} <span class="muted small">{{ 'auth.optional' | t }}</span></h2>
          <div class="field">
            <label for="xp-th">{{ 'experiences.takeHomeDescription' | t }}</label>
            <textarea dir="auto" id="xp-th" class="input" rows="3" maxlength="1000" [value]="takeHome()" (input)="takeHome.set($any($event.target).value)"
              [attr.aria-invalid]="!!problem('takeHome')"></textarea>
            @if (problem('takeHome'); as p) { <span class="field-error">{{ p | t }}</span> }
          </div>
          <div class="field narrow">
            <label for="xp-th-h">{{ 'experiences.takeHomeHours' | t }}</label>
            <input id="xp-th-h" type="number" inputmode="numeric" min="0" max="200" class="input" [value]="takeHomeHours()" (input)="takeHomeHours.set($any($event.target).value)" />
          </div>
        </section>

        <section class="card stack">
          <fieldset class="fieldset">
            <legend>{{ 'experiences.outcome' | t }}</legend>
            <div class="outcomes" role="radiogroup">
              @for (o of outcomes; track o) {
                <label class="check-label outcome"><input type="radio" name="xp-outcome" [value]="o" [checked]="outcome() === o" (change)="outcome.set(o)" />
                  {{ 'experiences.outcomes.' + o | t }}</label>
              }
            </div>
          </fieldset>
          <label class="checkbox consent">
            <input type="checkbox" [checked]="consent()" (change)="consent.set($any($event.target).checked)" [attr.aria-invalid]="!!problem('consent')" />
            <span>{{ 'experiences.consent' | t }} <strong class="privacy-inline">{{ 'experiences.privacyNote' | t }}</strong></span>
          </label>
          @if (problem('consent'); as p) { <span class="field-error">{{ p | t }}</span> }
        </section>

        @if (serverError(); as e) { <p class="callout callout-danger" role="alert">{{ errorText(e) }}</p> }
        <div class="row-gap">
          <button type="submit" class="btn btn-primary" [disabled]="busy()">
            <app-icon name="message-square" [size]="15" /> {{ (busy() ? 'experiences.sending' : 'experiences.send') | t }}</button>
          <span class="small muted">{{ 'experiences.moderationNote' | t }}</span>
        </div>
      </form>
      }
    </article>
  `,
  styles: `
    .xp-form { width: 100%; max-width: 48rem; margin: 0 auto; padding: 1.5rem 1rem 2.5rem; display: grid; gap: 14px; min-width: 0; grid-template-columns: minmax(0, 1fr); }
    .xp-form h1 { font-size: 1.6rem; margin: 0; }
    .xp-form h2 { font-size: 1.1rem; margin: 0; display: flex; align-items: center; gap: 8px; }
    .xp-form p { margin: 0; }
    .privacy { display: flex; gap: 8px; align-items: flex-start; }
    .stage-list, .question-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
    .stage-card { border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 12px; display: grid; gap: 10px; min-width: 0; }
    .q-line { display: flex; gap: 6px; align-items: center; }
    .q-line .input { flex: 1; min-width: 0; }
    .btn-icon { width: 40px; height: 40px; padding: 0; justify-content: center; flex: none; }
    .field.narrow { flex: 0 1 140px; }
    .add { align-self: flex-start; min-height: 40px; }
    .outcomes { display: flex; flex-wrap: wrap; gap: 8px 18px; }
    .outcome { min-height: 40px; }
    .consent { min-height: 40px; }
    .privacy-inline { display: block; margin-top: 4px; }
    .done h2 { color: var(--success); }
    button[type='submit'] { min-height: 44px; }
    :host-context([dir='rtl']) .flip { transform: scaleX(-1); }
  `,
})
export default class ExperienceFormPage {
  protected readonly i18n = inject(I18nService);
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  protected readonly router = inject(Router);

  protected readonly roles: JobRoleType[] = ['Backend', 'Fullstack', 'Support', 'Other'];
  protected readonly countries: JobCountry[] = ['EG', 'SA', 'AE', 'KW', 'QA', 'Other'];
  protected readonly sizes = COMPANY_SIZES;
  protected readonly kinds = STAGE_KINDS;
  protected readonly outcomes = INTERVIEW_OUTCOMES;
  protected readonly minQuestions = MIN_QUESTIONS;
  protected readonly maxQuestions = MAX_QUESTIONS;
  protected readonly maxStages = MAX_STAGES;
  protected readonly thisMonth = new Date().toISOString().slice(0, 7);

  protected readonly roleTitle = signal('');
  protected readonly roleType = signal<JobRoleType>('Backend');
  protected readonly country = signal<JobCountry>('EG');
  protected readonly companySize = signal<CompanySize>('Unknown');
  protected readonly month = signal(this.thisMonth);
  protected readonly stages = signal<StageDraft[]>([this.blankStage('Screening'), this.blankStage('Technical')]);
  protected readonly questions = signal<string[]>(['', '', '']);
  protected readonly takeHome = signal('');
  protected readonly takeHomeHours = signal('');
  protected readonly outcome = signal<InterviewOutcome>('Pending');
  protected readonly consent = signal(false);

  /** Problems are shown once the learner has tried to send. */
  protected readonly tried = signal(false);
  protected readonly busy = signal(false);
  protected readonly sent = signal(false);
  protected readonly serverError = signal<ApiError | null>(null);

  /** Every problem in the form, by field: the i18n key of its message. */
  protected readonly problems = computed(() => {
    const p: Record<string, string> = {};
    const check = (key: string, text: string, required: boolean) => {
      const kind = personalDataIn(text);
      if (kind) p[key] = `experiences.personal.${kind}`;
      else if (required && !text.trim()) p[key] = 'experiences.required';
    };
    check('roleTitle', this.roleTitle(), true);
    if (!this.month() || this.month() > this.thisMonth) p['interviewedAt'] = 'experiences.required';
    this.stages().forEach((s, i) => { check(`stage-name-${i}`, s.name, true); check(`stage-notes-${i}`, s.notes, false); });
    this.questions().forEach((q, i) => check(`question-${i}`, q, false));
    if (this.questions().filter(q => q.trim()).length < MIN_QUESTIONS) p['questions'] = 'experiences.tooFewQuestions';
    check('takeHome', this.takeHome(), false);
    if (!this.consent()) p['consent'] = 'experiences.consentRequired';
    return p;
  });

  /** A personal-data problem shows while typing; the others only after the first attempt to send. */
  protected problem(key: string): string | null {
    const p = this.problems()[key];
    if (!p) return null;
    return p.startsWith('experiences.personal.') || this.tried() ? p : null;
  }

  protected setStage(i: number, key: keyof StageDraft, value: string): void {
    this.stages.update(list => list.map((s, j) => (j === i ? { ...s, [key]: value } : s)));
  }
  protected addStage(): void { this.stages.update(list => [...list, this.blankStage('Technical')]); }
  protected removeStage(i: number): void { this.stages.update(list => list.filter((_, j) => j !== i)); }
  protected setQuestion(i: number, value: string): void { this.questions.update(list => list.map((q, j) => (j === i ? value : q))); }
  protected addQuestion(): void { this.questions.update(list => [...list, '']); }
  protected removeQuestion(i: number): void { this.questions.update(list => list.filter((_, j) => j !== i)); }

  protected errorText(e: ApiError): string {
    const key = `experiences.errors.${e.code}`;
    const text = this.i18n.t(key);
    return text === key ? this.i18n.errorMessage(e) : text;
  }

  protected async submit(): Promise<void> {
    this.tried.set(true);
    this.serverError.set(null);
    if (Object.keys(this.problems()).length > 0) {
      queueMicrotask(() => (document.querySelector('.xp-form [aria-invalid="true"], .xp-form .field-error') as HTMLElement | null)?.focus?.());
      return;
    }
    this.busy.set(true);
    try {
      const hours = Number(this.takeHomeHours());
      await this.api.submitExperience({
        country: this.country(), companySize: this.companySize(), roleType: this.roleType(), roleTitle: this.roleTitle().trim(),
        stages: this.stages().map(s => ({
          name: s.name.trim(), kind: s.kind, notes: s.notes.trim() || null,
          durationMinutes: s.duration === '' ? null : Math.max(0, Math.round(Number(s.duration)) || 0),
        })),
        questions: this.questions().map(q => q.trim()).filter(q => q),
        takeHome: this.takeHome().trim() ? { description: this.takeHome().trim(), hours: this.takeHomeHours() === '' || isNaN(hours) ? null : Math.round(hours) } : null,
        outcome: this.outcome(), interviewedAt: `${this.month()}-01`, publishConsent: this.consent(),
      });
      this.sent.set(true);
      this.toast.success(this.i18n.t('experiences.sentTitle'));
    } catch (e) {
      this.serverError.set(ApiError.from(e));
    } finally {
      this.busy.set(false);
    }
  }

  protected reset(): void {
    this.roleTitle.set('');
    this.stages.set([this.blankStage('Screening'), this.blankStage('Technical')]);
    this.questions.set(['', '', '']);
    this.takeHome.set('');
    this.takeHomeHours.set('');
    this.outcome.set('Pending');
    this.consent.set(false);
    this.tried.set(false);
    this.sent.set(false);
  }

  private blankStage(kind: InterviewStageKind): StageDraft { return { name: '', kind, duration: '', notes: '' }; }
}
