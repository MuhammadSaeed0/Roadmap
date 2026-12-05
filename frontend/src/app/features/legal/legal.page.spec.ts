import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { SITE_OWNER } from '../../core/site-owner';
import { SiteFooterComponent } from '../../layout/site-footer.component';
import { legalDoc } from './legal.content';

const never = () => new Promise<never>(() => undefined);

async function open(url: string, lang: 'ar' | 'en' = 'en') {
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes),
      { provide: AuthService, useValue: { account: signal(null), ready: signal(true), approved: () => false, isAdmin: () => false, displayName: () => '', restore: () => Promise.resolve() } },
      { provide: ApiService, useValue: new Proxy({}, { get: () => never }) },
    ],
  });
  TestBed.inject(I18nService).lang.set(lang);
  const harness = await RouterTestingHarness.create();
  await harness.navigateByUrl(url);
  return harness.routeNativeElement as HTMLElement;
}

describe('Trust pages', () => {
  afterEach(() => TestBed.inject(I18nService).lang.set('en'));

  it('opens /about, /privacy and /terms without an account', async () => {
    expect((await open('/about')).querySelector('h1')?.textContent).toContain('About');
    TestBed.resetTestingModule();
    expect((await open('/privacy')).querySelector('h1')?.textContent).toContain('Privacy policy');
    TestBed.resetTestingModule();
    expect((await open('/terms', 'ar')).querySelector('h1')?.textContent).toContain('شروط الاستخدام');
  });

  it('says what the site really does with data, in both languages', () => {
    for (const lang of ['ar', 'en'] as const) {
      const text = JSON.stringify(legalDoc('privacy', lang));
      expect(text).toContain('Brevo');
      expect(text).toContain('MonsterASP.NET');
      expect(text).toContain('14');
    }
    expect(JSON.stringify(legalDoc('privacy', 'en'))).toContain('runs in your own browser');
    expect(JSON.stringify(legalDoc('privacy', 'ar'))).toContain('جوه المتصفح');
  });

  it('leaves out the owner details that are still empty, and uses them once filled', () => {
    const empty = { ...SITE_OWNER, nameAr: '', nameEn: '', email: '', whatsapp: '' };
    expect(JSON.stringify(legalDoc('privacy', 'en', empty))).not.toContain('write to');
    expect(JSON.stringify(legalDoc('privacy', 'en', empty))).not.toContain('WhatsApp');
    const phoneOnly = { ...empty, whatsapp: '201000000000' };
    expect(JSON.stringify(legalDoc('privacy', 'en', phoneOnly))).toContain('message us on WhatsApp at +201000000000');
    expect(JSON.stringify(legalDoc('privacy', 'ar', phoneOnly))).toContain('كلمنا على واتساب على رقم 01000000000');
    const filled = { ...SITE_OWNER, nameAr: 'محمد', nameEn: 'Mohamed', email: 'hello@example.com' };
    expect(JSON.stringify(legalDoc('privacy', 'en', filled))).toContain('write to hello@example.com');
    expect(JSON.stringify(legalDoc('about', 'ar', filled))).toContain('أنا محمد');
  });

  it('the footer links to about, privacy and terms', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(SiteFooterComponent);
    fixture.detectChanges();
    const links = [...fixture.nativeElement.querySelectorAll('a')].map((a: HTMLAnchorElement) => a.getAttribute('href'));
    expect(links).toEqual(expect.arrayContaining(['/', '/about', '/privacy', '/terms']));
    if (SITE_OWNER.whatsapp) expect(links).toContain(`https://wa.me/${SITE_OWNER.whatsapp}`);
  });
});

describe('textRuns', () => {
  it('isolates English words, numbers and dates and leaves sentence punctuation outside them', async () => {
    const { textRuns } = await import('./legal.content');
    const runs = textRuns('على استضافة MonsterASP.NET. آخر تحديث: 2026-12-04.');
    expect(runs.filter(r => r.ltr).map(r => r.text)).toEqual(['MonsterASP.NET', '2026-12-04']);
    expect(runs.map(r => r.text).join('')).toBe('على استضافة MonsterASP.NET. آخر تحديث: 2026-12-04.');
  });

  it('keeps English words in a row together, and the signs of C#', async () => {
    const { textRuns } = await import('./legal.content');
    const ltr = (t: string) => textRuns(t).filter(r => r.ltr).map(r => r.text);
    expect(ltr('بتتعلم ASP.NET Core Web API الأول')).toEqual(['ASP.NET Core Web API']);
    expect(ltr('أساسيات C# والـ OOP')).toEqual(['C#', 'OOP']);
    expect(ltr('مطوّر ‎.NET + Angular')).toEqual(['.NET + Angular']);
    expect(ltr('SQL و Entity Framework Core')).toEqual(['SQL', 'Entity Framework Core']);
  });
});
