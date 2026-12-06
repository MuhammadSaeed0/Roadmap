import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { PeerReviewCardComponent, isGitHubRepository, reviewBlock } from './peer-review-card.component';

describe('PeerReviewCardComponent', () => {
  it('asks for a review of a library project through the library endpoints', async () => {
    const api = {
      guidedReviewRequest: vi.fn(() => Promise.resolve(null)),
      projectReviewRequests: vi.fn(() => Promise.resolve([])),
      reviewRequests: vi.fn(() => Promise.resolve({ criteria: [], open: [], requested: [], reviewing: [] })),
      requestGuidedReview: vi.fn(() => Promise.resolve({ id: 5, status: 'Open' })),
      requestReview: vi.fn(),
    };
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: ApiService, useValue: api }] });
    TestBed.inject(I18nService).lang.set('en');
    const fixture = TestBed.createComponent(PeerReviewCardComponent);
    fixture.componentRef.setInput('projectId', 12);
    fixture.componentRef.setInput('kind', 'library');
    fixture.componentRef.setInput('finished', true);
    fixture.componentRef.setInput('hasRepository', true);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(api.guidedReviewRequest).toHaveBeenCalledWith(12);
    expect(api.projectReviewRequests).not.toHaveBeenCalled();

    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.btn-secondary')!.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(api.requestGuidedReview).toHaveBeenCalledWith(12);
    expect(api.requestReview).not.toHaveBeenCalled();
  });

  it('explains why a main project cannot ask yet, in the API order', () => {
    const open = { status: 'Open' } as never;
    expect(reviewBlock(null, 50, null)).toBe('repository');
    expect(reviewBlock('https://gitlab.com/a/b', 0, null)).toBe('progress');
    expect(reviewBlock('https://gitlab.com/a/b', 10, null)).toBe('github');
    expect(reviewBlock('https://github.com/a/b', 10, open)).toBe('pending');
    expect(reviewBlock('https://github.com/a/b', 10, { status: 'Completed' } as never)).toBeNull();
    expect(reviewBlock('https://github.com/a/b', 10, { status: 'Cancelled' } as never)).toBeNull();
    expect(isGitHubRepository('https://github.com/owner')).toBe(false);
    expect(isGitHubRepository('https://github.com/owner/repo/tree/main')).toBe(true);
  });

  async function settle(fixture: { detectChanges(): void; whenStable(): Promise<unknown> }) {
    fixture.detectChanges();
    await new Promise(r => setTimeout(r));
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function mainCard(latest: unknown[], repositoryUrl: string | null, progress: number) {
    const api = {
      projectReviewRequests: vi.fn(() => Promise.resolve(latest)),
      reviewRequests: vi.fn(() => Promise.resolve({
        criteria: ['readability'], open: [], requested: [], reviewing: [],
        checklist: [{ key: 'readme', titleEn: 'README', titleAr: 'ملف README', descriptionEn: '', descriptionAr: '' }],
      })),
      requestReview: vi.fn(() => Promise.resolve({ id: 9, status: 'Open', reviewerName: null })),
    };
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: ApiService, useValue: api }] });
    TestBed.inject(I18nService).lang.set('ar');
    const fixture = TestBed.createComponent(PeerReviewCardComponent);
    fixture.componentRef.setInput('projectId', 1);
    fixture.componentRef.setInput('repositoryUrl', repositoryUrl);
    fixture.componentRef.setInput('progress', progress);
    return { api, fixture };
  }

  it('disables "Request review" with the Arabic reason until a GitHub link is saved', async () => {
    const { api, fixture } = mainCard([], 'https://gitlab.com/me/app', 20);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const button = el.querySelector<HTMLButtonElement>('.btn-secondary')!;
    expect(button.textContent).toContain('اطلب مراجعة');
    expect(button.disabled).toBe(true);
    expect(el.querySelector('#code-review-block')!.textContent).toContain('GitHub');
    expect(button.getAttribute('aria-describedby')).toBe('code-review-block');

    fixture.componentRef.setInput('repositoryUrl', 'https://github.com/me/app');
    fixture.detectChanges();
    expect(button.disabled).toBe(false);
    button.click();
    await settle(fixture);
    expect(api.requestReview).toHaveBeenCalledWith(1);
    expect(el.querySelector('.status-chip')!.textContent).toContain('في الانتظار');
    expect(el.querySelector('#code-review-block')!.textContent).toContain('طلب مراجعة مفتوح');
  });

  it('shows the finished review: chip, checklist verdicts and the three fixes', async () => {
    const done = {
      id: 3, status: 'Completed', reviewerName: 'Sara', scores: { readability: 3 }, notes: 'Nice',
      criteria: { readme: 'needsWork' }, threeFixes: ['one', 'two', 'three'],
    };
    const { fixture } = mainCard([done], 'https://github.com/me/app', 40);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.status-chip')!.textContent).toContain('اتراجع');
    expect(el.querySelector('app-review-result')!.textContent).toContain('محتاج شغل');
    expect(el.querySelectorAll('.fixes li').length).toBe(3);
    expect(el.querySelector<HTMLButtonElement>('.btn-secondary')!.textContent).toContain('اطلب مراجعة تانية');
  });
});
