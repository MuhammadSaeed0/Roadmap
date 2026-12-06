import { TestBed } from '@angular/core/testing';
import { I18nService, initialLang } from './i18n.service';

describe('I18nService', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('devpath.lang', 'en');   // the tests below are written in English (a first visit is Arabic)
    TestBed.resetTestingModule();
  });

  function create(): I18nService {
    const service = TestBed.inject(I18nService);
    TestBed.tick();   // run effects (document direction, storage)
    return service;
  }

  it('opens in Arabic, right-to-left, when nothing is saved', () => {
    localStorage.removeItem('devpath.lang');
    document.documentElement.lang = 'ar';   // what the server sends with no cookie and no browser preference
    const i18n = create();
    expect(i18n.lang()).toBe('ar');
    expect(document.documentElement.dir).toBe('rtl');
    expect(i18n.t('nav.dashboard')).toBe('الرئيسية');
  });

  it('keeps English, left-to-right, once it is chosen', () => {
    const i18n = create();
    expect(i18n.lang()).toBe('en');
    expect(document.documentElement.dir).toBe('ltr');
    expect(i18n.t('nav.dashboard')).toBe('Home');
  });

  it('switching to Arabic updates translations, <html dir> and localStorage', () => {
    const i18n = create();
    i18n.setLang('ar');
    TestBed.tick();
    expect(i18n.t('nav.dashboard')).toBe('الرئيسية');
    expect(document.documentElement.dir).toBe('rtl');
    expect(document.documentElement.lang).toBe('ar');
    expect(localStorage.getItem('devpath.lang')).toBe('ar');
    // The same choice as a cookie, so the server sends the next page in it (Services/PageLanguage.cs).
    expect(document.cookie).toContain('devpath.lang=ar');
    i18n.setLang('en');
    expect(document.cookie).toContain('devpath.lang=en');
  });

  describe('first visit', () => {
    function browserLanguages(language: string, languages: string[] = [language]): void {
      vi.spyOn(navigator, 'language', 'get').mockReturnValue(language);
      vi.spyOn(navigator, 'languages', 'get').mockReturnValue(languages);
    }
    beforeEach(() => { localStorage.removeItem('devpath.lang'); document.documentElement.lang = 'ar'; });
    afterEach(() => vi.restoreAllMocks());

    it('uses Arabic when nothing is saved and the browser prefers Arabic', () => {
      browserLanguages('ar-EG');
      const i18n = create();
      expect(i18n.lang()).toBe('ar');
      expect(document.documentElement.dir).toBe('rtl');
      // Detected, not chosen: nothing is saved until the visitor picks a language.
      expect(localStorage.getItem('devpath.lang')).toBeNull();
    });

    it('keeps the language the server sent the page in (English for a browser set to English)', () => {
      browserLanguages('en-US', ['en-US', 'en']);
      document.documentElement.lang = 'en';   // the server read Accept-Language: en-US
      const i18n = create();
      expect(i18n.lang()).toBe('en');
      expect(document.documentElement.dir).toBe('ltr');
      expect(localStorage.getItem('devpath.lang')).toBeNull();
    });

    it('uses Arabic when the browser names neither Arabic nor English', () => {
      browserLanguages('fr-FR');
      expect(create().lang()).toBe('ar');
    });

    it('lets a ?lang= link win over the saved choice and the browser, and saves it like the toggle', () => {
      browserLanguages('en-US');
      localStorage.setItem('devpath.lang', 'en');
      expect(initialLang('?lang=ar&utm_source=youtube')).toBe('ar');
      expect(localStorage.getItem('devpath.lang')).toBe('ar');
      expect(initialLang('?lang=EN')).toBe('en');
      // An unknown value is ignored.
      expect(initialLang('?lang=fr')).toBe('en');
    });

    it('keeps a saved choice even when the browser prefers Arabic', () => {
      browserLanguages('ar');
      localStorage.setItem('devpath.lang', 'en');
      const i18n = create();
      expect(i18n.lang()).toBe('en');
      expect(document.documentElement.dir).toBe('ltr');
      expect(localStorage.getItem('devpath.lang')).toBe('en');
    });
  });

  it('switches the link preview tags with the page language', () => {
    const i18n = create();
    i18n.setLang('en');
    TestBed.tick();
    const tag = (sel: string) => document.head.querySelector<HTMLMetaElement>(`meta[${sel}]`)?.content;
    expect(tag('property="og:locale"')).toBe('en_US');
    expect(tag('property="og:title"')).toBe(document.title);
    i18n.setLang('ar');
    TestBed.tick();
    expect(tag('property="og:locale"')).toBe('ar_EG');
    expect(tag('property="og:locale:alternate"')).toBe('en_US');
    expect(tag('name="twitter:title"')).toBe(document.title);
    expect(tag('property="og:description"')).toBe(tag('name="description"'));
  });

  it('restores the saved language on the next visit', () => {
    localStorage.setItem('devpath.lang', 'ar');
    expect(create().lang()).toBe('ar');
  });

  it('interpolates parameters', () => {
    expect(create().t('common.showing', { from: 1, to: 20, total: 144 })).toBe('1–20 of 144');
  });

  it('returns the key for unknown translations instead of crashing', () => {
    expect(create().t('does.not.exist')).toBe('does.not.exist');
  });

  it('picks the Arabic field and falls back to English when Arabic is missing', () => {
    const i18n = create();
    i18n.setLang('ar');
    expect(i18n.pick('Loops', 'الحلقات التكرارية')).toBe('الحلقات التكرارية');
    expect(i18n.pick('Only English', '')).toBe('Only English');
  });

  it('keeps "C#" and ".NET" in the right order inside Arabic text', () => {
    const i18n = create();
    i18n.setLang('ar');
    expect(i18n.pick('', 'أساسيات C#')).toBe('أساسيات C#‎');
    expect(i18n.pick('', 'باستخدام .NET')).toBe('باستخدام ‎.NET');
    // English text is never modified
    i18n.setLang('en');
    expect(i18n.pick('C# basics', '')).toBe('C# basics');
  });

  it('maps API error codes to translated messages', () => {
    const i18n = create();
    expect(i18n.errorMessage({ code: 'attempt_required' })).toContain('attempt');
    expect(i18n.errorMessage({ code: 'something_new' })).toBe('Unexpected error.');
  });

  it('names the page in the browser tab, in the chosen language', () => {
    const i18n = create();
    expect(document.title).toBe('DevPath');
    i18n.pageKey.set('nav.roadmap');
    TestBed.tick();
    expect(document.title).toBe('My Roadmap · DevPath');
    i18n.setLang('ar');
    TestBed.tick();
    expect(document.title).toBe(`${i18n.t('nav.roadmap')} · مسار المبرمج`);
    // A missing key never leaks into the tab
    i18n.pageKey.set('nav.doesNotExist');
    TestBed.tick();
    expect(document.title).toBe('مسار المبرمج');
  });

  it('keeps the meta description in step with the page and the language', () => {
    const i18n = create();
    const description = () => document.querySelector('meta[name="description"]')?.getAttribute('content');
    expect(description()).toContain('bilingual roadmap');
    i18n.descriptionKey.set('preRoadmap.metaDescription');
    TestBed.tick();
    expect(description()).toContain('New to programming?');
    i18n.setLang('ar');
    TestBed.tick();
    expect(description()).toContain('جديد في البرمجة');
  });
});
