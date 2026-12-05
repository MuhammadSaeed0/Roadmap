import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { TrackStore } from '../../core/track.service';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { ScreenSize } from '../../core/screen';
import { ApiError } from '../../core/api-error';
import { I18nService } from '../../core/i18n/i18n.service';
import '../../core/i18n/workspace-strings';
import { LocalizePipe, TranslatePipe } from '../../core/i18n/pipes';
import { createLoader } from '../../core/loader';
import { SKILLS, SavedVideo, SkillArea, TopicVideo, Track, VideoLibraryTopic, VideoOutline } from '../../core/models';
import { ToastService } from '../../core/ui-services';
import { VideoLanguageFilter, VideoLanguageService, provideVideoLanguage } from '../../core/video-language';
import { embedUrl, watchUrl } from '../../core/youtube';
import { IconComponent } from '../../shared/icon.component';
import { EmptyStateComponent, ErrorStateComponent, PageHeaderComponent, SkeletonComponent } from '../../shared/ui.components';
import { VideoCardComponent } from '../../shared/video-card.component';

type Tab = 'all' | 'saved';
type Flags = { isWatched: boolean; isBookmarked: boolean };
type OutlinePhase = VideoOutline['phases'][number];
/** A phase with its number inside its own roadmap (every roadmap starts at Phase 1). */
export type NumberedPhase<P = OutlinePhase> = P & { number: number };
/** The phases shown under one roadmap heading; track is null for phases no roadmap holds. */
export interface RoadmapSection<P = OutlinePhase> { track: Track | null; phases: NumberedPhase<P>[]; }

/** Each topic shows this many videos until "Show more". */
export const VIDEOS_PER_TOPIC = 3;
const SHOW_ENGLISH_KEY = 'devpath.videos.showEnglish';

/** One topic as the page draws it. */
interface TopicView {
  id: number; slug: string; titleEn: string; titleAr: string; skill: SkillArea;
  /** The videos drawn now (at most VIDEOS_PER_TOPIC until the topic is expanded). */
  shown: TopicVideo[];
  /** How many more "Show more" would add. */
  more: number;
  /** English videos kept behind the "Show English videos" button (Arabic interface only). */
  hiddenEnglish: number;
  expanded: boolean;
}

/**
 * Groups the library's phases by roadmap. One roadmap: only its phases, numbered by their position in it. Every
 * roadmap (slug ''): a section per roadmap in roadmap order, each numbered from 1; a phase two roadmaps share is shown
 * once, under the first roadmap that holds it (keeping its number there).
 */
export function roadmapSections<P extends { id: number; order: number }>(phases: P[], tracks: Track[], slug: string): RoadmapSection<P>[] {
  const byId = new Map(phases.map(p => [p.id, p]));
  const numbered = (t: Track): NumberedPhase<P>[] => t.phaseIds
    .map((id, i) => ({ phase: byId.get(id), number: i + 1 }))
    .filter((x): x is { phase: P; number: number } => !!x.phase)
    .map(x => ({ ...x.phase, number: x.number }));
  if (slug) {
    const track = tracks.find(t => t.slug === slug);
    return track ? [{ track, phases: numbered(track) }] : [];
  }
  const shown = new Set<number>();
  const sections: RoadmapSection<P>[] = [];
  for (const track of tracks) {
    const list = numbered(track).filter(p => !shown.has(p.id));
    list.forEach(p => shown.add(p.id));
    if (list.length) sections.push({ track, phases: list });
  }
  const rest = phases.filter(p => !shown.has(p.id)).map(p => ({ ...p, number: p.order }));
  if (rest.length) sections.push({ track: null, phases: rest });
  return sections;
}

