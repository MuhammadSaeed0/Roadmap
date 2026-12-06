import { RoadmapScopeComponent } from '../../shared/roadmap-scope.component';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { ApiError } from '../../core/api-error';
import { I18nService } from '../../core/i18n/i18n.service';
import { LocalizePipe, TranslatePipe } from '../../core/i18n/pipes';
import { createLoader } from '../../core/loader';
import { Difficulty, INTERVIEW_CATEGORIES, InterviewCategory, InterviewQuestion, InterviewRating, InterviewTopicOption } from '../../core/models';
import { ToastService } from '../../core/ui-services';
import { CodeBlockComponent } from '../../shared/code-block.component';
import { IconComponent } from '../../shared/icon.component';
import { InterviewEnglishComponent } from './interview-english.component';
import { MockInterviewComponent } from './mock-interview.component';
import { EmptyStateComponent, ErrorStateComponent, PageHeaderComponent, ProgressBarComponent, SkeletonComponent } from '../../shared/ui.components';

type Mode = 'study' | 'practice' | 'mock' | 'english';

/** Questions per request. The page used to download all of them (~950, about 1.3 MB) at once. */
export const PAGE_SIZE = 20;
/** How long the search waits after the last key before asking the server. */
const SEARCH_DELAY_MS = 300;

@Component({
  selector: 'app-interviews-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RoadmapScopeComponent, RouterLink, IconComponent, TranslatePipe, LocalizePipe, CodeBlockComponent, PageHeaderComponent,
    ProgressBarComponent, SkeletonComponent, ErrorStateComponent, EmptyStateComponent, MockInterviewComponent, InterviewEnglishComponent],
  templateUrl: './interviews.page.html',
})
export default class InterviewsPage {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  protected readonly i18n = inject(I18nService);
  private readonly toast = inject(ToastService);

  protected readonly categories = INTERVIEW_CATEGORIES;
  protected readonly ratings: InterviewRating[] = ['NeedReview', 'Partial', 'Confident'];
  protected readonly difficulties: Difficulty[] = ['Beginner', 'Intermediate', 'Advanced'];
  private readonly query = this.route.snapshot.queryParamMap;

  protected readonly mode = signal<Mode>(readMode(this.query.get('mode')));
  protected readonly category = signal<InterviewCategory | ''>((this.query.get('category') ?? '') as InterviewCategory | '');
  /** The "From the market" chip (?market=1): only questions people were really asked, as confirmed by an administrator. */
  protected readonly market = signal(this.query.get('market') === '1');
  protected readonly rating = signal<string>('');
  protected readonly difficulty = signal<Difficulty | ''>('');
  /** Topic filter (?topic=<id>); 0 means every topic. */
  protected readonly topic = signal(Number(this.query.get('topic')) || 0);
  /** What is typed in the search box, and the term sent to the server once typing pauses. */
  protected readonly search = signal('');
  private readonly term = signal('');
  private searchTimer: ReturnType<typeof setTimeout> | null = null;
  protected readonly revealed = signal(new Set<number>());
  protected readonly index = signal(0);
  protected readonly busy = signal(false);

  /** Show every roadmap's content instead of the learner's roadmap only. */
  protected readonly everyRoadmap = signal(false);
  /** The category counters (for example C# 1/52): a small response of their own. */
  protected readonly counts = createLoader(() => this.api.interviewCounts(this.everyRoadmap()));
  /** How many approved interview experiences asked each question (confirmed pairs only), by question id. */
  private readonly experienceCounts = createLoader(() => this.api.experienceQuestionCounts());
  protected readonly askedIn = computed(() => new Map((this.experienceCounts.value() ?? []).map(c => [c.questionId, c.count])));

