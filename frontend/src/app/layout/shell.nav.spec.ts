import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { App } from '../app';
import { Account, AuthService } from '../core/auth.service';
import { FeaturesService, SiteFeatures } from '../core/features.service';
import { I18nService } from '../core/i18n/i18n.service';

@Component({ template: 'page' }) class Page {}

const paths = ['', 'roadmap', 'practice', 'videos', 'interviews', 'pre-roadmap', 'paths', 'glossary', 'resources', 'notes',
  'projects', 'project-library', 'playground', 'skills', 'cv', 'reviews', 'discussions', 'about', 'privacy', 'terms', 'faq', 'jobs', 'deploy', 'showcase', 'market-gap'];

async function render(flags: SiteFeatures, url = '/') {
  TestBed.configureTestingModule({
    imports: [App],
    providers: [
      provideRouter(paths.map(path => ({ path, component: Page }))),
      provideHttpClient(), provideHttpClientTesting(),
      { provide: FeaturesService, useValue: { flags } },
    ],
  });
  TestBed.inject(I18nService).lang.set('en');
  const auth = TestBed.inject(AuthService);
  auth.account.set({ id: 'u1', email: 'learner@example.com', fullName: 'Learner', status: 'Approved', tourSeen: true } as Account);
  auth.ready.set(true);
  const fixture = TestBed.createComponent(App);
  await TestBed.inject(Router).navigateByUrl(url);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  return Object.assign(el, { refresh: async () => { fixture.detectChanges(); await fixture.whenStable(); fixture.detectChanges(); } });
}

const hrefs = (el: HTMLElement, selector: string) => [...el.querySelectorAll(selector)].map(a => a.getAttribute('href'));

describe('Main menu', () => {
  it('shows five pages in the top bar and the tab bar, and the rest under More in five groups', async () => {
    const el = await render({ discussions: true, reviews: true, communityLinks: [] });
    const five = ['/', '/roadmap', '/practice', '/videos', '/interviews'];
    expect(hrefs(el, '.topnav > a')).toEqual(five);
    expect(hrefs(el, '.tabbar a.tab')).toEqual(five);
    expect([...el.querySelectorAll('.tabbar .tab-label')].map(t => t.textContent?.trim()))
      .toEqual(['Home', 'Roadmap', 'Practice', 'Videos', 'Interviews', 'More']);
    expect([...el.querySelectorAll('.more-panel .more-label')].map(l => l.textContent?.trim())).toEqual(['Learn', 'Build', 'Career', 'Community', 'About the site']);
    // Every one of the 22 pages (the market gap is parked, see below) is in a menu, About, Privacy, Terms, FAQ and the first-job guide included.
    expect(new Set([...five, ...hrefs(el, '.more-panel a')]).size).toBe(24);
    expect(hrefs(el, '.more-panel a')).toEqual(expect.arrayContaining(['/about', '/privacy', '/terms', '/faq', '/jobs']));
    // And the footer is on the signed-in page too; the language toggle is in the header only.
    expect(hrefs(el, '.site-footer nav a')).toEqual(expect.arrayContaining(['/about', '/faq', '/jobs', '/privacy', '/terms']));
    expect(el.querySelector('.site-footer .lang-switch, .site-footer button[lang]')).toBeNull();
    expect(el.querySelectorAll('.lang-switch').length).toBe(1);
  });

  it('lists the market gap under More and in the footer only while its switch is on', async () => {
    const off = await render({ discussions: true, reviews: true, communityLinks: [] });
    expect(hrefs(off, '.more-panel a, .site-footer nav a')).not.toContain('/market-gap');
    TestBed.resetTestingModule();
    const on = await render({ discussions: true, reviews: true, communityLinks: [], marketGap: true });
    expect(hrefs(on, '.more-panel a')).toContain('/market-gap');
    expect(hrefs(on, '.site-footer nav a')).toContain('/market-gap');
  });

  it('leaves Peer reviews out until its switch is on, and lists the learners’ group in place of Discussions', async () => {
    const el = await render({ discussions: false, reviews: false, communityLinks: ['https://t.me/+AbC123'] });
    expect(hrefs(el, '.topnav a, .tabbar a')).not.toContain('/reviews');
    const more = [...el.querySelectorAll<HTMLAnchorElement>('.more-panel a')];
    expect(more.map(a => a.getAttribute('href'))).not.toContain('/reviews');
    expect(more.find(a => a.getAttribute('href') === '/discussions')?.textContent).toContain('Learners’ group');
  });

  it('leaves the learners’ group out of More, and drops the empty Community group, until there is a group link', async () => {
    const el = await render({ discussions: false, reviews: false, communityLinks: [] });
    expect(hrefs(el, '.more-panel a')).not.toContain('/discussions');
    expect([...el.querySelectorAll('.more-panel .more-label')].map(l => l.textContent?.trim())).not.toContain('Community');
  });

  it('keeps a hidden page reachable by its address', async () => {
    await render({ discussions: false, reviews: false, communityLinks: [] }, '/discussions');
    expect(TestBed.inject(Router).url).toBe('/discussions');
  });

  it('marks More on a More page, and opens the sheet from the tab bar', async () => {
    const el = await render({ discussions: false, reviews: false, communityLinks: [] }, '/glossary');
    expect(el.querySelector('.more-menu')?.classList).toContain('current');
    expect(el.querySelector('.tab-more')?.classList).toContain('current');
    expect(el.querySelector('.tabbar a.current')).toBeNull();

    el.querySelector<HTMLButtonElement>('.tab-more')!.click();
    await el.refresh();
    expect(el.querySelector('.tab-more')?.getAttribute('aria-expanded')).toBe('true');
    expect(hrefs(el, '.more-sheet a')).toContain('/glossary');

    // Choosing a page closes the sheet.
    el.querySelector<HTMLAnchorElement>('.more-sheet a[href="/cv"]')!.click();
    await el.refresh();
    expect(TestBed.inject(Router).url).toBe('/cv');
    expect(el.querySelector('.more-sheet')).toBeNull();
  });
});
