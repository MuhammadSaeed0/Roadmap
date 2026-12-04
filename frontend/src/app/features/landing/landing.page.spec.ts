import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { I18nService, browserLang } from '../../core/i18n/i18n.service';
import { CURRENT_DESIGN, normalizeDesign } from '../../core/design/design.model';
import { DesignService } from '../../core/design/design.service';
import { SiteStatsService } from '../../core/site-stats.service';
import LandingPage from './landing.page';

const never = () => new Promise<never>(() => undefined);

/** A stand-in for AuthService: signed out (null) or an approved learner. */
function auth(account: { status: string } | null) {
  const value = signal(account as never);
  return {
    account: value, ready: signal(true), approved: () => account?.status === 'Approved', isAdmin: () => false,
    displayName: () => 'Mona', restore: () => Promise.resolve(),
  };
}

async function openRoot(account: { status: string } | null, url = '/') {
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes),
      { provide: AuthService, useValue: auth(account) },
      // Every API call stays pending: these tests only check which page "/" opens.
      { provide: ApiService, useValue: new Proxy({}, { get: () => never }) },
    ],
  });
  TestBed.inject(I18nService).lang.set('en');
  const harness = await RouterTestingHarness.create();
  await harness.navigateByUrl(url);
  return harness;
}

describe('Landing page', () => {
  it('is what "/" shows a visitor without an account', async () => {
    const harness = await openRoot(null);
    const el = harness.routeNativeElement!;
    expect(el.querySelector('h1')?.textContent).toContain('From your first line of code to your first developer job');
    expect(el.querySelector('a.ld-cta')?.getAttribute('href')).toBe('/sign-up');
    // The roadmap itself is one tap away before signing up.
    expect(el.querySelector('a.ld-roadmap-cta')?.getAttribute('href')).toBe('/roadmap');
    expect(el.querySelector('a[href="/sign-in"]')).not.toBeNull();
  });

  it('is never shown to a signed-in learner: "/" stays the dashboard', async () => {
    const harness = await openRoot({ status: 'Approved' });
    expect(harness.routeNativeElement?.querySelector('.ld-hero')).toBeNull();
    expect(harness.routeNativeElement?.tagName.toLowerCase()).toBe('app-dashboard-page');
  });

  it('shows the real numbers, the steps and an original drawing instead of screenshots', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    TestBed.inject(I18nService).lang.set('en');
    // The numbers the server counted (index.html carries them as JSON).
    TestBed.inject(SiteStatsService).stats.set({ phases: 14, topics: 166, exercises: 253, challenges: 120, projects: 70, interviewQuestions: 966, videos: 734 });
    const fixture = TestBed.createComponent(LandingPage);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect([...el.querySelectorAll('.ld-fact dd')].map(d => d.textContent?.trim())).toEqual(['14', '166', '734', '253', '120', '70', '966']);
    // Each number appears once: the feature cards and steps describe what is inside without figures.
    for (const block of el.querySelectorAll('.ld-features li, .ld-steps li')) expect(block.textContent).not.toMatch(/[0-9]{2,}/);
    // The page's description is filled from the same numbers.
    TestBed.inject(I18nService).descriptionKey.set('landing.metaDescription');
    fixture.detectChanges();
    const description = document.querySelector('meta[name="description"]')?.getAttribute('content');
    expect(description).toContain('166 topics');
    expect(description).toContain('966 interview questions');
    expect(description).not.toContain('{');
    // No screenshots of the app: an SVG drawing with a text alternative.
    expect(el.querySelectorAll('img').length).toBe(0);
    const art = el.querySelector('svg.ld-art')!;
    expect(art.getAttribute('role')).toBe('img');
    expect(art.getAttribute('aria-label')).toContain('your first job');
    expect(el.querySelectorAll('.ld-steps li').length).toBe(4);
    expect(el.querySelectorAll('.ld-features li').length).toBe(8);
    // Only the published roadmap: the page never mentions the draft Android roadmap.
    expect(el.textContent).not.toContain('Android');
    // Beginners can open the public Pre-Roadmap guide without an account, from the top and from its feature card.
    expect(el.querySelectorAll('a[href="/pre-roadmap"]').length).toBe(2);
    expect(el.querySelector('.ld-pre')?.textContent).toContain('Never coded before?');
    // Create account, See the roadmap, Start here and Sign in stand out the same way at the top.
    const hero = [...el.querySelectorAll<HTMLAnchorElement>('.ld-actions a')];
    expect(hero.map(a => a.getAttribute('href'))).toEqual(['/sign-up', '/roadmap', '/pre-roadmap', '/sign-in']);
    expect(hero.every(a => a.classList.contains('btn-primary') && a.classList.contains('ld-cta'))).toBe(true);
  });

  it('shows no figures strip until the numbers are known', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    TestBed.inject(I18nService).lang.set('en');
    const fixture = TestBed.createComponent(LandingPage);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('.ld-facts')).toBeNull();
    TestBed.inject(SiteStatsService).stats.set({ phases: 14, topics: 166, exercises: 253, challenges: 120, projects: 70, interviewQuestions: 966, videos: 734 });
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelectorAll('.ld-fact').length).toBe(7);
  });

  it('follows the site design: section order and visibility, and the hero visual', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    TestBed.inject(I18nService).lang.set('en');
    const design = TestBed.inject(DesignService);
    design.published.set(normalizeDesign({
      hero: 'map', sections: [{ id: 'final' }, { id: 'steps' }, { id: 'facts', visible: false }],
    }));
    const fixture = TestBed.createComponent(LandingPage);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const [hero, first, second] = [...el.children];
    expect(hero.classList.contains('ld-hero')).toBe(true);
    expect(first.classList.contains('ld-final')).toBe(true);
    expect(second.getAttribute('aria-labelledby')).toBe('ld-steps-h');
    expect(el.querySelector('.ld-facts')).toBeNull();
    // A concept's visual replaces the drawing (deferred: the default page doesn't carry its code).
    expect(el.querySelector('svg.ld-art')).toBeNull();
    expect(el.querySelector('.ld-hero')?.getAttribute('data-hero')).toBe('map');
    design.published.set(CURRENT_DESIGN);
  });

  it('opens in Arabic for a first visit from an Arabic browser', () => {
    const spy = vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['ar-EG', 'en']);
    try {
      expect(browserLang()).toBe('ar');
    } finally {
      spy.mockRestore();
    }
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['en-US']);
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-US');
    expect(browserLang()).toBe('en');
    vi.restoreAllMocks();
  });

  it('lets a visitor without an account read the Pre-Roadmap guide in the public layout', async () => {
    const harness = await openRoot(null, '/pre-roadmap');
    expect(TestBed.inject(Router).url).toBe('/pre-roadmap');
    expect(harness.routeNativeElement?.tagName.toLowerCase()).toBe('app-pre-roadmap-page');
    const route = routes.find(r => r.path === 'pre-roadmap' && r.canMatch);
    expect(route?.data?.['layout']).toBe('auth');
  });

  it('still sends a visitor without an account from app pages to sign-in', async () => {
    for (const url of ['/topics/12', '/practice']) {
      TestBed.resetTestingModule();
      await openRoot(null, url);
      expect(TestBed.inject(Router).url).toMatch(/^\/sign-in\?returnUrl=/);
    }
  });

  it('shows a visitor without an account the read-only roadmap instead of sign-in', async () => {
    const harness = await openRoot(null, '/roadmap');
    expect(TestBed.inject(Router).url).toBe('/roadmap');
    expect(harness.routeNativeElement?.tagName.toLowerCase()).toBe('app-public-roadmap-page');
  });

  it('keeps the full roadmap page for a signed-in learner', async () => {
    const harness = await openRoot({ status: 'Approved' }, '/roadmap');
    expect(TestBed.inject(Router).url).toBe('/roadmap');
    expect(harness.routeNativeElement?.tagName.toLowerCase()).toBe('app-roadmap-page');
  });
});
