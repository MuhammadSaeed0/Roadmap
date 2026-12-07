import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Translation, TranslocoService } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { I18nService } from '../../core/i18n/i18n.service';
import { DemoLocale, DIGITS_KEY, provideDemoI18n } from './demo-i18n';
import { DemoLoginPage, DemoProjectsPage, DemoReportsPage } from './demo-login.pages';
import { DEMO_AR } from './i18n/ar';
import { DEMO_EN } from './i18n/en';

const PLURAL_FORMS = ['zero', 'one', 'two', 'few', 'many', 'other'];

// Language switches here write the devpath.lang cookie and <html lang/dir>; later spec files expect English.
afterEach(() => {
  document.cookie = 'devpath.lang=en; path=/';
  document.documentElement.lang = 'en';
  document.documentElement.dir = 'ltr';
  localStorage.removeItem(DIGITS_KEY);
});

function isPlural(value: unknown): value is Record<string, string> {
  return typeof value === 'object' && value !== null && 'other' in value;
}

describe('login demo translations', () => {
  it('has the same keys in English and Arabic, and every Arabic plural has all six forms', () => {
    expect(Object.keys(DEMO_AR).sort()).toEqual(Object.keys(DEMO_EN).sort());
    for (const key of Object.keys(DEMO_EN)) {
      const en = DEMO_EN[key], ar = DEMO_AR[key];
      if (isPlural(en)) {
        expect(Object.keys(en), key).toContain('zero');
        expect(isPlural(ar), key).toBe(true);
        expect(Object.keys(ar).sort(), key).toEqual([...PLURAL_FORMS].sort());
      } else if (typeof en === 'object') {
        expect(Object.keys(ar as Translation).sort(), key).toEqual(Object.keys(en).sort());
      } else {
        expect(typeof ar, key).toBe('string');
        expect((ar as string).trim(), key).not.toBe('');
      }
    }
  });
});

describe('DemoLocale', () => {
  let i18n: I18nService;
  let loc: DemoLocale;

  beforeEach(() => {
    localStorage.removeItem(DIGITS_KEY);
    TestBed.configureTestingModule({ providers: [DemoLocale] });
    i18n = TestBed.inject(I18nService);
    loc = TestBed.inject(DemoLocale);
  });

  it('uses Western digits by default, and Arabic-Indic digits only in Arabic once chosen and saved', () => {
    i18n.setLang('ar');
    expect(loc.number(1234)).toBe('1,234');
    loc.setDigits('arab');
    expect(loc.number(1234)).toBe('١٬٢٣٤');
    expect(loc.number(0.75, { style: 'percent' })).toBe('٧٥٪؜');
    expect(localStorage.getItem(DIGITS_KEY)).toBe('arab');
    i18n.setLang('en');
    expect(loc.number(1234)).toBe('1,234');
  });

  it('formats dates with Arabic month names and the chosen digits', () => {
    i18n.setLang('ar');
    const day = new Date(2026, 11, 7);
    expect(loc.date(day, { day: 'numeric', month: 'long' })).toBe('7 ديسمبر');
    loc.setDigits('arab');
    expect(loc.date(day, { day: 'numeric', month: 'long' })).toBe('٧ ديسمبر');
  });

  it('picks the plural form for each count, with an explicit zero, in the language on screen', () => {
    i18n.setLang('ar');
    expect([0, 1, 2, 3, 10, 11, 99, 100].map(n => loc.plural('k', n)))
      .toEqual(['k.zero', 'k.one', 'k.two', 'k.few', 'k.few', 'k.many', 'k.many', 'k.other']);
    i18n.setLang('en');
    expect([0, 1, 2].map(n => loc.plural('k', n))).toEqual(['k.zero', 'k.one', 'k.other']);
    // While Arabic is still loading, the English text on screen gets an English form.
    i18n.setLang('ar');
    expect(loc.plural('k', 3, 'en')).toBe('k.other');
  });
});

describe('login demo pages', () => {
  // A key Transloco could not find is shown as the key itself, like "weekTitle" or "openTasks.few".
  const rawKey = /\b(?:[a-z]+[A-Z]\w*|[a-z]+\.(?:zero|one|two|few|many|other|\d))\b/;

  async function render(page: Type<unknown>, lang: 'en' | 'ar'): Promise<HTMLElement> {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), ...provideDemoI18n()],
    });
    TestBed.inject(I18nService).setLang(lang);
    const transloco = TestBed.inject(TranslocoService);
    await Promise.all(['en', 'ar'].map(l => firstValueFrom(transloco.load(l))));
    const fixture = TestBed.createComponent(page);
    fixture.detectChanges();
    TestBed.inject(HttpTestingController).match(() => true).forEach(r => r.flush([
      { id: 1, name: 'Website redesign', openTasks: 4 },
      { id: 2, name: 'Mobile app launch', openTasks: 7 },
      { id: 3, name: 'Customer portal', openTasks: 2 },
    ]));
    for (let i = 0; i < 5; i++) { await fixture.whenStable(); fixture.detectChanges(); }
    return fixture.nativeElement as HTMLElement;
  }

  for (const lang of ['en', 'ar'] as const) {
    for (const page of [DemoLoginPage, DemoProjectsPage, DemoReportsPage]) {
      it(`shows no untranslated text on ${page.name} in ${lang}`, async () => {
        const el = await render(page, lang);
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        const parts: string[] = [];
        for (let n = walker.nextNode(); n; n = walker.nextNode()) parts.push(n.textContent ?? '');
        const text = parts.join(' ');
        expect(text.trim().length).toBeGreaterThan(100);
        expect(text.match(rawKey)?.[0] ?? null).toBeNull();
        if (lang === 'ar') expect(text).toContain('تسجيل دخول كامل');
        else expect(text).toContain('Login end to end');
      });
    }
  }

  it('shows the Arabic project names and plural forms', async () => {
    const text = (await render(DemoProjectsPage, 'ar')).textContent ?? '';
    expect(text).toContain('إعادة تصميم الموقع');
    expect(text).toContain('4 مهام مفتوحة');
    expect(text).toContain('مهمتين مفتوحتين');
  });

  it('switches the site language from the demo, which sets <html lang> and <html dir> and the cookie', async () => {
    const el = await render(DemoReportsPage, 'en');
    expect(document.documentElement.dir).toBe('ltr');
    (el.querySelector('button[lang="ar"]') as HTMLButtonElement).click();
    TestBed.tick();
    expect(TestBed.inject(I18nService).lang()).toBe('ar');
    expect(document.documentElement.lang).toBe('ar');
    expect(document.documentElement.dir).toBe('rtl');
    expect(document.cookie).toContain('devpath.lang=ar');
  });
});
