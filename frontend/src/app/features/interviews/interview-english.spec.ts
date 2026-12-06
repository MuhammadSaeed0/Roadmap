import { TestBed } from '@angular/core/testing';
import { ApiService } from '../../core/api.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { InterviewEnglishProgress } from '../../core/models';
import { ToastService } from '../../core/ui-services';
import { InterviewEnglishComponent, clock, micProblem } from './interview-english.component';
import { ENGLISH_CRITERIA, ENGLISH_EXERCISES } from './interview-english.data';
import { ENGLISH_PROGRESS_KEY, InterviewEnglishStore } from './interview-english.store';

const words = (text: string) => text.split(/\s+/).filter(Boolean).length;

class FakeRecorder {
  static last: FakeRecorder | null = null;
  state: 'inactive' | 'recording' = 'inactive';
  mimeType = 'audio/webm';
  ondataavailable: ((e: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  constructor(public stream: unknown) { FakeRecorder.last = this; }
  start() { this.state = 'recording'; }
  stop() {
    this.state = 'inactive';
    this.ondataavailable?.({ data: new Blob(['x'], { type: 'audio/webm' }) });
    this.onstop?.();
  }
}

/** A stand-in for /api/interview-english: one account's rows, kept between "visits". */
function fakeServer(rows: Record<string, InterviewEnglishProgress> = {}, fail = false) {
  const api = {
    englishProgress: vi.fn(() => Promise.resolve(Object.values(rows))),
    recordEnglishAttempt: vi.fn((id: string, body: { lastAttemptAt?: string; criteria?: Record<string, boolean> }) => {
      if (fail) return Promise.reject(new Error('offline'));
      const old = rows[id];
      const at = body.lastAttemptAt && (!old || body.lastAttemptAt > old.lastAttemptAt) ? body.lastAttemptAt : old?.lastAttemptAt ?? new Date().toISOString();
      rows[id] = { exerciseId: id, lastAttemptAt: body.lastAttemptAt ? at : new Date().toISOString(), criteria: { ...(old?.criteria ?? {}), ...(body.criteria ?? {}) } };
      return Promise.resolve(rows[id]);
    }),
    setEnglishCriteria: vi.fn((id: string, criteria: Record<string, boolean>) => {
      if (fail) return Promise.reject(new Error('offline'));
      rows[id] = { ...rows[id], criteria: { ...rows[id].criteria, ...criteria } };
      return Promise.resolve(rows[id]);
    }),
  };
  return { api, rows };
}

function render(getUserMedia: () => Promise<unknown>, server = fakeServer()) {
  const track = { stop: vi.fn() };
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: vi.fn(getUserMedia) } });
  vi.stubGlobal('MediaRecorder', FakeRecorder);
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:rec'), revokeObjectURL: vi.fn() }));
  const toast = { error: vi.fn(), success: vi.fn() };
  TestBed.configureTestingModule({ providers: [{ provide: ApiService, useValue: server.api }, { provide: ToastService, useValue: toast }] });
  TestBed.inject(I18nService).lang.set('ar');
  const fixture = TestBed.createComponent(InterviewEnglishComponent);
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement, track, server, toast };
}

const card = (el: HTMLElement, id: string) => el.querySelector<HTMLElement>('#en-' + id)!;
const buttonIn = (root: HTMLElement, label: string) => [...root.querySelectorAll<HTMLButtonElement>('button')].find(b => b.textContent?.includes(label));

