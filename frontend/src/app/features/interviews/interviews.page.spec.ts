import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { InterviewCategory, InterviewPage, InterviewQuestion } from '../../core/models';
import InterviewsPage from './interviews.page';
import { pickMockQuestions, poolForLevel, splitAnswer, suggestedRating, weakTopics } from './mock-interview.component';

const question = (id: number, category: InterviewCategory, topicId: number, topic: string): InterviewQuestion => ({
  id, key: 'q' + id, category, topicId, topicTitleEn: topic, topicTitleAr: topic, difficulty: 'Beginner',
  questionEn: 'Question ' + id, questionAr: 'سؤال ' + id, answerEn: 'Answer ' + id, answerAr: 'إجابة ' + id,
  exampleCode: null, followUpEn: null, followUpAr: null, rating: null, timesPracticed: 0, lastPracticedAt: null,
});

const all = [
  question(1, 'CSharp', 10, 'Generics'), question(2, 'CSharp', 11, 'LINQ'), question(3, 'CSharp', 11, 'LINQ'),
  question(4, 'Angular', 20, 'Signals'), question(5, 'Angular', 20, 'Signals'), question(6, 'SqlServer', 30, 'Indexes'),
];
type PageQuery = { category?: string | null; topicId?: number | null; q?: string | null; market?: boolean | null; page: number; pageSize: number };

/** A stand-in for the server: filters, searches and pages like GET /api/interviews/page. */
function fakeApi(questions: InterviewQuestion[], rateQuestion = vi.fn(), askedIn: { questionId: number; count: number }[] = []) {
  const pages: PageQuery[] = [];
  const api = {
    interviewCounts: vi.fn(() => Promise.resolve([{ category: 'CSharp', total: 3, confident: 1, partial: 0, needReview: 0 }])),
    interviewPage: vi.fn((query: PageQuery): Promise<InterviewPage> => {
      pages.push(query);
      const inCategory = questions.filter(q => (!query.category || q.category === query.category)
        && (!query.market || askedIn.some(a => a.questionId === q.id)));
      const matches = inCategory.filter(q => (!query.topicId || q.topicId === query.topicId) &&
        (!query.q || q.questionEn.toLowerCase().includes(query.q.toLowerCase())));
      const topics = [...new Map(inCategory.map(q => [q.topicId, q])).values()]
        .map(q => ({ id: q.topicId, titleEn: q.topicTitleEn, titleAr: q.topicTitleAr, count: inCategory.filter(x => x.topicId === q.topicId).length }));
      const start = (query.page - 1) * query.pageSize;
      return Promise.resolve({ items: matches.slice(start, start + query.pageSize), page: query.page, pageSize: query.pageSize,
        totalCount: matches.length, topics: query.page === 1 ? topics : null });
    }),
    interviewBriefs: vi.fn(() => Promise.resolve(questions.map(q => ({ id: q.id, category: q.category, difficulty: q.difficulty })))),
    interviewsByIds: vi.fn((ids: number[]) => Promise.resolve(ids.map(id => questions.find(q => q.id === id)!))),
    interviewQuestion: vi.fn((id: number) => Promise.resolve(questions.find(q => q.id === id)!)),
    rateQuestion,
    experienceQuestionCounts: vi.fn(() => Promise.resolve(askedIn)),
  };
  return { api, pages };
}

async function settle(fixture: { detectChanges(): void; whenStable(): Promise<unknown> }) {
  for (let i = 0; i < 3; i++) {
    await new Promise(r => setTimeout(r, 0));
    await fixture.whenStable();
    fixture.detectChanges();
  }
}

async function render(rateQuestion = vi.fn(), questions = all, askedIn: { questionId: number; count: number }[] = []) {
  const { api, pages } = fakeApi(questions, rateQuestion, askedIn);
  TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: ApiService, useValue: api }] });
  TestBed.inject(I18nService).lang.set('en');
  const fixture = TestBed.createComponent(InterviewsPage);
  fixture.detectChanges();
  await settle(fixture);
  return { fixture, el: fixture.nativeElement as HTMLElement, api, pages };
}

const button = (el: HTMLElement, label: string) => [...el.querySelectorAll<HTMLButtonElement>('button')].find(b => b.textContent?.includes(label))!;

