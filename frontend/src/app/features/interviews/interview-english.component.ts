import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/pipes';
import { IconComponent } from '../../shared/icon.component';
import { ENGLISH_CRITERIA, ENGLISH_EXERCISES, EnglishCriterionKey, EnglishExercise } from './interview-english.data';
import { InterviewEnglishStore } from './interview-english.store';

export const COUNTDOWN_SECONDS = 3;
export type MicProblem = 'denied' | 'missing' | 'unsupported' | 'failed';

interface Session { id: string; phase: 'countdown' | 'recording'; countdown: number; elapsed: number; }

/** mm:ss for the recording timer. */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function micProblem(error: unknown): MicProblem {
  const name = (error as { name?: string } | null)?.name ?? '';
  if (name === 'NotAllowedError' || name === 'SecurityError' || name === 'PermissionDeniedError') return 'denied';
  if (name === 'NotFoundError' || name === 'OverconstrainedError' || name === 'DevicesNotFoundError') return 'missing';
  return 'failed';
}

/**
 * The "إنجليزي المقابلة" mode of /interviews: nine spoken exercises. "سجّل" asks for the microphone, counts down, then
 * records with MediaRecorder until "إيقاف" or the time limit. The recording stays in this page's memory (never
 * uploaded); only the time of the last attempt and the self-rating are saved, with the account. The model answer opens
 * after the first recording.
 */
@Component({
  selector: 'app-interview-english',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, IconComponent],
  template: `
    <section class="english" [attr.lang]="i18n.lang()">
      <p class="callout callout-info intro"><app-icon name="info" [size]="16" />
        <span>{{ 'interviews.english.intro' | t }} <strong>{{ 'interviews.english.progress' | t: { n: store.practisedCount(), total: store.total } }}</strong></span></p>

      <ul class="ex-list" role="list">
        @for (ex of exercises; track ex.id) {
          @let done = store.progress()[ex.id];
          @let live = session()?.id === ex.id ? session() : null;
          <li class="card ex-card" [id]="'en-' + ex.id">
            <div class="ex-head">
              <h2>{{ ex.arabicTitle }}</h2>
              <span class="chips">
                <span class="chip chip-sm chip-ghost"><app-icon name="clock" [size]="12" /> {{ 'interviews.english.limit' | t: { n: ex.timeLimitSeconds } }}</span>
                @if (done) { <span class="chip chip-sm practised"><app-icon name="check" [size]="12" /> {{ 'interviews.english.practised' | t }}</span> }
              </span>
            </div>
            <p class="prompt" dir="ltr" lang="en">{{ ex.prompt }}</p>

            <div class="recorder" aria-live="polite">
              @if (live?.phase === 'countdown') {
                <p class="countdown">{{ 'interviews.english.startsIn' | t: { n: live!.countdown } }}</p>
                <button type="button" class="btn btn-secondary" (click)="cancel()"><app-icon name="x" [size]="15" /> {{ 'interviews.english.cancel' | t }}</button>
              } @else if (live?.phase === 'recording') {
                <p class="rec"><span class="rec-dot" aria-hidden="true"></span> {{ 'interviews.english.recording' | t }}
                  <span class="time" dir="ltr">{{ clock(live!.elapsed) }} / {{ clock(ex.timeLimitSeconds) }}</span></p>
                <button type="button" class="btn btn-primary" (click)="stop()"><app-icon name="stop" [size]="15" /> {{ 'interviews.english.stop' | t }}</button>
              } @else {
                @if (recordings()[ex.id]; as url) {
                  <audio class="player" controls [src]="url" [attr.aria-label]="'interviews.english.yourRecording' | t"></audio>
                  <button type="button" class="btn btn-secondary" [disabled]="!!session()" (click)="start(ex)"><app-icon name="refresh" [size]="15" /> {{ 'interviews.english.again' | t }}</button>
                } @else {
                  <button type="button" class="btn btn-primary" [disabled]="!!session()" (click)="start(ex)"><app-icon name="play" [size]="15" /> {{ 'interviews.english.record' | t }}</button>
                }
              }
            </div>
            @if (problems()[ex.id]; as p) {
              <div class="callout callout-warn mic-problem" role="alert">
                <strong>{{ 'interviews.english.mic.' + p + 'Title' | t }}</strong>
                <span>{{ 'interviews.english.mic.' + p | t }}</span>
              </div>
            }

            @if (done) {
              <details class="model">
                <summary><app-icon name="book" [size]="15" /> {{ 'interviews.english.modelAnswer' | t }} <app-icon class="chev" name="chevron-down" [size]="15" /></summary>
                <p class="answer" dir="ltr" lang="en">{{ ex.modelAnswer }}</p>
                <p class="note"><strong>{{ 'interviews.english.whyItWorks' | t }}:</strong> {{ ex.arabicNote }}</p>
                <fieldset class="fieldset criteria">
                  <legend>{{ 'interviews.english.rateYourself' | t }}</legend>
                  @for (c of ex.criteria; track c.key) {
                    <label class="checkbox crit">
                      <input type="checkbox" [checked]="!!done.criteria[c.key]" (change)="rate(ex, c.key, $any($event.target).checked)" />
                      <span><strong>{{ 'interviews.english.criteria.' + c.key | t }}</strong> · {{ c.arabic }}</span>
                    </label>
                  }
                </fieldset>
              </details>
            } @else {
              <p class="small muted locked"><app-icon name="lock" [size]="13" /> {{ 'interviews.english.recordFirst' | t }}</p>
            }
          </li>
        }
      </ul>
    </section>
  `,
  styles: `
    .english { display: grid; gap: 12px; min-width: 0; grid-template-columns: minmax(0, 1fr); }
    .intro { display: flex; gap: 8px; align-items: flex-start; margin: 0; }
    .ex-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; grid-template-columns: minmax(0, 1fr); }
    .ex-card { display: grid; gap: 10px; margin: 0; min-width: 0; }
    .ex-head { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: space-between; }
    .ex-head h2 { font-size: 1.08rem; margin: 0; }
    .practised { background: var(--success-soft); color: var(--success); }
    .prompt { margin: 0; font-size: 1.05rem; font-weight: 600; text-align: left; }
    .recorder { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
    .recorder .btn { min-height: 44px; min-width: 44px; }
    .player { flex: 1 1 260px; min-width: 0; width: 100%; height: 44px; }
    .countdown { margin: 0; font-size: 1.2rem; font-weight: 700; }
    .rec { margin: 0; display: inline-flex; align-items: center; gap: 8px; font-weight: 600; }
    .rec-dot { width: 12px; height: 12px; border-radius: 50%; background: var(--danger); animation: blink 1s steps(2, start) infinite; }
    .time { font-variant-numeric: tabular-nums; }
    .mic-problem { display: grid; gap: 4px; margin: 0; }
    .model { border-top: 1px solid var(--border); padding-top: 8px; }
    .model summary { display: flex; align-items: center; gap: 8px; min-height: 44px; cursor: pointer; font-weight: 600; list-style: none; }
    .model summary::-webkit-details-marker { display: none; }
    .model .chev { margin-inline-start: auto; transition: transform 0.15s; }
    .model[open] .chev { transform: rotate(180deg); }
    .answer { text-align: left; line-height: 1.7; margin: 6px 0 10px; }
    .note { margin: 0 0 10px; }
    .crit { min-height: 44px; align-items: center; }
    .locked { display: flex; align-items: center; gap: 6px; margin: 0; }
    @keyframes blink { to { visibility: hidden; } }
    @media (max-width: 480px) { .recorder > .btn { flex: 1 1 100%; } .player { flex-basis: 100%; } }
  `,
})
export class InterviewEnglishComponent {
  protected readonly i18n = inject(I18nService);
  protected readonly store = inject(InterviewEnglishStore);
  protected readonly exercises = ENGLISH_EXERCISES;
  protected readonly criteria = ENGLISH_CRITERIA;
  protected readonly clock = clock;

