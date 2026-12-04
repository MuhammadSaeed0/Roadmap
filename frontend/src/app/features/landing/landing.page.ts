import { TrackRecommenderComponent } from '../tracks/track-recommender.component';
import { afterNextRender, ChangeDetectionStrategy, Component, DestroyRef, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DesignService } from '../../core/design/design.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { FormatNumberPipe, TranslatePipe } from '../../core/i18n/pipes';
import { SiteStatsService } from '../../core/site-stats.service';
import { IconComponent } from '../../shared/icon.component';
import { LandingVisualComponent } from './landing-visual.component';

/** Loads the Pre-Roadmap page's code; a second call is served from the module cache. */
export const loadPreRoadmap = () => import('../pre-roadmap/pre-roadmap.page');
/** The public roadmap's code, fetched when a visitor points at a link to it, so the page opens without a wait. */
export const loadPublicRoadmap = () => import('../roadmap/public-roadmap.page');

/**
 * The public front page for signed-out visitors (people arriving from a shared link). It says what DevPath is,
 * with the content's real numbers and an original drawing of the roadmap (no screenshots), and leads to sign-up.
 * Signed-in learners never see it: "/" matches the dashboard for them (see guestMatch in app.routes.ts).
 *
 * The numbers come from the database (core/site-stats.service.ts), the same ones as the meta description and the link
 * preview, and appear once: in the figures strip. The other sections describe what is inside without numbers.
 */
@Component({
  selector: 'app-landing-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TrackRecommenderComponent, RouterLink, IconComponent, TranslatePipe, FormatNumberPipe, LandingVisualComponent],
  templateUrl: './landing.page.html',
  styleUrl: './landing.page.css',
})
export default class LandingPage {
  protected readonly i18n = inject(I18nService);
  /** The site design decides the hero's visual and the order of the sections (the owner edits it in the design studio). */
  protected readonly design = inject(DesignService);

  private readonly siteStats = inject(SiteStatsService);
  /** The figures strip; empty (and hidden) until the numbers are known. */
  protected readonly facts = computed(() => {
    const s = this.siteStats.stats();
    return s ? [
      { n: s.phases, key: 'landing.facts.phases', icon: 'map' },
      { n: s.topics, key: 'landing.facts.topics', icon: 'book' },
      { n: s.videos, key: 'landing.facts.videos', icon: 'video' },
      { n: s.exercises, key: 'landing.facts.exercises', icon: 'code' },
      { n: s.challenges, key: 'landing.facts.challenges', icon: 'target' },
      { n: s.projects, key: 'landing.facts.projects', icon: 'folder' },
      { n: s.interviewQuestions, key: 'landing.facts.interviews', icon: 'chat' },
    ] : [];
  });

  /** The four steps every topic follows. */
  protected readonly steps = [
    { key: 'path', icon: 'route' },
    { key: 'learn', icon: 'video' },
    { key: 'practise', icon: 'terminal' },
    { key: 'build', icon: 'briefcase' },
  ];

  protected readonly features = [
    { icon: 'compass', key: 'preRoadmap' },
    { icon: 'map', key: 'roadmap' },
    { icon: 'globe', key: 'languages' },
    { icon: 'terminal', key: 'playground' },
    { icon: 'target', key: 'practice' },
    { icon: 'folder', key: 'projects' },
    { icon: 'chat', key: 'interviews' },
    { icon: 'award', key: 'cv' },
  ];

  protected readonly audience = [
    { key: 'student', icon: 'book' },
    { key: 'switcher', icon: 'repeat' },
    { key: 'portfolio', icon: 'briefcase' },
  ];

  /** Stops on the drawn roadmap (the technologies of the .NET roadmap, in order); the first ones are already passed. */
  protected readonly milestones = [
    { label: 'C#', x: 60, y: 330, dx: 26, anchor: 'start', done: true },
    { label: 'SQL', x: 150, y: 262, dx: 26, anchor: 'start', done: true },
    { label: 'ASP.NET Core', x: 190, y: 220, dx: 26, anchor: 'start', done: false },
    { label: 'Angular', x: 132, y: 150, dx: -26, anchor: 'end', done: false },
    { label: 'landing.artProjects', x: 230, y: 96, dx: 0, anchor: 'middle', done: false },
  ].map(m => ({ ...m, translated: m.label.startsWith('landing.'), dy: m.label.startsWith('landing.') ? -26 : 5 }));

  constructor() {
    this.siteStats.load();
    // The Pre-Roadmap guide is the page visitors open next. Fetch its code while the browser is idle after the
    // landing page has rendered, so the click doesn't wait for it (it took ~15 s on the host).
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const idle = (cb: () => void) => typeof requestIdleCallback === 'function'
        ? requestIdleCallback(cb, { timeout: 2000 })
        : setTimeout(cb, 1);
      let done = false;
      destroyRef.onDestroy(() => (done = true));
      idle(() => { if (!done) void loadPreRoadmap().catch(() => undefined); });
    });
  }

  /** Hovering or focusing the link starts the download at once, in case idle time hasn't come yet. */
  protected warmPreRoadmap(): void {
    void loadPreRoadmap().catch(() => undefined);
  }

  protected warmRoadmap(): void {
    void loadPublicRoadmap().catch(() => undefined);
  }
}