describe('Interview English exercises', () => {
  beforeEach(() => localStorage.removeItem(ENGLISH_PROGRESS_KEY));
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); localStorage.removeItem(ENGLISH_PROGRESS_KEY); });

  it('has nine complete exercises within the agreed lengths', () => {
    expect(ENGLISH_EXERCISES).toHaveLength(9);
    expect(new Set(ENGLISH_EXERCISES.map(e => e.id)).size).toBe(9);
    for (const e of ENGLISH_EXERCISES) {
      expect(words(e.modelAnswer), e.id).toBeGreaterThanOrEqual(90);
      expect(words(e.modelAnswer), e.id).toBeLessThanOrEqual(120);
      expect(e.timeLimitSeconds).toBeGreaterThanOrEqual(60);
      expect(e.timeLimitSeconds).toBeLessThanOrEqual(90);
      expect(e.criteria.map(c => c.key)).toEqual(ENGLISH_CRITERIA);
      expect(e.prompt).toMatch(/^[\x20-\x7E’]+$/);
      expect(e.arabicNote).toMatch(/[؀-ۿ]/);
      const sentences = e.arabicNote.split(/[.!؟?]\s*/).filter(s => s.trim()).length;
      expect(sentences, e.id).toBeGreaterThanOrEqual(2);
      expect(sentences, e.id).toBeLessThanOrEqual(3);
    }
  });

  it('formats the timer and names microphone problems', () => {
    expect(clock(0)).toBe('0:00');
    expect(clock(75)).toBe('1:15');
    expect(micProblem({ name: 'NotAllowedError' })).toBe('denied');
    expect(micProblem({ name: 'NotFoundError' })).toBe('missing');
    expect(micProblem(new Error('x'))).toBe('failed');
  });

  it('explains in Arabic how to allow a blocked microphone', async () => {
    const { fixture, el } = render(() => Promise.reject(Object.assign(new Error('no'), { name: 'NotAllowedError' })));
    const first = card(el, 'about-yourself');
    expect(first.querySelector('.prompt')?.getAttribute('dir')).toBe('ltr');
    buttonIn(first, 'سجّل')!.click();
    await fixture.whenStable();
    fixture.detectChanges();
    const alert = first.querySelector('[role=alert]')!;
    expect(alert.textContent).toContain('الميكروفون مقفول');
    expect(alert.textContent).toContain('علامة القفل');
    expect(first.querySelector('.model')).toBeNull();
  });

  it('counts down, records, stops into a player, unlocks the model answer and keeps it with the account', async () => {
    vi.useFakeTimers();
    const server = fakeServer();
    const { fixture, el, track } = render(() => Promise.resolve({ getTracks: () => [track] }), server);
    await vi.advanceTimersByTimeAsync(0);
    fixture.detectChanges();
    const first = card(el, 'about-yourself');
    expect(first.textContent).toContain('سجّل إجابتك مرة');
    buttonIn(first, 'سجّل')!.click();
    await vi.advanceTimersByTimeAsync(0);
    fixture.detectChanges();
    expect(first.querySelector('.countdown')?.textContent).toContain('3');
    await vi.advanceTimersByTimeAsync(3000);
    fixture.detectChanges();
    expect(first.querySelector('.rec')?.textContent).toContain('0:00');
    await vi.advanceTimersByTimeAsync(5000);
    fixture.detectChanges();
    expect(first.querySelector('.time')?.textContent).toContain('0:05');
    buttonIn(first, 'إيقاف')!.click();
    fixture.detectChanges();

    expect(track.stop).toHaveBeenCalled();
    expect(first.querySelector('audio')?.getAttribute('src')).toBe('blob:rec');
    expect(buttonIn(first, 'أعد التسجيل')).toBeTruthy();
    expect(first.textContent).toContain('اتمرّنت');
    const model = first.querySelector<HTMLDetailsElement>('details.model')!;
    expect(model.querySelector('.answer')?.getAttribute('dir')).toBe('ltr');
    model.querySelector<HTMLInputElement>('input[type=checkbox]')!.click();

    await vi.advanceTimersByTimeAsync(0);
    expect(server.api.recordEnglishAttempt).toHaveBeenCalledWith('about-yourself', {});
    expect(server.api.setEnglishCriteria).toHaveBeenCalledWith('about-yourself', { structure: true });
    expect(server.rows['about-yourself'].criteria['structure']).toBe(true);
    expect(localStorage.getItem(ENGLISH_PROGRESS_KEY)).toBeNull();

    // Another visit or device (a fresh store, same account) reads the same state from the server.
    TestBed.resetTestingModule();
    const again = render(() => Promise.resolve({ getTracks: () => [] }), server);
    await vi.advanceTimersByTimeAsync(0);
    again.fixture.detectChanges();
    const store = TestBed.inject(InterviewEnglishStore);
    expect(store.practisedCount()).toBe(1);
    const reloaded = card(again.el, 'about-yourself');
    expect(reloaded.textContent).toContain('اتمرّنت');
    expect(reloaded.querySelector('audio')).toBeNull();
    expect(reloaded.querySelector<HTMLInputElement>('details.model input[type=checkbox]')!.checked).toBe(true);
    expect(again.el.querySelector('.intro')?.textContent).toContain('1 من 9');
  });

  it('stops on its own at the time limit', async () => {
    vi.useFakeTimers();
    const { fixture, el } = render(() => Promise.resolve({ getTracks: () => [] }));
    await vi.advanceTimersByTimeAsync(0);
    const ex = ENGLISH_EXERCISES[3];
    buttonIn(card(el, ex.id), 'سجّل')!.click();
    await vi.advanceTimersByTimeAsync(3000 + ex.timeLimitSeconds * 1000);
    fixture.detectChanges();
    expect(card(el, ex.id).querySelector('audio')).not.toBeNull();
    expect(FakeRecorder.last?.state).toBe('inactive');
  });

  it('moves progress this browser kept before into the account once, keeping the account\'s own rating', async () => {
    localStorage.setItem(ENGLISH_PROGRESS_KEY, JSON.stringify({
      'two-years': { lastAttemptAt: '2026-11-20T10:00:00.000Z', criteria: { clarity: true, length: true } },
      'about-yourself': { lastAttemptAt: '2026-11-21T10:00:00.000Z', criteria: {} },
    }));
    const server = fakeServer({ 'two-years': { exerciseId: 'two-years', lastAttemptAt: '2026-11-25T10:00:00.000Z', criteria: { length: false } } });
    const { fixture, el } = render(() => Promise.resolve({ getTracks: () => [] }), server);
    await fixture.whenStable();
    await new Promise(r => setTimeout(r, 0));
    fixture.detectChanges();
    expect(server.api.recordEnglishAttempt).toHaveBeenCalledWith('two-years', { lastAttemptAt: '2026-11-20T10:00:00.000Z', criteria: { clarity: true, length: false } });
    expect(server.rows['two-years'].lastAttemptAt).toBe('2026-11-25T10:00:00.000Z');
    expect(Object.keys(server.rows).sort()).toEqual(['about-yourself', 'two-years']);
    expect(localStorage.getItem(ENGLISH_PROGRESS_KEY)).toBeNull();
    expect(el.querySelector('.intro strong')?.textContent).toContain('2 من 9');
  });

  it('keeps the local copy and says so when the account cannot be reached', async () => {
    localStorage.setItem(ENGLISH_PROGRESS_KEY, JSON.stringify({ 'when-stuck': { lastAttemptAt: '2026-11-20T10:00:00.000Z', criteria: {} } }));
    const { fixture, toast } = render(() => Promise.resolve({ getTracks: () => [] }), fakeServer({}, true));
    await fixture.whenStable();
    await new Promise(r => setTimeout(r, 0));
    expect(localStorage.getItem(ENGLISH_PROGRESS_KEY)).not.toBeNull();
    await TestBed.inject(InterviewEnglishStore).setCriterion('when-stuck', 'clarity', true);
    expect(toast.error).not.toHaveBeenCalled();   // nothing to rate: the attempt never reached the account
    await TestBed.inject(InterviewEnglishStore).recordAttempt('when-stuck');
    expect(toast.error).toHaveBeenCalledTimes(1);
  });

  it('uses the same nine exercise ids as the API (Services/InterviewEnglishService.cs)', () => {
    expect(ENGLISH_EXERCISES.map(e => e.id)).toEqual([
      'about-yourself', 'project-one-minute', 'bug-you-fixed', 'why-this-role', 'teammate-disagreement',
      'non-technical-concept', 'when-stuck', 'two-years', 'questions-for-us',
    ]);
  });
});
