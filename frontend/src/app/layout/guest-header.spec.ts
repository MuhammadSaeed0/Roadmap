import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { App } from '../app';
import { Account, AuthService } from '../core/auth.service';
import { FeaturesService } from '../core/features.service';
import { I18nService } from '../core/i18n/i18n.service';

@Component({ template: '<section data-signup-hero>hero</section>' }) class Page {}

const publicPage = { layout: 'auth', signupBar: true };
const routes = [
  { path: 'roadmap', component: Page, data: publicPage },
  { path: 'about', component: Page, data: { layout: 'auth' } },
  { path: 'sign-up', component: Page, data: { layout: 'auth' } },
  { path: 'sign-in', component: Page, data: { layout: 'auth' } },
];

async function render(url: string, account: Account | null) {
  TestBed.configureTestingModule({
    imports: [App],
    providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting(),
      { provide: FeaturesService, useValue: { flags: { discussions: false, reviews: false, communityLinks: [] } } }],
  });
  TestBed.inject(I18nService).lang.set('ar');
  const auth = TestBed.inject(AuthService);
  auth.account.set(account);
  auth.ready.set(true);
  const fixture = TestBed.createComponent(App);
  await TestBed.inject(Router).navigateByUrl(url);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('Public header and sign-up bar', () => {
  it('gives a visitor "Sign in" and "Start free" in the header, and the bar on a bar page', async () => {
    const el = await render('/roadmap', null);
    const links = [...el.querySelectorAll<HTMLAnchorElement>('.guest-cta a')];
    expect(links.map((a) => a.textContent!.trim())).toEqual(['تسجيل الدخول', 'ابدأ مجانًا']);
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['/sign-in?returnUrl=%2Froadmap', '/sign-up?returnUrl=%2Froadmap']);
    // The language and theme toggles stay.
    expect(el.querySelector('.auth-topbar .lang-switch')).not.toBeNull();
    expect(el.querySelector('.auth-topbar .icon-btn')).not.toBeNull();
    expect(el.querySelector('app-guest-signup-bar')?.textContent).toContain('اعمل حساب مجاني عشان تحفظ تقدمك');
  });

  it('leaves the bar off other public pages, and the link to the page itself off the sign-in and sign-up pages', async () => {
    const about = await render('/about', null);
    expect(about.querySelector('app-guest-signup-bar')).toBeNull();
    expect(about.querySelectorAll('.guest-cta a').length).toBe(2);
    TestBed.resetTestingModule();
    const signUp = await render('/sign-up', null);
    expect([...signUp.querySelectorAll('.guest-cta a')].map((a) => a.textContent!.trim())).toEqual(['تسجيل الدخول']);
    TestBed.resetTestingModule();
    const signIn = await render('/sign-in', null);
    expect([...signIn.querySelectorAll('.guest-cta a')].map((a) => a.textContent!.trim())).toEqual(['ابدأ مجانًا']);
  });

  it('shows neither to a signed-in learner', async () => {
    const el = await render('/roadmap', { id: 'u1', email: 'l@example.com', fullName: 'Learner', status: 'Approved', tourSeen: true } as Account);
    expect(el.querySelector('.guest-cta')).toBeNull();
    expect(el.querySelector('app-guest-signup-bar')).toBeNull();
  });
});
