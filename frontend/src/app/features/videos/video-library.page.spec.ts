import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { SkillArea, Track, TopicVideo, VideoLibrary, VideoOutline } from '../../core/models';
import VideoLibraryPage, { roadmapSections } from './video-library.page';

const track = (slug: string, order: number, phaseIds: number[]): Track => ({
  slug, order, titleEn: slug, titleAr: slug, summaryEn: '', summaryAr: '', outcomeEn: '', outcomeAr: '', technologies: [], icon: 'map',
  isDraft: false, phaseCount: phaseIds.length, topicCount: 0, minutes: 0, doneTopics: 0, sharedPhases: 0, phaseIds,
});
const video = (id: string, language: 'Arabic' | 'English' = 'English'): TopicVideo => ({
  videoId: id, title: 'Video ' + id, channelTitle: 'Channel', publishedAt: null, durationSeconds: null, source: 'suggested', addedId: null,
  isWatched: false, isBookmarked: false, language,
});
const phase = (id: number, order: number, skill: SkillArea, videoId: string) => ({
  id, order, titleEn: 'Phase ' + id, titleAr: 'Phase ' + id,
  topics: [{ id: id * 10, slug: 't' + id, titleEn: 'Topic ' + id, titleAr: 'Topic ' + id, skill, videos: [video(videoId)] }],
});

// .NET holds phases 1-2, Android phases 19-20 (global order); each must be numbered from 1.
const library: VideoLibrary = {
  phases: [phase(1, 1, 'CSharp', 'aaaaaaaaaaa'), phase(2, 2, 'Angular', 'bbbbbbbbbbb'), phase(19, 19, 'Kotlin', 'ccccccccccc'), phase(20, 20, 'Android', 'ddddddddddd')],
  englishCount: 4, arabicCount: 0, watchedCount: 0,
};
const tracks = [track('dotnet-fullstack', 1, [1, 2]), track('android-developer', 3, [19, 20])];

/** The outline the server sends first: the library's phases and topics with counts, no videos. */
const outlineOf = (lib: VideoLibrary): VideoOutline => ({
  ...lib,
  phases: lib.phases.map(p => ({ ...p, topics: p.topics.map(({ videos, ...t }) => ({ ...t,
    arabic: videos.filter(v => v.language === 'Arabic').length, english: videos.filter(v => v.language === 'English').length,
    watched: videos.filter(v => v.isWatched).length })) })),
});

async function render(activeSlug = 'android-developer', lib = library, lang: 'en' | 'ar' = 'en') {
  const phaseCalls: number[] = [];
  TestBed.configureTestingModule({
    providers: [provideRouter([]), { provide: ApiService, useValue: {
      videoOutline: () => Promise.resolve(outlineOf(lib)), savedVideos: () => Promise.resolve([]),
      videoPhase: (id: number) => { phaseCalls.push(id); return Promise.resolve(lib.phases.find(p => p.id === id)?.topics ?? []); },
      videoSearch: () => Promise.resolve([]),
      tracks: () => Promise.resolve({ tracks, activeSlug, chosenSlug: activeSlug }),
    } }],
  });
  TestBed.inject(I18nService).lang.set(lang);
  const fixture = TestBed.createComponent(VideoLibraryPage);
  fixture.detectChanges();
  for (let i = 0; i < 5; i++) { await fixture.whenStable(); await new Promise(r => setTimeout(r)); fixture.detectChanges(); }
  return { fixture, el: fixture.nativeElement as HTMLElement, phaseCalls };
}
const settle = async (fixture: { detectChanges(): void; whenStable(): Promise<unknown> }) => {
  for (let i = 0; i < 5; i++) { await fixture.whenStable(); await new Promise(r => setTimeout(r)); fixture.detectChanges(); }
};
const button = (el: HTMLElement, label: string) => [...el.querySelectorAll<HTMLButtonElement>('button')].find(b => b.textContent?.trim() === label)!;
const eyebrows = (el: HTMLElement) => [...el.querySelectorAll('.phase-eyebrow')].map(e => e.textContent?.trim());
const chips = (el: HTMLElement) => [...el.querySelectorAll('.chip-wrap .chip')].map(e => e.textContent?.trim());

