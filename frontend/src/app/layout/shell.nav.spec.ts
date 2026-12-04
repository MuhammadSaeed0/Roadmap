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
  'projects', 'project-library', 'playground', 'skills', 'cv', 'reviews', 'discussions'];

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
  it('shows five pages in the top bar and the tab bar, and the rest under More in four groups', async () => {
    const el = await render({ discussions: true, reviews: true });
    const five = ['/', '/roadmap', '/practice', '/videos', '/interviews'];
    expect(hrefs(el, '.topnav > a')).toEqual(five);
    expect(hrefs(el, '.tabbar a.tab')).toEqual(five);
    expect([...el.querySelectorAll('.tabbar .tab-label')].map(t => t.textContent?.trim()))
      .toEqual(['Dashboard', 'Roadmap', 'Practice', 'Videos', 'Interviews', 'More']);
    expect([...el.querySelectorAll('.more-panel .more-label')].map(l => l.textContent?.trim())).toEqual(['Learn', 'Build', 'Career', 'Community']);
    // Every one of the 17 pages is still in a menu.
    expect(new Set([...five, ...hrefs(el, '.more-panel a')]).size).toBe(17);
  });

  it('leaves Discussions and Peer reviews out of the menus until their switches are on', async () => {
    const el = await render({ discussions: false, reviews: false });
    const listed = hrefs(el, '.topnav a, .tabbar a');
    expect(listed).not.toContain('/discussions');
    expect(listed).not.toContain('/reviews');
    expect([...el.querySelectorAll('.more-panel .more-label')].map(l => l.textContent?.trim())).toEqual(['Learn', 'Build', 'Career']);
  });

  it('keeps a hidden page reachable by its address', async () => {
    await render({ discussions: false, reviews: false }, '/discussions');
    expect(TestBed.inject(Router).url).toBe('/discussions');
  });

  it('marks More on a More page, and opens the sheet from the tab bar', async () => {
    const el = await render({ discussions: false, reviews: false }, '/glossary');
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
