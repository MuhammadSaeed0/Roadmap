import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Account, AuthService } from '../../core/auth.service';
import { I18nService } from '../../core/i18n/i18n.service';
import JobsPage from './jobs.page';
import { jobsDoc } from './jobs.content';

async function render(lang: 'ar' | 'en', account: Account | null) {
  TestBed.configureTestingModule({ imports: [JobsPage], providers: [provideRouter([])] });
  TestBed.inject(I18nService).lang.set(lang);
  TestBed.inject(AuthService).account.set(account);
  const fixture = TestBed.createComponent(JobsPage);
  fixture.detectChanges();
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

describe('JobsPage', () => {
  it('has the same three roles, CV parts and interview steps in both languages', () => {
    const ar = jobsDoc('ar');
    const en = jobsDoc('en');
    expect(ar.roles.map(r => r.id)).toEqual(['backend', 'fullstack', 'support']);
    expect(ar.roles.map(r => r.id)).toEqual(en.roles.map(r => r.id));
    expect(ar.cv.length).toBe(en.cv.length);
    expect(ar.talk.length).toBe(en.talk.length);
    expect(ar.boards.map(b => b.url)).toEqual(en.boards.map(b => b.url));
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