describe('Video library', () => {
  it('numbers every roadmap from Phase 1 and shows a shared phase once', () => {
    const sections = roadmapSections(library.phases, tracks, '');
    expect(sections.map(s => s.phases.map(p => p.number))).toEqual([[1, 2], [1, 2]]);
    expect(roadmapSections(library.phases, tracks, 'android-developer')[0].phases.map(p => [p.id, p.number])).toEqual([[19, 1], [20, 2]]);
    const shared = roadmapSections(library.phases, [...tracks, track('ai', 2, [1, 2, 19])], '');
    expect(shared.map(s => s.phases.map(p => p.id))).toEqual([[1, 2], [19, 20]]);
  });

  it('filters by roadmap in the browser, with only that roadmap’s skills, and clears a skill it lacks', async () => {
    const { fixture, el } = await render();
    // The learner's roadmap by default.
    expect(eyebrows(el)).toEqual(['Phase 1', 'Phase 2']);
    expect(el.textContent).toContain('Topic 19');
    expect(el.querySelector('.roadmap-heading')).toBeNull();
    expect(el.textContent).not.toContain('Phase 1Topic');
    expect(chips(el)).toEqual(['All skills', 'Kotlin', 'Android apps']);

    button(el, 'All roadmaps').click();
    fixture.detectChanges();
    expect(el.querySelectorAll('.roadmap-heading').length).toBe(2);
    button(el, 'C#').click();
    await settle(fixture);
    expect(el.textContent).toContain('Topic 1');

    // Android has no C# videos: the skill resets instead of hiding everything.
    button(el, 'android-developer').click();
    await settle(fixture);
    expect(el.querySelector('.chip-wrap .chip.active')?.textContent?.trim()).toBe('All skills');
    expect(el.textContent).toContain('Topic 19');
  });

  it('loads a phase’s videos only when it is opened', async () => {
    const { fixture, el, phaseCalls } = await render('dotnet-fullstack');
    expect(phaseCalls).toEqual([1]);
    expect(el.textContent).toContain('Video aaaaaaaaaaa');
    expect(el.textContent).not.toContain('Video bbbbbbbbbbb');
    el.querySelectorAll<HTMLButtonElement>('.phase-head')[1].click();
    await settle(fixture);
    expect(phaseCalls).toEqual([1, 2]);
    expect(el.textContent).toContain('Video bbbbbbbbbbb');
  });

  it('shows three videos per topic, then the rest on "Show more"', async () => {
    const many: VideoLibrary = { ...library, phases: [{ ...library.phases[0], topics: [{ ...library.phases[0].topics[0],
      videos: ['a', 'b', 'c', 'd', 'e'].map(c => video(c.repeat(11))) }] }] };
    const { fixture, el } = await render('dotnet-fullstack', many);
    expect(el.querySelectorAll('app-video-card').length).toBe(3);
    button(el, 'Show 2 more').click();
    fixture.detectChanges();
    expect(el.querySelectorAll('app-video-card').length).toBe(5);
    button(el, 'Show fewer').click();
    fixture.detectChanges();
    expect(el.querySelectorAll('app-video-card').length).toBe(3);
  });

  it('in Arabic, shows Arabic videos first and keeps English ones behind a button', async () => {
    localStorage.removeItem('devpath.videos.showEnglish');
    const mixed: VideoLibrary = { ...library, phases: [{ ...library.phases[0], topics: [
      { ...library.phases[0].topics[0], videos: [video('eeeeeeeeeee'), video('fffffffffff', 'Arabic')] },
      { ...library.phases[0].topics[0], id: 11, titleEn: 'English only', titleAr: 'English only', videos: [video('ggggggggggg')] },
    ] }] };
    try {
      const { fixture, el } = await render('dotnet-fullstack', mixed, 'ar');
      const ids = () => [...el.querySelectorAll('app-video-card .video-title')].map(t => t.textContent?.trim());
      expect(ids()).toEqual(['Video fffffffffff']);
      expect(el.textContent).toContain('لا يوجد فيديو عربي لهذا الموضوع بعد.');
      button(el, 'اعرض الفيديوهات الإنجليزية: 1').click();
      fixture.detectChanges();
      expect(ids()).toEqual(['Video fffffffffff', 'Video eeeeeeeeeee']);
      const all = el.querySelector<HTMLInputElement>('.toolbar input[type=checkbox]:not(:first-of-type), .toolbar label:last-of-type input')!;
      all.click();
      fixture.detectChanges();
      expect(ids()).toEqual(['Video fffffffffff', 'Video eeeeeeeeeee', 'Video ggggggggggg']);
      expect(localStorage.getItem('devpath.videos.showEnglish')).toBe('1');
    } finally {
      localStorage.removeItem('devpath.videos.showEnglish');
      TestBed.inject(I18nService).lang.set('en');
    }
  });
});
