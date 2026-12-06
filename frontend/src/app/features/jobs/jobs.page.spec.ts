import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { FeaturesService } from '../../core/features.service';
import { ApiService } from '../../core/api.service';
import { Account, AuthService } from '../../core/auth.service';
import { I18nService } from '../../core/i18n/i18n.service';
import JobsPage from './jobs.page';
import { MarketGap } from '../../core/models';
import { ROLE_SKILL_TAGS, jobsDoc } from './jobs.content';

const skill = (tag: string, adCount: number, share: number) => ({ tag, nameEn: tag, nameAr: tag, adCount, share, topics: [], phase: null });
const backend: MarketGap = { total: 9, oldestPostedAt: '2026-09-01', newestPostedAt: '2026-11-30', skills: [skill('csharp', 8, 89), skill('git', 4, 44)] };
const empty: MarketGap = { total: 0, oldestPostedAt: null, newestPostedAt: null, skills: [] };

async function render(lang: 'ar' | 'en', account: Account | null, marketGap = (_c: unknown, role: unknown) => Promise.resolve(role === 'Backend' ? backend : empty), on = true) {
  TestBed.configureTestingModule({ imports: [JobsPage], providers: [provideRouter([]), { provide: ApiService, useValue: { marketGap } },
    { provide: FeaturesService, useValue: { flags: { discussions: false, reviews: false, communityLinks: [], marketGap: on } } }] });
  TestBed.inject(I18nService).lang.set(lang);
  TestBed.inject(AuthService).account.set(account);
  const fixture = TestBed.createComponent(JobsPage);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('JobsPage', () => {
  it('asks for no report and shows no shares while the market gap is parked', async () => {
    const calls: unknown[] = [];
    const el = await render('ar', null, (_c, role) => { calls.push(role); return Promise.resolve(backend); }, false);
    expect(calls).toEqual([]);
    expect(el.querySelector('.ad-share, .gap-link')).toBeNull();
  });

  it('has the same three roles, CV parts and interview steps in both languages', () => {
    const ar = jobsDoc('ar');
    const en = jobsDoc('en');
    expect(ar.roles.map(r => r.id)).toEqual(['backend', 'fullstack', 'support']);
    expect(ar.roles.map(r => r.id)).toEqual(en.roles.map(r => r.id));
    expect(ar.cv.length).toBe(en.cv.length);
    expect(ar.talk.length).toBe(en.talk.length);
    expect(ar.boards.map(b => b.url)).toEqual(en.boards.map(b => b.url));
  });

  it('gives every requirement of every role its skill tag, the same in both languages', () => {
    for (const lang of ['ar', 'en'] as const)
      for (const role of jobsDoc(lang).roles) expect(ROLE_SKILL_TAGS[role.id].length, role.id).toBe(role.skills.length);
  });

  it('shows the share of the role ads, with the ad count, next to each requirement that has one, and links to the report', async () => {
    const el = await render('ar', null);
    const card = el.querySelector('#role-backend')!.closest('section')!;
    const shares = [...card.querySelectorAll('.ad-share')].map(s => s.textContent!.trim());
    expect(shares).toEqual(['89% · 8 إعلانات', '44% · 4 إعلانات']);
    expect(card.querySelector('a.gap-link')!.getAttribute('href')).toBe('/market-gap?roleType=backend');
    const support = el.querySelector('#role-support')!.closest('section')!;
    expect(support.querySelector('.ad-share')).toBeNull();
    expect(support.querySelector('a.gap-link')).toBeNull();
  });

  it('reads fine when the report cannot be loaded', async () => {
    const el = await render('en', null, () => Promise.reject(new Error('offline')));
    expect(el.querySelectorAll('.ad-share').length).toBe(0);
    expect(el.querySelectorAll('.role').length).toBe(3);
  });

  it('has no salary figure', () => {
    for (const lang of ['ar', 'en'] as const) {
      const text = JSON.stringify(jobsDoc(lang));
      expect(text).not.toMatch(/\d[\d,.]*\s*(EGP|SAR|AED|USD|\$|جنيه|ريال|درهم)/);
    }
  });

  it('sends a visitor to sign up and back to the CV builder, and a learner straight to it', async () => {
    const guest = await render('ar', null);
    const link = guest.querySelector<HTMLAnchorElement>('#jobs-cv ~ a, section[aria-labelledby="jobs-cv"] a.btn')!;
    expect(link.getAttribute('href')).toBe('/sign-up?returnUrl=%2Fcv');
    TestBed.resetTestingModule();
    const learner = await render('en', { id: 'u1', email: 'l@example.com', fullName: 'L', status: 'Approved', tourSeen: true } as Account);
    expect(learner.querySelector('section[aria-labelledby="jobs-cv"] a.btn')!.getAttribute('href')).toBe('/cv');
  });
});
