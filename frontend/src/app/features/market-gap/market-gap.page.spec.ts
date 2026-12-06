import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { MarketGap } from '../../core/models';
import MarketGapPage from './market-gap.page';

const phase = { id: 1, order: 1, titleEn: 'C# fundamentals', titleAr: 'أساسيات C#' };
const report: MarketGap = {
  total: 10, oldestPostedAt: '2026-08-28T00:00:00Z', newestPostedAt: '2026-11-26T00:00:00Z',
  skills: [
    { tag: 'csharp', nameEn: 'C#', nameAr: 'سي شارب C#', adCount: 7, share: 70, phase, topics: [{ id: 2, titleEn: 'Variables', titleAr: 'المتغيرات', isDone: false }] },
    { tag: 'communication', nameEn: 'Communication', nameAr: 'التواصل', adCount: 1, share: 10, phase: null, topics: [] },
  ],
};

async function render(url: string, calls: unknown[][] = [], data: MarketGap = report) {
  TestBed.configureTestingModule({
    providers: [provideRouter([{ path: 'market-gap', component: MarketGapPage }]),
      { provide: ApiService, useValue: { marketGap: (...args: unknown[]) => { calls.push(args); return Promise.resolve(data); } } }],
  });
  TestBed.inject(I18nService).lang.set('ar');
  const router = TestBed.inject(Router);
  await router.navigateByUrl(url);
  const fixture = TestBed.createComponent(MarketGapPage);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  return { el: fixture.nativeElement as HTMLElement, fixture, router };
}

describe('MarketGapPage', () => {
  it('lists the skills with share and ad count, phase and a topic link, and states its window', async () => {
    const { el } = await render('/market-gap');
    expect(el.querySelector('.window')!.textContent).toMatch(/^محسوبة على 10 إعلانات من تاريخ .+ إلى تاريخ .+$/);
    const rows = el.querySelectorAll('tbody tr');
    expect(rows.length).toBe(2);
    expect(rows[0].querySelector('.share-text')!.textContent!.trim()).toBe('70% · 7 إعلانات');
    expect(rows[0].textContent).toContain('أساسيات C#');
    expect(rows[0].querySelector('a')!.getAttribute('href')).toBe('/topics/2');
    expect(rows[1].querySelector('.share-text')!.textContent!.trim()).toBe('10% · 1 إعلان');
    expect(rows[1].querySelector('a')).toBeNull();
    // Each cell carries its column name, for the stacked phone layout.
    expect([...rows[0].querySelectorAll('[data-label]')].map(c => c.getAttribute('data-label'))).toEqual(['المهارة', 'مطلوبة في', 'المرحلة', 'اتعلّمها']);
  });

  it('reads the filters from the link and sends them to the API', async () => {
    const calls: unknown[][] = [];
    await render('/market-gap?country=eg&roleType=backend', calls);
    expect(calls.at(-1)).toEqual(['EG', 'Backend']);
  });

  it('changes the link when a filter changes, and reloads', async () => {
    const calls: unknown[][] = [];
    const { el, fixture, router } = await render('/market-gap', calls);
    const select = el.querySelectorAll('select')[1] as HTMLSelectElement;
    select.value = 'Support';
    select.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(router.url).toBe('/market-gap?roleType=Support');
    expect(calls.at(-1)).toEqual([null, 'Support']);
  });

  it('says so when no ads are counted', async () => {
    const { el } = await render('/market-gap', [], { total: 0, oldestPostedAt: null, newestPostedAt: null, skills: [] });
    expect(el.querySelector('table')).toBeNull();
    expect(el.textContent).toContain('مفيش إعلانات محسوبة هنا');
  });
});