  /** The questions loaded so far for the current filters, a page at a time. */
  protected readonly items = signal<InterviewQuestion[]>([]);
  /** How many questions match the current filters on the server. */
  protected readonly total = signal(0);
  private readonly pagesLoaded = signal(0);
  private readonly topicOptions = signal<InterviewTopicOption[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal<ApiError | null>(null);
  /** The first page for the current filters has arrived. */
  protected readonly ready = signal(false);
  private request = 0;

  /** A question opened from a link (?question=<id>, from a topic page or the search), shown first and open. */
  protected readonly pinned = signal<InterviewQuestion | null>(null);

  /** The mock interview chooses from a brief list (id, category, level) and then reads only the questions it picked. */
  protected readonly briefs = createLoader(() => this.api.interviewBriefs(this.everyRoadmap()), { immediate: false });

  /** The topic filter's choices, in alphabetical order. */
  protected readonly topics = computed(() => [...this.topicOptions()]
    .sort((a, b) => this.i18n.pick(a.titleEn, a.titleAr).localeCompare(this.i18n.pick(b.titleEn, b.titleAr), this.i18n.lang())));
  /** Study mode: the linked question first, then the loaded page(s). */
  protected readonly visible = computed(() => {
    const pinned = this.pinned();
    return pinned ? [pinned, ...this.items().filter(q => q.id !== pinned.id)] : this.items();
  });
  protected readonly hasMore = computed(() => this.items().length < this.total());
  protected readonly current = computed<InterviewQuestion | undefined>(() => this.items()[this.index()]);
  protected readonly finished = computed(() => this.mode() === 'practice' && this.total() > 0 && this.index() >= this.total());

  constructor() {
    // Any filter (or the roadmap scope) changed: start again from the first page.
    effect(() => {
      const query = {
        category: this.category() || null, topicId: this.topic() || null, difficulty: this.difficulty() || null,
        rating: this.rating() || null, q: this.term() || null, all: this.everyRoadmap() || null,
        market: this.market() || null,
      };
      untracked(() => void this.load(query, true));
    });
    // Practice mode reached the end of what is loaded: fetch the next page.
    effect(() => {
      if (this.mode() === 'practice' && this.index() >= this.items().length && this.hasMore() && !this.loading() && !this.error()) {
        untracked(() => this.showMore());
      }
    });
    // The mock interview's list is fetched only when the mock interview is opened.
    effect(() => {
      if (this.mode() === 'mock' && !this.briefs.value() && !this.briefs.loading() && !this.briefs.error()) untracked(() => void this.briefs.reload());
    });
    const focus = Number(this.query.get('question')) || 0;
    if (focus) void this.openLinked(focus);
    inject(DestroyRef).onDestroy(() => { if (this.searchTimer) clearTimeout(this.searchTimer); });
  }

  private lastQuery: Record<string, string | number | boolean | null> = {};

  private async load(query: Record<string, string | number | boolean | null>, reset: boolean): Promise<void> {
    const id = ++this.request;
    if (reset) { this.lastQuery = query; this.ready.set(false); }
    const page = reset ? 1 : this.pagesLoaded() + 1;
    this.loading.set(true);
    this.error.set(null);
    try {
      const result = await this.api.interviewPage({ ...this.lastQuery, page, pageSize: PAGE_SIZE });
      if (id !== this.request) return;
      this.items.update(list => (reset ? result.items : [...list, ...result.items.filter(q => !list.some(x => x.id === q.id))]));
      this.total.set(result.totalCount);
      this.pagesLoaded.set(page);
      if (result.topics) this.topicOptions.set(result.topics);
      this.ready.set(true);
    } catch (e) {
      if (id === this.request) this.error.set(ApiError.from(e));
    } finally {
      if (id === this.request) this.loading.set(false);
    }
  }

  /** Loads the linked question on its own, opens it and brings it into view. */
  private async openLinked(id: number): Promise<void> {
    try {
      const q = await this.api.interviewQuestion(id);
      this.pinned.set(q);
      this.reveal(q.id);
      setTimeout(() => document.getElementById(`q-${q.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
    } catch { /* a missing question simply isn't pinned */ }
  }

  protected retry(): void { void this.load(this.lastQuery, this.pagesLoaded() === 0 || !this.ready()); }

  protected setMode(mode: Mode): void {
    this.mode.set(mode);
    this.index.set(0);
    this.revealed.set(new Set());
    this.syncUrl();
  }

  protected setCategory(category: InterviewCategory | ''): void {
    this.category.set(category);
    this.topic.set(0);
    this.index.set(0);
    this.syncUrl();
  }

  /** Turns the "From the market" filter on or off; it combines with the category and the other filters. */
  protected toggleMarket(): void {
    this.market.update(on => !on);
    this.topic.set(0);
    this.index.set(0);
    this.syncUrl();
  }

  protected setRating(rating: string): void {
    this.rating.set(rating);
    this.index.set(0);
  }

  /** The roadmap scope changed: the counters and the mock interview's list follow it (the questions reload by themselves). */
  protected reloadScope(): void {
    void this.counts.reload();
    if (this.briefs.value() || this.mode() === 'mock') void this.briefs.reload();
  }

  protected setDifficulty(difficulty: Difficulty | ''): void {
    this.difficulty.set(difficulty);
    this.index.set(0);
  }

  protected setTopic(id: number): void {
    this.topic.set(id);
    this.index.set(0);
    this.syncUrl();
  }

  /** A rating saved during the mock interview: keep the study and practice lists and the counters in step. */
  protected onMockRated(saved: InterviewQuestion): void {
    this.replace(saved);
    void this.counts.reload();
  }

  protected onSearch(term: string): void {
    this.search.set(term);
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => {
      this.index.set(0);
      this.term.set(term.trim());
    }, SEARCH_DELAY_MS);
  }

  protected showMore(): void {
    if (!this.loading()) void this.load(this.lastQuery, false);
  }

  protected isRevealed(id: number): boolean { return this.revealed().has(id); }

  protected reveal(id: number): void {
    this.revealed.update(s => { const n = new Set(s); n.add(id); return n; });
  }

  protected toggle(id: number): void {
    this.revealed.update(s => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  }

  /** Puts a saved copy of a question in place. The lists are not reloaded, so a rating filter doesn't drop it at once. */
  private replace(saved: InterviewQuestion): void {
    this.items.update(list => list.map(x => (x.id === saved.id ? saved : x)));
    if (this.pinned()?.id === saved.id) this.pinned.set(saved);
  }

  protected async rate(q: InterviewQuestion, rating: InterviewRating, advance: boolean): Promise<void> {
    this.busy.set(true);
    try {
      const saved = await this.api.rateQuestion(q.id, rating);
      this.replace(saved);
      void this.counts.reload();
      this.toast.success(this.i18n.t(`rating.${rating}`));
      if (advance) this.index.update(i => i + 1);
    } catch (e) {
      this.toast.error(this.i18n.errorMessage(ApiError.from(e)));
    } finally {
      this.busy.set(false);
    }
  }

  protected restart(): void {
    this.index.set(0);
    this.revealed.set(new Set());
  }

  private syncUrl(): void {
    void this.router.navigate([], {
      queryParams: {
        mode: this.mode() === 'study' ? null : this.mode(), category: this.category() || null, topic: this.topic() || null,
        market: this.market() ? 1 : null,
      },
      replaceUrl: true,
    });
  }
}

function readMode(value: string | null): Mode {
  return value === 'practice' || value === 'mock' || value === 'english' ? value : 'study';
}
