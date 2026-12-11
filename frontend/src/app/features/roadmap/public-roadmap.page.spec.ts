import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { guestMatch } from '../../core/auth.guard';
import { I18nService } from '../../core/i18n/i18n.service';
import { Catalog, Track, Tracks } from '../../core/models';
import { routes } from '../../app.routes';
import PublicRoadmapPage, { publicPhases } from './public-roadmap.page';

const catalog: Catalog = {
  phases: [
    { id: 7, slug: 'angular', order: 8, titleEn: 'Angular', titleAr: 'Angular', topics: [
      { id: 70, slug: 'a1', titleEn: 'Signals', titleAr: 'الإشارات', estimatedMinutes: 50 },
      { id: 71, slug: 'a2', titleEn: 'Routing', titleAr: 'التوجيه', estimatedMinutes: 40 },
    ] },
    { id: 1, slug: 'csharp-fundamentals', order: 1, titleEn: 'C# Fundamentals', titleAr: 'أساسيات C#', topics: [
      { id: 10, slug: 'c1', titleEn: 'Variables and types', titleAr: 'المتغيرات والأنواع', estimatedMinutes: 60 },
    ] },
    { id: 14, slug: 'full-stack-projects', order: 14, titleEn: 'Full-Stack Projects', titleAr: 'مشاريع', topics: [] },
    { id: 99, slug: 'kotlin-fundamentals', order: 19, titleEn: 'Kotlin', titleAr: 'Kotlin', topics: [] },
  ],
  paths: [],
};

const track = (extra: Partial<Track>): Track => ({
  slug: 'dotnet-fullstack', order: 1, titleEn: '', titleAr: '', summaryEn: '', summaryAr: '', outcomeEn: '', outcomeAr: '',
  technologies: [], icon: 'layers', isDraft: false, phaseCount: 3, topicCount: 3, minutes: 120, doneTopics: 0, sharedPhases: 0,
  phaseIds: [1, 7, 14], ...extra,
});
const tracks: Tracks = { tracks: [track({})], activeSlug: null, chosenSlug: null };

async function render(api: Partial<ApiService>): Promise<HTMLElement> {
  TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: ApiService, useValue: api }] });
  TestBed.inject(I18nService).lang.set('en');
  const fixture = TestBed.createComponent(PublicRoadmapPage);
  fixture.detectChanges();
  // Two requests (catalogue and roadmaps) settle one after the other.
  for (let i = 0; i < 3; i++) {
    await new Promise(r => setTimeout(r, 0));
    await fixture.whenStable();
    fixture.detectChanges();
  }
  return fixture.nativeElement as HTMLElement;
}

describe('public roadmap', () => {
  it('is the /roadmap route for visitors only, before the signed-in page', () => {
    const matches = routes.filter(r => r.path === 'roadmap');
    expect(matches.length).toBe(2);
    expect(matches[0].canMatch).toEqual([guestMatch]);
    expect(matches[0].data?.['descriptionKey']).toBe('publicRoadmap.metaDescription');
    // The signed-in page is unchanged and still needs an account.
    expect(matches[1].canActivate?.length).toBeGreaterThan(0);
  });

  it('follows the published roadmap order, sums hours and ignores draft phases', () => {
    const phases = publicPhases(catalog, { ...tracks, tracks: [track({ slug: 'android', isDraft: true, phaseIds: [99] }), track({})] });
    expect(phases.map(p => [p.position, p.slug])).toEqual([[1, 'csharp-fundamentals'], [2, 'angular'], [3, 'full-stack-projects']]);
    expect(phases.map(p => p.hours)).toEqual([1, 2, 0]);
    expect(phases[0].tools).toContain('dotnet CLI');
  });

  it('labels phases that can wait until after the first job, and the phase hours add up to the total', async () => {
    const later: Catalog = { ...catalog, phases: catalog.phases.map(p => p.id === 7 ? { ...p, afterFirstJob: true } : p) };
    expect(publicPhases(later, tracks).map(p => p.afterFirstJob)).toEqual([false, true, false]);
    const el = await render({ catalog: () => Promise.resolve(later), tracks: () => Promise.resolve(tracks) });
    const phases = [...el.querySelectorAll('.pr-phase')];
    expect(phases[1].querySelector('.badge-later')?.textContent).toContain('After your first job');
    expect(phases[0].querySelector('.badge-later')).toBeNull();
    // 60 + 50 + 40 minutes = 2.5 hours, shown as 3; the phases (1 and 1.5) are rounded to 1 + 2 so they add up to it.
    expect(el.querySelector('.pr-stats')?.textContent).toContain('~3 hours');
    expect(el.querySelector('.pr-summary app-phase-hours')?.textContent).toContain('Total 3 hours');
    expect(phases[0].querySelector('app-phase-hours')?.textContent).toContain('Reading 1');
  });

  it('falls back to the catalogue order when the roadmaps are unknown', () => {
    expect(publicPhases(catalog, undefined).map(p => p.id)).toEqual([1, 7, 14, 99]);
  });

  it('shows phases, topic titles, hours and tools with a sign-up link per phase, and no progress or lesson links', async () => {
    const el = await render({ catalog: () => Promise.resolve(catalog), tracks: () => Promise.resolve(tracks) });
    const phases = [...el.querySelectorAll('.pr-phase')];
    expect(phases.length).toBe(3);
    expect(phases[1].textContent).toContain('Phase 2');
    expect(phases[1].textContent).toContain('Signals');
    expect(phases[1].textContent).toContain('~2 hours');
    expect(phases[1].querySelector('.pr-chips')?.textContent).toContain('RxJS');
    expect(phases[2].textContent).toContain('Hands-on projects');
    for (const phase of phases) {
      expect(phase.querySelector('.pr-phase-cta')?.getAttribute('href')).toBe('/sign-up');
      expect(phase.querySelector('.pr-phase-cta')?.textContent).toContain('Create a free account to save your progress');
    }
    expect(el.querySelector('.pr-end a[href="/sign-up"]')).toBeTruthy();
    expect(el.querySelector('a[href^="/topics/"]')).toBeNull();
    expect(el.querySelector('app-progress-bar, video, iframe')).toBeNull();
  });

  it('still shows the phases when the roadmap list fails', async () => {
    const el = await render({ catalog: () => Promise.resolve(catalog), tracks: () => Promise.reject(new Error('offline')) });
    expect(el.querySelectorAll('.pr-phase').length).toBe(4);
  });
});