/** Every hand-picked video of the roadmap, by phase and topic, in Arabic and English, plus the videos you saved. */
@Component({
  selector: 'app-video-library-page',
  providers: [provideVideoLanguage('library')],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, IconComponent, TranslatePipe, LocalizePipe, PageHeaderComponent, SkeletonComponent,
    ErrorStateComponent, EmptyStateComponent, VideoCardComponent],
  template: `
    <app-page-header [title]="'videoLibrary.title' | t" [subtitle]="'videoLibrary.subtitle' | t">
      @if (tab() === 'all' && outline.value()) {
        <div class="row-gap">
          <button type="button" class="btn btn-secondary btn-sm" (click)="setAll(true)">{{ 'roadmap.expandAll' | t }}</button>
          <button type="button" class="btn btn-ghost btn-sm" (click)="setAll(false)">{{ 'roadmap.collapseAll' | t }}</button>
        </div>
      }
    </app-page-header>
    @if (tracks.tracks().length > 1) {
      <div class="segmented roadmap-filter" role="radiogroup" [attr.aria-label]="'tracks.scopeLabel' | t">
        <button type="button" role="radio" [class.active]="roadmap() === ''" [attr.aria-checked]="roadmap() === ''" (click)="setRoadmap('')">
          <app-icon name="layers" [size]="15" /> {{ 'tracks.scopeAll' | t }}</button>
        @for (t of tracks.tracks(); track t.slug) {
          <button type="button" role="radio" [class.active]="roadmap() === t.slug" [attr.aria-checked]="roadmap() === t.slug" (click)="setRoadmap(t.slug)">
            <app-icon [name]="t.icon" [size]="15" /> {{ t | loc: 'title' }}</button>
        }
      </div>
    }

    @if (outline.initialLoading()) {
      <div class="card"><app-skeleton [rows]="6" /></div>
    } @else if (outline.error()) {
      <app-error-state [error]="outline.error()" (retry)="outline.reload()" />
    } @else if (outline.value()) {
      <div class="grid grid-3 stat-cards" data-tour="videos-stats">
        <div class="card stat-card"><span class="stat-label">{{ 'videos.language.Arabic' | t }}</span><span class="stat-value">{{ counts().arabic }}</span></div>
        <div class="card stat-card"><span class="stat-label">{{ 'videos.language.English' | t }}</span><span class="stat-value">{{ counts().english }}</span></div>
        <div class="card stat-card"><span class="stat-label">{{ 'videoLibrary.watched' | t }}</span><span class="stat-value">{{ counts().watched }}</span></div>
      </div>

      <div class="tabs video-tabs" role="tablist" [attr.aria-label]="'videoLibrary.tabs' | t">
        <button type="button" role="tab" id="vtab-all" aria-controls="vpanel" [attr.aria-selected]="tab() === 'all'" [class.active]="tab() === 'all'"
                (click)="setTab('all')">{{ 'videoLibrary.tabAll' | t }}</button>
        <button type="button" role="tab" id="vtab-saved" aria-controls="vpanel" [attr.aria-selected]="tab() === 'saved'" [class.active]="tab() === 'saved'"
                (click)="setTab('saved')">
          <app-icon name="bookmark" [size]="15" /> {{ 'videoLibrary.tabSaved' | t }}
          @if (saved.value(); as list) { <span class="tab-count">{{ list.length }}</span> }
        </button>
      </div>

      <div id="vpanel" role="tabpanel" [attr.aria-labelledby]="tab() === 'all' ? 'vtab-all' : 'vtab-saved'">
      <div class="toolbar" data-tour="videos-filters">
        <div class="segmented" role="radiogroup" [attr.aria-label]="'videos.languageFilter' | t">
          @for (option of languageOptions; track option) {
            <button type="button" role="radio" [class.active]="languages.filter() === option" [attr.aria-checked]="languages.filter() === option"
                    (click)="languages.set(option)">{{ ('videos.language.' + option) | t }}</button>
          }
        </div>
        <label class="sr-only" for="vl-search">{{ 'videoLibrary.search' | t }}</label>
        <input id="vl-search" class="input input-sm" type="search" [ngModel]="search()" (ngModelChange)="search.set($event)" [placeholder]="'videoLibrary.search' | t">
        <label class="check-label small"><input type="checkbox" [ngModel]="unwatchedOnly()" (ngModelChange)="unwatchedOnly.set($event)"> {{ 'videoLibrary.unwatchedOnly' | t }}</label>
        @if (gateEnglish() || showEnglish()) {
          <label class="check-label small"><input type="checkbox" [ngModel]="showEnglish()" (ngModelChange)="setShowEnglish($event)">
            {{ 'videoLibrary.showEnglish' | t: { n: counts().english } }}</label>
        }
      </div>
      @if (searching()) { <p class="muted small" role="status">{{ 'videoLibrary.searching' | t }}</p> }

      @if (skills().length > 1) {
        <div class="chip-rail chip-wrap" role="group" [attr.aria-label]="'library.allSkills' | t">
          <button type="button" class="chip chip-btn" [class.active]="skill() === ''" [attr.aria-pressed]="skill() === ''" (click)="skill.set('')">{{ 'library.allSkills' | t }}</button>
          @for (s of skills(); track s) {
            <button type="button" class="chip chip-btn" [class.active]="skill() === s" [attr.aria-pressed]="skill() === s" (click)="skill.set(s)">{{ 'skills.' + s | t }}</button>
          }
        </div>
      }

      @if (playing(); as p) {
        <div class="video-player card">
          <div class="video-frame">
            <iframe [src]="playerUrl()" [title]="'videos.playerTitle' | t: { title: p.title }" loading="lazy"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>
          </div>
          <div class="video-player-bar">
            <div class="grow"><p class="video-player-title">{{ p.title }}</p><p class="muted small">{{ p.channelTitle }}</p></div>
            <a [href]="watch(p.videoId)" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm"><app-icon name="external" [size]="14" /> {{ 'videos.openOnYoutube' | t }}</a>
            <button type="button" class="icon-btn" (click)="playing.set(null)" [attr.aria-label]="'videos.close' | t"><app-icon name="x" /></button>
          </div>
        </div>
      }

      @if (tab() === 'all') {
        @if (phases().length === 0) {
          <app-empty-state icon="video" [title]="'videoLibrary.empty' | t" />
        }
        @for (section of sections(); track section.track?.slug ?? '') {
        @if (roadmap() === '' && section.track) {
          <h2 class="roadmap-heading"><app-icon [name]="section.track.icon" [size]="18" /> {{ section.track | loc: 'title' }}</h2>
        }
        <ol class="timeline" role="list">
          @for (phase of section.phases; track phase.id) {
            <li class="phase card" data-tour="videos-phase">
              <button type="button" class="phase-head" (click)="toggle(phase.id)" [attr.aria-expanded]="isOpen(phase.id)"
                      [attr.aria-controls]="'vphase-' + phase.id">
                <span class="phase-num" aria-hidden="true">{{ phase.number }}</span>
                <span class="phase-info">
                  <span class="phase-eyebrow">{{ 'roadmap.phase' | t: { n: phase.number } }}</span>
                  <span class="phase-title">{{ phase | loc: 'title' }}</span>
                </span>
                <span class="phase-stats"><span class="small">{{ 'videoLibrary.count' | t: { n: phase.count } }}</span></span>
                <app-icon name="chevron-down" class="chev" [class.open]="isOpen(phase.id)" />
              </button>
              @if (isOpen(phase.id)) {
                <div class="phase-body" [id]="'vphase-' + phase.id">
                  @if (phase.state === 'loading') {
                    <app-skeleton [rows]="3" />
                  } @else if (phase.state === 'error') {
                    <div class="row-gap"><span class="muted small">{{ 'videoLibrary.phaseError' | t }}</span>
                      <button type="button" class="btn btn-secondary btn-sm" (click)="loadPhase(phase.id, true)">{{ 'apiBanner.retry' | t }}</button></div>
                  }
                  @for (topic of phase.topics; track topic.id; let ti = $index) {
                    <section class="video-topic" [attr.aria-labelledby]="'vt-' + topic.id">
                      <h3 [id]="'vt-' + topic.id"><a [routerLink]="['/topics', topic.id]" [fragment]="'videos'">{{ topic | loc: 'title' }}</a>
                        <span class="chip chip-sm chip-ghost">{{ 'skills.' + topic.skill | t }}</span>
                        @if (screen.compact() && !query()) {
                          <button type="button" class="btn btn-ghost btn-sm topic-fold" [attr.aria-expanded]="isTopicOpen(topic.id, ti)"
                                  [attr.aria-controls]="'vtb-' + topic.id" (click)="toggleTopic(topic.id, ti)">
                            {{ 'videoLibrary.count' | t: { n: topic.shown.length + topic.more } }}
                            <app-icon name="chevron-down" [size]="16" class="chev" [class.open]="isTopicOpen(topic.id, ti)" />
                          </button>
                        }</h3>
                      <div [id]="'vtb-' + topic.id" [hidden]="!isTopicOpen(topic.id, ti)">
                      @if (topic.shown.length === 0 && topic.hiddenEnglish > 0) {
                        <p class="muted small">{{ 'videoLibrary.noArabic' | t }}</p>
                      }
                      <ul class="video-grid" role="list">
                        @for (video of topic.shown; track video.videoId) {
                          <li>
                            <app-video-card [video]="video" [playing]="playing()?.videoId === video.videoId" [busy]="busy() === video.videoId" [removable]="false"
                                            (play)="playing.set(video)" (toggle)="setFlag(topic.id, video, $event)" />
                          </li>
                        }
                      </ul>
                      @if (topic.more > 0 || topic.expanded || topic.hiddenEnglish > 0) {
                        <div class="topic-more">
                          @if (topic.more > 0) {
                            <button type="button" class="btn btn-secondary btn-sm" (click)="expand(topic.id, true)">{{ 'videoLibrary.showMore' | t: { n: topic.more } }}</button>
                          } @else if (topic.expanded) {
                            <button type="button" class="btn btn-ghost btn-sm" (click)="expand(topic.id, false)">{{ 'videoLibrary.showLess' | t }}</button>
                          }
                          @if (topic.hiddenEnglish > 0) {
                            <button type="button" class="btn btn-ghost btn-sm" (click)="showEnglishFor(topic.id)">{{ 'videoLibrary.showEnglishHere' | t: { n: topic.hiddenEnglish } }}</button>
                          }
                        </div>
                      }
                      </div>
                    </section>
                  }
                </div>
              }
            </li>
          }
        </ol>
        }
      } @else {
        @if (saved.initialLoading()) {
          <div class="card"><app-skeleton [rows]="3" /></div>
        } @else if (saved.error()) {
          <app-error-state [error]="saved.error()" (retry)="saved.reload()" />
        } @else if ((saved.value() ?? []).length === 0) {
          <app-empty-state icon="bookmark" [title]="'videoLibrary.savedEmpty' | t" [message]="'videoLibrary.savedEmptyHint' | t" />
        } @else if (savedShown().length === 0) {
          <app-empty-state icon="bookmark" [title]="'videoLibrary.savedNoMatch' | t" />
        } @else {
          <ul class="video-grid saved-grid" role="list">
            @for (item of savedShown(); track item.video.videoId) {
              <li class="saved-item">
                <app-video-card [video]="item.video" [playing]="playing()?.videoId === item.video.videoId" [busy]="busy() === item.video.videoId" [removable]="false"
                                (play)="playing.set(item.video)" (toggle)="setFlag(item.topicId, item.video, $event)" />
                <a class="saved-from small" [routerLink]="['/topics', item.topicId]" [fragment]="'videos'">
                  {{ 'videoLibrary.savedFrom' | t: { topic: (item | loc: 'topicTitle') } }}
                </a>
              </li>
            }
          </ul>
        }
      }
      </div>
    }
  `,
  styles: `
    .roadmap-filter { flex-wrap: wrap; margin: 0 0 16px; }
    /* Skills wrap onto more rows instead of scrolling past the page edge. */
    .chip-wrap { flex-wrap: wrap; overflow-x: visible; }
    .chip-wrap .chip { flex: none; max-width: 100%; }
    .roadmap-heading { display: flex; align-items: center; gap: 8px; font-size: 1.05rem; margin: 20px 0 10px; }
    .topic-more { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
    .topic-more .btn { min-height: 44px; }
  `,
})
export default class VideoLibraryPage {
  private readonly api = inject(ApiService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly toast = inject(ToastService);
  private readonly i18n = inject(I18nService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly languages = inject(VideoLanguageService);

  protected readonly languageOptions: VideoLanguageFilter[] = ['all', 'Arabic', 'English'];
  protected readonly tracks = inject(TrackStore);
  /**
   * Every roadmap's phases and topics with their video counts, but no videos (a few KB). A phase's videos are loaded
   * when it is opened (phaseVideos); a search asks the server. The roadmap list loads alongside, so the page never
   * shows every roadmap first and then jumps to the learner's own.
   */
  protected readonly outline = createLoader(() => Promise.all([this.api.videoOutline(true), this.tracks.load()]).then(([o]) => o));
  /** The videos of each phase loaded so far, by phase id. */
  private readonly phaseVideos = signal(new Map<number, VideoLibraryTopic[]>());
  private readonly phaseState = signal(new Map<number, 'loading' | 'error'>());
  /** The roadmap picked by hand: '' for every roadmap; null until then, which means the learner's own roadmap. */
  private readonly picked = signal<string | null>(null);
  protected readonly roadmap = computed(() => {
    const picked = this.picked();
    if (picked !== null) return picked;
    return this.tracks.tracks().length > 1 ? this.tracks.activeSlug() ?? '' : '';
  });
  /** The roadmap's phases, numbered inside each roadmap. */
  private readonly scoped = computed(() => roadmapSections(this.outline.value()?.phases ?? [], this.tracks.tracks(), this.roadmap()));
  /** Topics of the chosen roadmap, for the saved list. */
  private readonly scopedTopics = computed(() => new Set(this.scoped().flatMap(s => s.phases.flatMap(p => p.topics.map(t => t.id)))));
  /** Only the skills that have videos in the chosen roadmap, in the usual skill order. */
  protected readonly skills = computed(() => {
    const present = new Set(this.scoped().flatMap(s => s.phases.flatMap(p => p.topics.map(t => t.skill))));
    return SKILLS.filter(s => present.has(s));
  });
  protected readonly counts = computed(() => {
    const topics = this.scoped().flatMap(s => s.phases.flatMap(p => p.topics));
    return {
      arabic: topics.reduce((n, t) => n + t.arabic, 0),
      english: topics.reduce((n, t) => n + t.english, 0),
      watched: topics.reduce((n, t) => n + t.watched, 0),
    };
  });
  protected readonly saved = createLoader(() => this.api.savedVideos());
  /** The open list is in the URL (?tab=saved), so it survives a refresh and can be linked to. */
  protected readonly tab = signal<Tab>(this.route.snapshot.queryParamMap.get('tab') === 'saved' ? 'saved' : 'all');
  protected readonly search = signal('');
  protected readonly skill = signal<SkillArea | ''>('');
  protected readonly unwatchedOnly = signal(false);
  protected readonly playing = signal<TopicVideo | null>(null);
  protected readonly busy = signal<string | null>(null);
  /** Phases the learner opened or closed by hand. */
  private readonly toggled = signal(new Map<number, boolean>());
  /** Topics showing all their videos, and topics whose English videos were opened one by one. */
  private readonly expanded = signal(new Set<number>());
  protected readonly screen = inject(ScreenSize);
  private readonly topicToggled = signal<ReadonlyMap<number, boolean>>(new Map());
  private readonly englishTopics = signal(new Set<number>());
  /** Arabic interface: English videos are shown too (remembered in this browser). */
  protected readonly showEnglish = signal(readFlag(SHOW_ENGLISH_KEY));
  /** In the Arabic interface, with both languages chosen, English videos wait behind a button. */
  protected readonly gateEnglish = computed(() => this.i18n.lang() === 'ar' && this.languages.filter() === 'all' && !this.showEnglish());

  /** The search sent to the server (300 ms after typing stops) and what it found, by topic id. */
  protected readonly query = signal('');
  private readonly found = signal<Map<number, TopicVideo[]> | null>(null);
  protected readonly searching = signal(false);
  private searchTimer: ReturnType<typeof setTimeout> | undefined;
  private searchRequest = 0;

  protected readonly watch = watchUrl;
  /** Only built from a video id the API validated, so trusting it as a resource URL is safe. */
  protected readonly playerUrl = computed<SafeResourceUrl | null>(() => {
    const video = this.playing();
    return video ? this.sanitizer.bypassSecurityTrustResourceUrl(embedUrl(video.videoId)) : null;
  });

  constructor() {
    // Typing waits 300 ms, then the server searches every phase at once.
    effect(() => {
      const q = this.search().trim();
      clearTimeout(this.searchTimer);
      this.searchTimer = setTimeout(() => this.query.set(q), q ? 300 : 0);
    });
    effect(() => {
      const q = this.query();
      untracked(() => void this.runSearch(q));
    });
    // An opened phase loads its videos (not while searching: the search brings its own).
    effect(() => {
      if (this.query()) return;
      const open = this.phases().filter(p => this.isOpen(p.id)).map(p => p.id);
      untracked(() => open.forEach(id => void this.loadPhase(id)));
    });
    inject(DestroyRef).onDestroy(() => clearTimeout(this.searchTimer));
  }

  private async runSearch(q: string): Promise<void> {
    const request = ++this.searchRequest;
    if (!q) { this.found.set(null); this.searching.set(false); return; }
    this.searching.set(true);
    try {
      const phases = await this.api.videoSearch(q, true);
      if (request !== this.searchRequest) return;
      this.found.set(new Map(phases.flatMap(p => p.topics.map(t => [t.id, t.videos] as const))));
    } catch (e) {
      if (request === this.searchRequest) this.toast.error(this.i18n.errorMessage(ApiError.from(e)));
    } finally {
      if (request === this.searchRequest) this.searching.set(false);
    }
  }

  /** Loads a phase's videos once (again with force, after an error). */
  async loadPhase(id: number, force = false): Promise<void> {
    if (this.phaseVideos().has(id) || (!force && this.phaseState().has(id))) return;
    this.phaseState.update(m => new Map(m).set(id, 'loading'));
    try {
      const topics = await this.api.videoPhase(id, true);
      this.phaseVideos.update(m => new Map(m).set(id, topics));
      this.phaseState.update(m => { const n = new Map(m); n.delete(id); return n; });
    } catch {
      this.phaseState.update(m => new Map(m).set(id, 'error'));
    }
  }

  private watchedOk(video: TopicVideo): boolean {
    return !this.unwatchedOnly() || !video.isWatched;
  }

  /** One topic's videos as drawn: language order and filter, the English gate, then the first three unless expanded. */
  private topicView(t: VideoOutline['phases'][number]['topics'][number], videos: TopicVideo[]): TopicView {
    const ordered = this.languages.apply(videos).filter(v => this.watchedOk(v));
    const gate = this.gateEnglish() && !this.englishTopics().has(t.id);
    const visible = gate ? ordered.filter(v => v.language !== 'English') : ordered;
    const expanded = this.expanded().has(t.id);
    const shown = expanded ? visible : visible.slice(0, VIDEOS_PER_TOPIC);
    return { id: t.id, slug: t.slug, titleEn: t.titleEn, titleAr: t.titleAr, skill: t.skill, shown, expanded,
      more: visible.length - shown.length, hiddenEnglish: ordered.length - visible.length };
  }

  /** How many videos a topic offers under the language choice, from the outline's counts (before its videos load). */
  private outlineCount(t: { arabic: number; english: number; watched: number }): number {
    const filter = this.languages.filter();
    const total = filter === 'Arabic' ? t.arabic : filter === 'English' ? t.english : t.arabic + t.english;
    return this.unwatchedOnly() ? Math.max(0, total - t.watched) : total;
  }

  /** The chosen roadmap's sections with search, skill, language and watched filters applied. */
  protected readonly sections = computed(() => {
    const found = this.found();
    const skill = this.skill();
    const loaded = this.phaseVideos();
    const states = this.phaseState();
    return this.scoped().map(section => ({ ...section, phases: section.phases.map(phase => {
      const outlineTopics = phase.topics.filter(t => !skill || t.skill === skill);
      if (found) {
        const topics = outlineTopics.filter(t => found.has(t.id)).map(t => this.topicView(t, found.get(t.id)!))
          .filter(t => t.shown.length + t.hiddenEnglish > 0);
        return { ...phase, topics, state: 'ready' as const, count: topics.reduce((n, t) => n + t.shown.length + t.more, 0) };
      }
      const videos = loaded.get(phase.id);
      if (!videos) {
        // Not loaded yet: headings and counts come from the outline.
        const count = outlineTopics.reduce((n, t) => n + this.outlineCount(t), 0);
        return { ...phase, topics: [] as TopicView[], state: states.get(phase.id) ?? 'loading', count, empty: count === 0 };
      }
      const byId = new Map(videos.map(t => [t.id, t.videos]));
      const topics = outlineTopics.map(t => this.topicView(t, byId.get(t.id) ?? [])).filter(t => t.shown.length + t.hiddenEnglish > 0);
      return { ...phase, topics, state: 'ready' as const, count: topics.reduce((n, t) => n + t.shown.length + t.more, 0) };
    }).filter(p => ('empty' in p ? !p.empty : p.topics.length > 0)) })).filter(s => s.phases.length > 0);
  });
  protected readonly phases = computed(() => this.sections().flatMap(s => s.phases));

  protected readonly savedShown = computed<SavedVideo[]>(() => {
    const q = this.search().trim().toLowerCase();
    const topics = this.scopedTopics();
    const list = (this.saved.value() ?? []).filter(s => (!this.skill() || s.skill === this.skill()) && (!this.outline.value() || topics.has(s.topicId)));
    const byLanguage = new Set(this.languages.apply(list.map(s => s.video)));
    return list.filter(s => byLanguage.has(s.video) && this.watchedOk(s.video)
      && (!q || s.topicTitleEn.toLowerCase().includes(q) || s.topicTitleAr.includes(q)
        || s.video.title.toLowerCase().includes(q) || s.video.channelTitle.toLowerCase().includes(q)));
  });

  /** A phase is open when the learner opened it; untouched phases are open while searching, otherwise only the first one. */
  protected isOpen(id: number): boolean {
    return this.toggled().get(id) ?? (!!this.query() || id === this.phases()[0]?.id);
  }

  /**
   * On a phone a phase's topics fold too (the first phase alone is thousands of pixels tall): the first topic is open,
   * the others show their name and how many videos they have. While searching, and on wider screens, all are open.
   */
  protected isTopicOpen(topicId: number, index: number): boolean {
    if (!this.screen.compact() || this.query()) return true;
    return this.topicToggled().get(topicId) ?? index === 0;
  }

  protected toggleTopic(topicId: number, index: number): void {
    const open = !this.isTopicOpen(topicId, index);
    this.topicToggled.update(m => new Map(m).set(topicId, open));
  }

  protected toggle(id: number): void {
    const open = !this.isOpen(id);
    this.toggled.update(m => new Map(m).set(id, open));
  }

  protected setAll(open: boolean): void {
    this.toggled.set(new Map(this.scoped().flatMap(s => s.phases).map(p => [p.id, open])));
  }

  protected expand(topicId: number, open: boolean): void {
    this.expanded.update(s => { const n = new Set(s); if (open) n.add(topicId); else n.delete(topicId); return n; });
  }

  protected showEnglishFor(topicId: number): void {
    this.englishTopics.update(s => new Set(s).add(topicId));
  }

  protected setShowEnglish(on: boolean): void {
    this.showEnglish.set(on);
    try { localStorage.setItem(SHOW_ENGLISH_KEY, on ? '1' : '0'); } catch { /* not remembered */ }
  }

  /** Switches the roadmap; a skill that this roadmap has no videos for is cleared so it can't hide everything. */
  protected setRoadmap(slug: string): void {
    this.picked.set(slug);
    if (this.skill() && !this.skills().includes(this.skill() as SkillArea)) this.skill.set('');
  }

  protected setTab(tab: Tab): void {
    this.tab.set(tab);
    if (tab === 'saved') void this.saved.reload();
    void this.router.navigate([], { relativeTo: this.route, queryParams: { tab: tab === 'saved' ? 'saved' : null }, replaceUrl: true });
  }

  /** Watched/saved from any list; the loaded phases, the search results, the counters and the saved list are kept in step. */
  protected async setFlag(topicId: number, video: TopicVideo, flag: keyof Flags): Promise<void> {
    const next: Flags = { isWatched: video.isWatched, isBookmarked: video.isBookmarked, [flag]: !video[flag] };
    this.busy.set(video.videoId);
    try {
      await this.api.setVideoProgress(topicId, video.videoId, next);
      const patch = (videos: TopicVideo[]) => videos.map(v => (v.videoId === video.videoId ? { ...v, ...next } : v));
      this.phaseVideos.update(m => new Map([...m].map(([id, topics]) => [id, topics.map(t => ({ ...t, videos: patch(t.videos) }))])));
      this.found.update(m => (m ? new Map([...m].map(([id, videos]) => [id, patch(videos)])) : m));
      if (flag === 'isWatched' && this.outline.value()) {
        const step = next.isWatched ? 1 : -1;
        this.outline.update(o => ({
          ...o,
          watchedCount: o.watchedCount + step,
          phases: o.phases.map(p => ({ ...p, topics: p.topics.map(t => (t.id === topicId ? { ...t, watched: Math.max(0, t.watched + step) } : t)) })),
        }));
      }
      if (!next.isBookmarked) {
        if (this.saved.value()) this.saved.update(list => list.filter(s => s.video.videoId !== video.videoId));
      } else if (flag === 'isBookmarked') {
        void this.saved.reload();
      } else if (this.saved.value()) {
        this.saved.update(list => list.map(s => (s.video.videoId === video.videoId ? { ...s, video: { ...s.video, ...next } } : s)));
      }
    } catch (e) {
      this.toast.error(this.i18n.errorMessage(ApiError.from(e)));
    } finally {
      this.busy.set(null);
    }
  }
}

function readFlag(key: string): boolean {
  try { return localStorage.getItem(key) === '1'; } catch { return false; }
}
