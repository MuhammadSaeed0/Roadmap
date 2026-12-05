import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { I18nService } from '../../core/i18n/i18n.service';
import ChallengesPage from './challenges.page';

const item = (id: number, domain: string, solved = false) => ({
  id, domain, difficulty: 'Beginner', estimatedMinutes: 15, points: 10, solved, submissions: solved ? 1 : 0, bestScore: solved ? 100 : null,
  titleEn: `Challenge ${id}`, titleAr: `تحدي ${id}`,
});

describe('ChallengesPage', () => {
  it('groups the challenges by domain for phones, in the order of the domains, with only the first group open', async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: ApiService, useValue: { challenges: () => Promise.resolve({
        points: 10, maxPoints: 30, solved: 1,
        domains: [{ key: 'Algorithms', solved: 1, total: 2, points: 10, maxPoints: 20 }, { key: 'CSharp', solved: 0, total: 1, points: 0, maxPoints: 10 }],
        items: [item(3, 'CSharp'), item(1, 'Algorithms', true), item(2, 'Algorithms')],
      }) } }],
    });
    TestBed.inject(I18nService).lang.set('en');
    const fixture = TestBed.createComponent(ChallengesPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const groups = [...el.querySelectorAll<HTMLDetailsElement>('.ch-group')];
    expect(groups.map(g => g.querySelectorAll('.ch-row').length)).toEqual([2, 1]);
    expect(groups.map(g => g.open)).toEqual([true, false]);
    expect(groups[0].querySelector('summary')!.textContent).toContain('1/2');
    expect(groups[0].querySelector('.ch-row')!.getAttribute('href')).toBe('/practice/1');
  });
});
