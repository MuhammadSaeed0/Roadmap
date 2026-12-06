import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ApiError } from '../../core/api-error';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { AdminExperience, InterviewExperienceList } from '../../core/models';
import AdminExperiencesPage from './admin-experiences.page';
import ExperienceFormPage from './experience-form.page';
import ExperiencesPage from './experiences.page';
import { personalDataIn } from './personal-data';

async function settle(fixture: { detectChanges(): void; whenStable(): Promise<unknown> }) {
  for (let i = 0; i < 3; i++) {
    await new Promise(r => setTimeout(r, 0));
    await fixture.whenStable();
    fixture.detectChanges();
  }
}

function setup<T>(component: Type<T>, api: Record<string, unknown>, lang: 'en' | 'ar' = 'en') {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), { provide: ApiService, useValue: api }, { provide: AuthService, useValue: { account: () => ({ id: 'u' }) } }],
  });
  TestBed.inject(I18nService).lang.set(lang);
  const fixture = TestBed.createComponent(component);
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

function type(el: HTMLElement, selector: string, value: string) {
  const input = el.querySelector<HTMLInputElement | HTMLTextAreaElement>(selector)!;
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

describe('personal data check', () => {
  it('finds emails, links and phone numbers but not code', () => {
    expect(personalDataIn('mail hr@corp.com')).toBe('email');
    expect(personalDataIn('see https://x.org')).toBe('url');
    expect(personalDataIn('careers.company.com/jobs')).toBe('url');
    expect(personalDataIn('call 0100 123 4567')).toBe('phone');
    expect(personalDataIn('رقمي ٠١٠٠١٢٣٤٥٦٧')).toBe('phone');
    expect(personalDataIn('What does System.IO do in ASP.NET Core 8?')).toBeNull();
    expect(personalDataIn('Explain Node.js and O(n log n) in 2024')).toBeNull();
  });
});

describe('Share an interview experience', () => {
  it('rejects an email address inline in Arabic and does not send', async () => {
    const api = { submitExperience: vi.fn() };
    const { fixture, el } = setup(ExperienceFormPage, api, 'ar');
    type(el, '#xp-q-1', 'ابعت الـ CV على hr@company.com');
    fixture.detectChanges();
    expect(el.querySelector('#xp-q-1')?.getAttribute('aria-invalid')).toBe('true');
    expect(el.textContent).toContain('امسح الإيميل');
    expect(el.textContent).toContain('متكتبش اسم شركة أو شخص أو رقم تليفون');
    el.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    await settle(fixture);
    expect(api.submitExperience).not.toHaveBeenCalled();
  });

  it('needs three questions and consent, then sends only the filled questions', async () => {
    const api = { submitExperience: vi.fn(() => Promise.resolve({ id: 7, status: 'Pending' })) };
    const { fixture, el } = setup(ExperienceFormPage, api);
    type(el, '#xp-title', 'Junior .NET developer');
    type(el, '#xp-sn-0', 'HR call');
    type(el, '#xp-sn-1', 'Technical');
    type(el, '#xp-sd-1', '60');
    type(el, '#xp-q-0', 'What is DI?');
    type(el, '#xp-q-1', 'What is EF Core tracking?');
    el.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    await settle(fixture);
    expect(api.submitExperience).not.toHaveBeenCalled();
    expect(el.textContent).toContain('Write at least 3 questions.');
    expect(el.textContent).toContain('Tick the box');

    type(el, '#xp-q-2', 'How does async/await work?');
    [...el.querySelectorAll<HTMLButtonElement>('button')].find(b => b.textContent?.includes('Add a question'))!.click();
    fixture.detectChanges();
    el.querySelector<HTMLInputElement>('.consent input')!.click();
    fixture.detectChanges();
    el.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    await settle(fixture);
    expect(api.submitExperience).toHaveBeenCalledTimes(1);
    const body = (api.submitExperience.mock.calls[0] as unknown[])[0] as { questions: string[]; stages: { durationMinutes: number | null }[]; publishConsent: boolean; takeHome: unknown };
    expect(body.questions).toEqual(['What is DI?', 'What is EF Core tracking?', 'How does async/await work?']);
    expect(body.stages.map(s => s.durationMinutes)).toEqual([null, 60]);
    expect(body.publishConsent).toBe(true);
    expect(body.takeHome).toBeNull();
    expect(el.textContent).toContain('Your experience was sent');
  });

  it('shows the server message for a refused submission', async () => {
    const api = { submitExperience: vi.fn(() => Promise.reject(new ApiError(400, 'personal_data', 'Remove the email.'))) };
    const { fixture, el } = setup(ExperienceFormPage, api);
    const form = fixture.componentInstance as unknown as Record<string, { set(v: unknown): void }>;
    form['roleTitle'].set('Dev');
    form['stages'].set([{ name: 'Call', kind: 'Screening', duration: '', notes: '' }]);
    form['questions'].set(['a?', 'b?', 'c?']);
    form['consent'].set(true);
    fixture.detectChanges();
    el.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    await settle(fixture);
    expect(el.querySelector('.callout-danger')?.textContent).toContain('Remove the links, email addresses and phone numbers');
  });
});

const list: InterviewExperienceList = {
  approvedCount: 4, from: '2026-01-01', to: '2026-11-01',
  items: [{
    id: 1, country: 'EG', companySize: 'Mid', roleType: 'Backend', roleTitle: 'Junior .NET developer', outcome: 'Offer', interviewedAt: '2026-11-01',
    stages: [{ name: 'HR call', kind: 'Screening', durationMinutes: 20, notes: null }, { name: 'Live coding', kind: 'Technical', durationMinutes: 60, notes: 'LINQ' }],
    questions: [{ text: 'Value vs reference types?', questionId: 12 }, { text: 'Tell me about yourself', questionId: null }],
    takeHome: { description: 'A small API', hours: 4 },
  }],
};

describe('Interview experiences list', () => {
  it('shows the count, the date range, the stages timeline and the link to a matched bank question', async () => {
    const api = { interviewExperiences: vi.fn(() => Promise.resolve(list)) };
    const { fixture, el } = setup(ExperiencesPage, api);
    await settle(fixture);
    expect(el.querySelector('.summary')?.textContent).toContain('4 experiences published');
    expect(el.querySelector('.summary')?.textContent).toContain('2026');
    expect(el.querySelectorAll('.stage').length).toBe(2);
    expect(el.querySelector('.bank-link')?.getAttribute('href')).toBe('/interviews?question=12');
    expect(el.textContent).toContain('Got an offer');
    expect(el.textContent).toContain('A small API');
    expect(api.interviewExperiences).toHaveBeenCalledWith(expect.objectContaining({ roleType: null, questionId: null }));
  });
});

const pending: AdminExperience = {
  id: 9, country: 'EG', companySize: 'Small', roleType: 'Backend', roleTitle: 'Backend intern', outcome: 'Pending', interviewedAt: '2026-10-01',
  stages: [{ name: 'Tech', kind: 'Technical', durationMinutes: null, notes: null }], questions: ['Q1', 'Q2', 'Q3'], takeHome: null,
  status: 'Pending', reviewReason: null, createdAt: '2026-12-01T00:00:00Z', matches: [],
};

describe('Interview experiences moderation', () => {
  it('approves with Arabic buttons and then confirms a suggested question pair', async () => {
    const approved: AdminExperience = { ...pending, status: 'Approved', matches: [
      { id: 5, questionIndex: 0, questionId: 12, questionEn: 'Bank Q', questionAr: 'سؤال البنك', score: 0.8, status: 'Suggested' }] };
    const api = {
      adminExperiences: vi.fn(() => Promise.resolve([pending])),
      reviewExperience: vi.fn(() => Promise.resolve(approved)),
      setExperienceMatch: vi.fn(() => Promise.resolve({ ...approved, matches: [{ ...approved.matches[0], status: 'Confirmed' }] })),
    };
    const { fixture, el } = setup(AdminExperiencesPage, api, 'ar');
    await settle(fixture);
    const buttons = () => [...el.querySelectorAll<HTMLButtonElement>('button')];
    expect(buttons().some(b => b.textContent?.trim().endsWith('رفض'))).toBe(true);
    type(el, '#reason-9', ' ok ');
    buttons().find(b => b.textContent?.includes('اعتماد'))!.click();
    await settle(fixture);
    expect(api.reviewExperience).toHaveBeenCalledWith(9, 'approve', 'ok');
    expect(el.textContent).toContain('سؤال البنك');
    buttons().find(b => b.textContent?.includes('تأكيد'))!.click();
    await settle(fixture);
    expect(api.setExperienceMatch).toHaveBeenCalledWith(5, 'Confirmed');
    expect(el.querySelector('.chip.ok')).not.toBeNull();
  });
});
