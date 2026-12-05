import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { FeaturesService } from '../../core/features.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { SITE_OWNER } from '../../core/site-owner';
import FaqPage from './faq.page';
import { faqDoc } from './faq.content';

async function render(lang: 'ar' | 'en', communityLinks: string[] = []) {
  TestBed.configureTestingModule({
    imports: [FaqPage],
    providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
      { provide: FeaturesService, useValue: { flags: { discussions: false, reviews: false, communityLinks } } }],
  });
  TestBed.inject(I18nService).lang.set(lang);
  const fixture = TestBed.createComponent(FaqPage);
  fixture.detectChanges();
  await fixture.whenStable();
  return { el: fixture.nativeElement as HTMLElement, fixture, http: TestBed.inject(HttpTestingController) };
}

describe('FaqPage', () => {
  it('asks the same nine questions in both languages, with the same links', () => {
    const ar = faqDoc('ar').items;
    const en = faqDoc('en').items;
    expect(ar.length).toBe(9);
    expect(ar.map(i => i.id)).toEqual(en.map(i => i.id));
    expect(ar.map(i => i.link?.path)).toEqual(en.map(i => i.link?.path));
  });

  it('is an accordion with the first answer open, and makes no salary promise', async () => {
    const { el } = await render('ar');
    const items = [...el.querySelectorAll<HTMLDetailsElement>('details.faq')];
    expect(items.length).toBe(9);
    expect(items.map(d => d.open)).toEqual([true, false, false, false, false, false, false, false, false]);
    expect(el.textContent).not.toMatch(/مرتب|راتب|salary/i);
  });

  it('fills the lesson hours from the roadmap, and says something sensible until they arrive', async () => {
    const { el, fixture, http } = await render('en');
    const time = () => el.querySelector('#faq-time')!.textContent!;
    expect(time()).not.toContain('{hours}');
    expect(time()).toContain('Each phase on the roadmap shows its estimated lesson time.');
    http.expectOne(r => r.url.endsWith('/catalog')).flush({ phases: [
      { id: 1, slug: 'a', order: 1, titleEn: 'A', titleAr: 'أ', topics: [{ id: 1, slug: 't', titleEn: 'T', titleAr: 'ت', estimatedMinutes: 600 }] },
    ], paths: [] });
    await new Promise(r => setTimeout(r));
    http.expectOne(r => r.url.endsWith('/tracks')).flush({ tracks: [] });
    await new Promise(r => setTimeout(r));
    await fixture.whenStable();
    fixture.detectChanges();
    expect(time()).toContain('about 10 hours');
  });

  it('offers the learners’ groups under the last question when they are set', async () => {
    const { el } = await render('en', ['https://t.me/+AbC123']);
    const hrefs = [...el.querySelectorAll('#faq-contact a')].map(a => a.getAttribute('href'));
    expect(hrefs).toContain('https://t.me/+AbC123');
    if (SITE_OWNER.whatsapp) expect(hrefs).toContain(`https://wa.me/${SITE_OWNER.whatsapp}`);
  });
});