  protected readonly session = signal<Session | null>(null);
  /** Object URLs of this visit's recordings, by exercise; memory only. */
  protected readonly recordings = signal<Record<string, string>>({});
  protected readonly problems = signal<Record<string, MicProblem>>({});

  private stream: MediaStream | null = null;
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    void this.store.load(true);
    inject(DestroyRef).onDestroy(() => {
      this.release(true);
      for (const url of Object.values(this.recordings())) URL.revokeObjectURL(url);
    });
  }

  protected async start(ex: EnglishExercise): Promise<void> {
    if (this.session()) return;
    this.problems.update(p => { const { [ex.id]: _, ...rest } = p; return rest; });
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      this.problems.update(p => ({ ...p, [ex.id]: 'unsupported' }));
      return;
    }
    this.session.set({ id: ex.id, phase: 'countdown', countdown: COUNTDOWN_SECONDS, elapsed: 0 });
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (e) {
      this.session.set(null);
      this.problems.update(p => ({ ...p, [ex.id]: micProblem(e) }));
      return;
    }
    if (this.session()?.id !== ex.id) { this.release(true); return; }   // cancelled while the browser was asking
    this.timer = setInterval(() => this.tick(ex), 1000);
  }

  private tick(ex: EnglishExercise): void {
    const s = this.session();
    if (!s) return;
    if (s.phase === 'countdown') {
      if (s.countdown > 1) { this.session.set({ ...s, countdown: s.countdown - 1 }); return; }
      this.begin(ex);
      return;
    }
    const elapsed = s.elapsed + 1;
    this.session.set({ ...s, elapsed });
    if (elapsed >= ex.timeLimitSeconds) this.stop();
  }

  private begin(ex: EnglishExercise): void {
    if (!this.stream) return;
    this.chunks = [];
    const recorder = new MediaRecorder(this.stream);
    recorder.ondataavailable = (e) => { if (e.data.size > 0) this.chunks.push(e.data); };
    recorder.onstop = () => this.finish(ex.id, recorder.mimeType);
    this.recorder = recorder;
    recorder.start();
    this.session.set({ id: ex.id, phase: 'recording', countdown: 0, elapsed: 0 });
  }

  protected stop(): void {
    if (this.recorder && this.recorder.state !== 'inactive') this.recorder.stop();
    else this.release(true);
  }

  protected cancel(): void { this.release(true); }

  private finish(id: string, mimeType: string): void {
    const blob = new Blob(this.chunks, { type: mimeType || 'audio/webm' });
    this.chunks = [];
    this.release(false);
    const old = this.recordings()[id];
    if (old) URL.revokeObjectURL(old);
    this.recordings.update(r => ({ ...r, [id]: URL.createObjectURL(blob) }));
    void this.store.recordAttempt(id);
  }

  /** Stops the timer and the microphone; with discard, a running recording is dropped without saving. */
  private release(discard: boolean): void {
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    if (discard && this.recorder) { this.recorder.onstop = null; if (this.recorder.state !== 'inactive') this.recorder.stop(); }
    this.recorder = null;
    this.stream?.getTracks().forEach(t => t.stop());
    this.stream = null;
    this.session.set(null);
  }

  protected rate(ex: EnglishExercise, key: EnglishCriterionKey, met: boolean): void { void this.store.setCriterion(ex.id, key, met); }
}