describe('Interview preparation', () => {
  it('mixes categories in a mock interview before repeating one', () => {
    const picked = pickMockQuestions(all, ['CSharp', 'Angular', 'SqlServer'], 4, () => 0.5);
    expect(picked).toHaveLength(4);
    expect(new Set(picked.slice(0, 3).map(q => q.category)).size).toBe(3);
    expect(new Set(picked.map(q => q.id)).size).toBe(4);
    expect(pickMockQuestions(all, ['SqlServer'], 5)).toHaveLength(1);
  });

  it('draws questions for the chosen level, falling back to the whole pool', () => {
    const mixed = [{ ...all[0], difficulty: 'Advanced' as const }, ...all.slice(1)];
    expect(poolForLevel(mixed, 'senior', 1).map(q => q.id)).toEqual([1]);
    expect(poolForLevel(mixed, 'senior', 3)).toHaveLength(6);
    expect(poolForLevel(mixed, 'junior', 1)).toHaveLength(5);
  });

  it('splits key concepts and the common mistake out of an answer', () => {
    const p = splitAnswer('Use a catalog. Key concepts: one place for versions. Common mistake: hard-coding them.');
    expect(p).toEqual({ body: 'Use a catalog.', keyConcepts: 'one place for versions.', mistake: 'hard-coding them.' });
    expect(splitAnswer('أستخدم فهرسًا. والخطأ الشائع: كتابة الإصدارات يدويًا.').mistake).toBe('كتابة الإصدارات يدويًا.');
    expect(splitAnswer('Plain answer.')).toEqual({ body: 'Plain answer.', keyConcepts: null, mistake: null });
  });

  it('suggests a rating from the rubric and lists weak topics', () => {
    expect(suggestedRating(4, 4, false)).toBe('Confident');
    expect(suggestedRating(4, 4, true)).toBe('Partial');
    expect(suggestedRating(2, 4, false)).toBe('Partial');
    expect(suggestedRating(1, 4, false)).toBe('NeedReview');
    const weak = weakTopics([
      { question: all[1], rating: 'Partial' }, { question: all[2], rating: null }, { question: all[0], rating: 'Confident' },
      { question: all[3], rating: 'NeedReview' },
    ]);
    expect(weak.map(w => [w.topicTitleEn, w.count])).toEqual([['LINQ', 2], ['Signals', 1]]);
  });

  it('filters the questions by topic', async () => {
    const { fixture, el } = await render();
    const select = el.querySelector<HTMLSelectElement>('#iq-topic')!;
    expect([...select.options].map(o => o.textContent?.trim())).toEqual(['All topics', 'Generics (1)', 'Indexes (1)', 'LINQ (2)', 'Signals (2)']);
    select.value = '11';
    select.dispatchEvent(new Event('change'));
    await settle(fixture);
    expect(el.textContent).toContain('2 questions');
    expect([...el.querySelectorAll('.qa-q')].map(q => q.textContent)).toEqual(['Question 2', 'Question 3']);
  });

  it('hides every count that would show zero', async () => {
    const { api, pages } = fakeApi(all);
    api.interviewCounts = vi.fn(() => Promise.resolve([
      { category: 'CSharp', total: 3, confident: 0, partial: 0, needReview: 0 },
      { category: 'Angular', total: 0, confident: 0, partial: 0, needReview: 0 },
    ]));
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: ApiService, useValue: api }] });
    TestBed.inject(I18nService).lang.set('en');
    const fixture = TestBed.createComponent(InterviewsPage);
    fixture.detectChanges();
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    expect(pages.length).toBe(1);
    expect(el.querySelector('.market-chip')).toBeNull();
    const counts = [...el.querySelectorAll('.chip-btn .chip-count')].map(c => c.textContent?.trim());
    expect(counts).toEqual(['3']);
    expect([...el.querySelectorAll('.category-chips .chip-btn')].map(b => b.textContent?.trim())).toEqual(['All categories', 'C# 3']);
  });

  it('loads twenty questions at a time and the counters on their own', async () => {
    const many = Array.from({ length: 45 }, (_, i) => question(i + 1, 'CSharp', 10, 'Generics'));
    const { fixture, el, api, pages } = await render(vi.fn(), many);
    expect(pages).toEqual([expect.objectContaining({ page: 1, pageSize: 20 })]);
    expect(el.querySelectorAll('.qa').length).toBe(20);
    expect(el.textContent).toContain('45 questions');
    expect(el.querySelector('.chip-btn:not(.market-chip) .chip-count')?.textContent).toBe('1/3');
    expect(api.interviewBriefs).not.toHaveBeenCalled();

    button(el, 'Show more').click();
    await settle(fixture);
    expect(pages.at(-1)).toEqual(expect.objectContaining({ page: 2 }));
    expect(el.querySelectorAll('.qa').length).toBe(40);
    expect(button(el, 'Show more').textContent).toContain('5 left');
  });

  it('shows how many real interviews asked a question and filters to them with the market chip', async () => {
    const { fixture, el, pages } = await render(vi.fn(), all, [{ questionId: 2, count: 3 }]);
    const asked = el.querySelector<HTMLAnchorElement>('#q-2 .asked-in')!;
    expect(asked.textContent).toContain('Asked in 3 experiences');
    expect(asked.getAttribute('href')).toBe('/interview-experiences?question=2');
    expect(el.querySelector('#q-1 .asked-in')).toBeNull();

    const chip = el.querySelector<HTMLButtonElement>('.market-chip')!;
    expect(chip.textContent).toContain('From the market');
    expect(chip.getAttribute('aria-pressed')).toBe('false');
    chip.click();
    await settle(fixture);
    expect(pages.at(-1)).toEqual(expect.objectContaining({ market: true, page: 1 }));
    expect([...el.querySelectorAll('.qa-q')].map(q => q.textContent)).toEqual(['Question 2']);
    expect(chip.getAttribute('aria-pressed')).toBe('true');
  });

  it('searches on the server once typing pauses', async () => {
    const { fixture, el, pages } = await render();
    const input = el.querySelector<HTMLInputElement>('#iq-q')!;
    input.value = 'Question 5';
    input.dispatchEvent(new Event('input'));
    await settle(fixture);
    expect(pages).toHaveLength(1);
    await new Promise(r => setTimeout(r, 350));
    await settle(fixture);
    expect(pages.at(-1)).toEqual(expect.objectContaining({ q: 'Question 5', page: 1 }));
    expect([...el.querySelectorAll('.qa-q')].map(q => q.textContent)).toEqual(['Question 5']);
  });

  it('practice mode fetches the next page when it reaches the end of the loaded ones', async () => {
    const many = Array.from({ length: 25 }, (_, i) => question(i + 1, 'CSharp', 10, 'Generics'));
    const { fixture, el, pages } = await render(vi.fn(), many);
    button(el, 'Practice').click();
    await settle(fixture);
    for (let i = 0; i < 20; i++) button(el, 'Next').click();
    await settle(fixture);
    expect(pages.at(-1)).toEqual(expect.objectContaining({ page: 2 }));
    expect(el.querySelector('.practice-q')?.textContent).toBe('Question 21');
    expect(el.textContent).toContain('21 of 25');
  });

  it('runs a timed mock interview: the answer opens when time is up, and the summary counts the ratings', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    try {
      const rateQuestion = vi.fn((id: number, rating: string) => Promise.resolve({ ...all.find(q => q.id === id)!, rating }));
      const { fixture, el, api } = await render(rateQuestion);
      button(el, 'Mock interview').click();
      await fixture.whenStable();
      fixture.detectChanges();
      button(el, '5').click();
      button(el, '2 min').click();
      fixture.detectChanges();
      button(el, 'Start the interview').click();
      await fixture.whenStable();
      fixture.detectChanges();
      expect(el.querySelector('.mock-timer')?.textContent).toBe('2:00');

      vi.advanceTimersByTime(120_000);
      fixture.detectChanges();
      expect(el.textContent).toContain('Time is up');
      button(el, 'Partial').click();
      await fixture.whenStable();
      fixture.detectChanges();
      expect(rateQuestion).toHaveBeenCalledTimes(1);
      expect(el.querySelector('.mock-timer')?.textContent).toBe('2:00');

      button(el, 'Show a hint').click();
      fixture.detectChanges();
      expect(el.querySelector('.mock-hint')?.textContent).toContain('Start from what you know about');
      button(el, 'I answered').click();
      fixture.detectChanges();
      el.querySelectorAll<HTMLInputElement>('.mock-rubric input').forEach(i => i.click());
      fixture.detectChanges();
      expect(el.querySelector('.rate-btn.suggested')?.getAttribute('data-rating')).toBe('Partial');
      button(el, 'Confident').click();
      await fixture.whenStable();
      fixture.detectChanges();
      button(el, 'End the interview').click();
      fixture.detectChanges();

      const summary = el.querySelector('.mock-summary')!;
      expect(summary.querySelectorAll('.mock-results li').length).toBe(3);
      expect(summary.textContent).toContain('Not rated');
      expect(summary.textContent).toContain('time ran out');
      expect(summary.textContent).toContain('hint used');
      expect(summary.querySelectorAll('.mock-weak li').length).toBeGreaterThan(0);
      // The mock interview read a brief list, then only the five questions it picked.
      expect(api.interviewBriefs).toHaveBeenCalledTimes(1);
      expect(api.interviewsByIds.mock.calls[0][0]).toHaveLength(5);
    } finally {
      vi.useRealTimers();
    }
  });
});
