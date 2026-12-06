import { TestBed } from '@angular/core/testing';
import { I18nService } from '../../core/i18n/i18n.service';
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

function render(getUserMedia: () => Promise<unknown>) {
  const track = { stop: vi.fn() };
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: vi.fn(getUserMedia) } });
  vi.stubGlobal('MediaRecorder', FakeRecorder);
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:rec'), revokeObjectURL: vi.fn() }));
  TestBed.configureTestingModule({});
  TestBed.inject(I18nService).lang.set('ar');
  const fixture = TestBed.createComponent(InterviewEnglishComponent);
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement, track };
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

  it('counts down, records, stops into a player, unlocks the model answer and remembers it after a reload', async () => {
    vi.useFakeTimers();
    const { fixture, el, track } = render(() => Promise.resolve({ getTracks: () => [track] }));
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

    const saved = JSON.parse(localStorage.getItem(ENGLISH_PROGRESS_KEY)!);
    expect(saved['about-yourself'].lastAttemptAt).toBeTruthy();
    expect(saved['about-yourself'].criteria.structure).toBe(true);

    // A new visit (a fresh store) reads the same state: practised, answer open to view, the box still ticked.
    TestBed.resetTestingModule();
    const again = render(() => Promise.resolve({ getTracks: () => [] }));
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
    const ex = ENGLISH_EXERCISES[3];
    buttonIn(card(el, ex.id), 'سجّل')!.click();
    await vi.advanceTimersByTimeAsync(3000 + ex.timeLimitSeconds * 1000);
    fixture.detectChanges();
    expect(card(el, ex.id).querySelector('audio')).not.toBeNull();
    expect(FakeRecorder.last?.state).toBe('inactive');
  });
});
