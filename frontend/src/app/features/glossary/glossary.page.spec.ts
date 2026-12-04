import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { GlossaryTerm } from '../../core/models';
import GlossaryPage, { arabicKey, matches } from './glossary.page';

const term = (t: string, arabic: string, topicId: number, shortEn = 'A definition.', shortAr = 'تعريف.'): GlossaryTerm =>
  ({ term: t, arabic, shortEn, shortAr, topicId, topicSlug: 'slug-' + topicId, topicTitleEn: 'Topic ' + topicId, topicTitleAr: 'موضوع ' + topicId });

const terms: GlossaryTerm[] = [
  term('middleware', 'الوسيط (Middleware)', 30, 'A step in the request pipeline.', 'خطوة في مسار الطلب.'),
  term('array', 'المصفوفة', 12),
  term('LINQ', 'لينك', 20, 'Query syntax in C#.', 'أسلوب استعلام في C#.'),
  term('index', 'الفهرس', 40),
];

async function render(lang: 'en' | 'ar' = 'en'): Promise<{ el: HTMLElement; fixture: ComponentFixture<GlossaryPage> }> {
  TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: ApiService, useValue: { glossary: () => Promise.resolve(terms) } }] });
  TestBed.inject(I18nService).lang.set(lang);
  const fixture = TestBed.createComponent(GlossaryPage);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  return { el: fixture.nativeElement as HTMLElement, fixture };
}

const shown = (el: HTMLElement) => [...el.querySelectorAll('.gl-term')].map(t => t.textContent?.trim());
const letters = (el: HTMLElement) => [...el.querySelectorAll('.gl-letter')].map(t => t.textContent?.trim());
const bar = (el: HTMLElement) => [...el.querySelectorAll<HTMLAnchorElement>('.gl-letters a')];

describe('Glossary page', () => {
  it('shows one letter at a time, A to Z, each term linked to its topic', async () => {
    const { el, fixture } = await render('en');
    expect(bar(el).map(a => a.textContent?.trim())).toEqual(['A', 'I', 'L', 'M']);
    expect(letters(el)).toEqual(['A']);
    expect(shown(el)).toEqual(['array']);
    expect(el.textContent).toContain('1 terms under “A” · 4 in all');
    const link = el.querySelector<HTMLAnchorElement>('.gl-item a.gl-topic')!;
    expect(link.getAttribute('href')).toBe('/topics/12');
    expect(link.textContent).toContain('Topic 12');

    // The letter bar switches letters; the current one is marked.
    bar(el)[2].click();
    fixture.detectChanges();
    expect(shown(el)).toEqual(['LINQ']);
    expect(bar(el)[2].getAttribute('aria-current')).toBe('true');
    expect(el.querySelectorAll('.gl-letters a.active').length).toBe(1);

    // Previous and next letter buttons under the list.
    [...el.querySelectorAll<HTMLButtonElement>('.gl-steps button')].find(b => b.textContent?.includes('Next letter: M'))!.click();
    fixture.detectChanges();
    expect(shown(el)).toEqual(['middleware']);
    expect(el.querySelector('.gl-steps')?.textContent).not.toContain('Next letter');
  });

  it('opens in Arabic order for Arabic readers, ignoring the article «ال»', async () => {
    const { el } = await render('ar');
    // فهرس، لينك، مصفوفة، وسيط
    expect(bar(el).map(a => a.textContent?.trim())).toEqual(['ف', 'ل', 'م', 'و']);
    expect(letters(el)).toEqual(['ف']);
    expect(shown(el)).toEqual(['index']);
    expect(el.querySelector('.gl-item dd p')?.textContent).toContain('تعريف');
  });

  it('searches in both languages and says when nothing matches', async () => {
    const { el, fixture } = await render('en');
    const input = el.querySelector<HTMLInputElement>('#gl-q')!;
    const search = (value: string) => { input.value = value; input.dispatchEvent(new Event('input')); fixture.detectChanges(); };

    // The search looks in every letter, not only the one shown.
    search('a');
    expect(letters(el).length).toBeGreaterThan(1);
    search('pipeline');
    expect(shown(el)).toEqual(['middleware']);
    expect(el.textContent).toContain('1 terms match, in every letter');
    search('الفهرس');
    expect(shown(el)).toEqual(['index']);
    search('nothing like this');
    expect(el.textContent).toContain('No term matches this search.');
  });

  it('switches between the two orders', async () => {
    const { el, fixture } = await render('en');
    bar(el)[3].click();
    fixture.detectChanges();
    [...el.querySelectorAll<HTMLButtonElement>('.segmented button')].find(b => b.textContent === 'أ–ي')!.click();
    fixture.detectChanges();
    // The other alphabet starts from its first letter.
    expect(bar(el).map(a => a.textContent?.trim())).toEqual(['ف', 'ل', 'م', 'و']);
    expect(shown(el)).toEqual(['index']);
  });

  it('normalises Arabic for sorting and searching', () => {
    expect(arabicKey('الإجراء المخزَّن')).toBe('اجراء المخزَّن');
    expect(matches(terms[0], 'MIDDLEWARE')).toBe(true);
    expect(matches(terms[2], '')).toBe(true);
  });
});
