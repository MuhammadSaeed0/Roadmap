import { RoadmapScopeComponent } from '../../shared/roadmap-scope.component';
import { ChangeDetectionStrategy, Component, computed, inject, signal, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { DurationPipe, LocalizePipe, TranslatePipe } from '../../core/i18n/pipes';
import { createLoader } from '../../core/loader';
import { DIFFICULTIES, Difficulty, EXERCISE_TYPES, ExerciseType, PracticeStatus, SKILLS, SkillArea } from '../../core/models';
import { IconComponent } from '../../shared/icon.component';
import ChallengesPage from '../challenges/challenges.page';
import { statusIcon } from '../../shared/status';
import { EmptyStateComponent, ErrorStateComponent, PageHeaderComponent, ProgressBarComponent, SkeletonComponent } from '../../shared/ui.components';

export const TYPE_ICONS: Record<ExerciseType, string> = {
  Coding: 'code', Debugging: 'bug', Scenario: 'briefcase', CodeReview: 'eye', Conceptual: 'bulb', Practical: 'settings',
  MiniProject: 'folder', FullStack: 'layers', Challenge: 'flame', CodeReading: 'book',
};

type Filters = { q: string; skill: SkillArea | ''; type: ExerciseType | ''; difficulty: Difficulty | ''; status: PracticeStatus | ''; runnable: boolean; tag: string };

import { ProjectPlacesComponent } from '../../shared/project-places.component';
@Component({
  selector: 'app-practice-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RoadmapScopeComponent, ProjectPlacesComponent, FormsModule, RouterLink, IconComponent, ChallengesPage, TranslatePipe, LocalizePipe, DurationPipe, PageHeaderComponent,
    ProgressBarComponent, SkeletonComponent, ErrorStateComponent, EmptyStateComponent],
  template: `
    <app-page-header [title]="'practice.title' | t" [subtitle]="'practice.subtitle' | t">
      <a routerLink="/playground" class="btn btn-secondary btn-sm"><app-icon name="terminal" [size]="15" /> {{ 'nav.playground' | t }}</a>
    </app-page-header>
    <app-roadmap-scope [(all)]="everyRoadmap" (changed)="data.reload()" />
    <app-project-places current="practice" />

    <div class="tabs" role="tablist" [attr.aria-label]="'practice.title' | t">
      <button type="button" role="tab" [attr.aria-selected]="current() === 'exercises'" [class.active]="current() === 'exercises'" (click)="select('exercises')">
        <app-icon name="code" [size]="15" /> {{ 'practice.tabExercises' | t }}
      </button>
      <button type="button" role="tab" [attr.aria-selected]="current() === 'challenges'" [class.active]="current() === 'challenges'" (click)="select('challenges')">
        <app-icon name="award" [size]="15" /> {{ 'practice.tabChallenges' | t }}
      </button>
    </div>

    @if (current() === 'challenges') {
      <app-challenges-page [embedded]="true" />
    } @else {
    @if (data.initialLoading()) {
      <div class="card"><app-skeleton [rows]="6" /></div>
    } @else if (data.error()) {
      <app-error-state [error]="data.error()" (retry)="data.reload()" />
    } @else if (data.value(); as overview) {
      <section class="card practice-overview" aria-labelledby="po-h" data-tour="practice-types">
        <div class="card-head">
          <h2 id="po-h" class="card-title"><app-icon name="chart" /> {{ 'practice.progressTitle' | t }}</h2>
          <span class="muted small">{{ 'practice.overall' | t: { done: overview.completed, total: overview.total, attempted: overview.attempted } }}</span>
        </div>
        <div class="skill-progress-grid">
          @for (s of overview.skills; track s.skill) {
            <button type="button" class="skill-progress" [class.selected]="filters().skill === s.skill" (click)="set('skill', filters().skill === s.skill ? '' : s.skill)"
                    [attr.aria-pressed]="filters().skill === s.skill">
              <span class="skill-progress-head"><strong>{{ 'skills.' + s.skill | t }}</strong><span class="chip chip-sm" [attr.data-difficulty]="s.level">{{ 'difficulty.' + s.level | t }}</span></span>
              <app-progress-bar [value]="s.total ? (s.completed / s.total) * 100 : 0" [small]="true" tone="success" [label]="'skills.' + s.skill | t" />
              <span class="small muted">{{ 'practice.skillLine' | t: { done: s.completed, left: s.total - s.completed } }}</span>
            </button>
          }
        </div>
      </section>

      <div class="toolbar practice-filters" data-tour="practice-filters">
        <!-- The strongest filter, first and visible: exercises whose code runs and is checked right here. -->
        <button type="button" class="btn btn-sm run-toggle" [class.btn-primary]="filters().runnable" [class.btn-secondary]="!filters().runnable"
                [attr.aria-pressed]="filters().runnable" (click)="set('runnable', !filters().runnable)">
          <app-icon name="play" [size]="14" /> {{ 'practice.runnableOnly' | t }} <span class="run-count">{{ runnableCount() }}</span>
        </button>
        <label class="sr-only" for="pr-q">{{ 'practice.search' | t }}</label>
        <input id="pr-q" class="input input-sm" type="search" [ngModel]="filters().q" (ngModelChange)="set('q', $event)" [placeholder]="'practice.search' | t">
        <label class="sr-only" for="pr-skill">{{ 'library.allSkills' | t }}</label>
        <select id="pr-skill" class="input input-sm" [ngModel]="filters().skill" (ngModelChange)="set('skill', $event)">
          <option value="">{{ 'library.allSkills' | t }}</option>
          @for (s of skills; track s) { <option [value]="s">{{ 'skills.' + s | t }}</option> }
        </select>
        <label class="sr-only" for="pr-type">{{ 'practice.allTypes' | t }}</label>
        <select id="pr-type" class="input input-sm" [ngModel]="filters().type" (ngModelChange)="set('type', $event)">
          <option value="">{{ 'practice.allTypes' | t }}</option>
          @for (t of types(); track t) { <option [value]="t">{{ 'exerciseType.' + t | t }}</option> }
        </select>
        <label class="sr-only" for="pr-diff">{{ 'practice.allDifficulties' | t }}</label>
        <select id="pr-diff" class="input input-sm" [ngModel]="filters().difficulty" (ngModelChange)="set('difficulty', $event)">
          <option value="">{{ 'practice.allDifficulties' | t }}</option>
          @for (d of difficulties; track d) { <option [value]="d">{{ 'difficulty.' + d | t }}</option> }
        </select>
        <label class="sr-only" for="pr-status">{{ 'practice.anyStatus' | t }}</label>
        <select id="pr-status" class="input input-sm" [ngModel]="filters().status" (ngModelChange)="set('status', $event)">
          <option value="">{{ 'practice.anyStatus' | t }}</option>
          @for (s of statuses; track s) { <option [value]="s">{{ 'practiceStatus.' + s | t }}</option> }
        </select>
        @if (tags().length) {
          <label class="sr-only" for="pr-tag">{{ 'practice.allTags' | t }}</label>
          <select id="pr-tag" class="input input-sm" [ngModel]="filters().tag" (ngModelChange)="set('tag', $event)">
            <option value="">{{ 'practice.allTags' | t }}</option>
            @for (g of tags(); track g) { <option [value]="g">{{ 'practice.tags.' + g | t }}</option> }
          </select>
        }
        @if (filtered()) { <button type="button" class="btn btn-ghost btn-sm" (click)="clear()">{{ 'common.clear' | t }}</button> }
      </div>
      <p class="muted small" aria-live="polite">{{ 'practice.showing' | t: { n: visible().length, total: overview.total } }}</p>

      @if (visible().length === 0) {
        <app-empty-state icon="code" [title]="'practice.empty' | t" />
      } @else {
        <!-- One collapsible list per kind of exercise. -->
        <ol class="timeline type-groups" role="list" data-tour="practice-list">
          @for (g of groups(); track g.type) {
            <li class="phase card type-group">
              <button type="button" class="phase-head" (click)="toggle(g.type)" [attr.aria-expanded]="isOpen(g.type)" [attr.aria-controls]="'ptype-' + g.type">
                <span class="phase-num" aria-hidden="true"><app-icon [name]="icon(g.type)" [size]="18" /></span>
                <span class="phase-info">
                  <span class="phase-title">{{ 'exerciseType.' + g.type | t }}</span>
                </span>
                <span class="phase-stats">
                  <span class="small">{{ 'practice.groupLine' | t: { done: g.done, total: g.items.length } }}</span>
                  <app-progress-bar [value]="(g.done / g.items.length) * 100" [small]="true" tone="success" [label]="'exerciseType.' + g.type | t" />
                </span>
                <app-icon name="chevron-down" class="chev" [class.open]="isOpen(g.type)" />
              </button>
              @if (isOpen(g.type)) {
                <div class="phase-body grid grid-3" [id]="'ptype-' + g.type">
                  @for (e of g.items; track e.id) {
                  <a class="card exercise-card" [routerLink]="['/practice', e.id]" [attr.data-status]="e.status">
                    <div class="exercise-card-head">
                      <span class="type-pill" [attr.data-type]="e.type"><app-icon [name]="icon(e.type)" [size]="14" /> {{ 'exerciseType.' + e.type | t }}</span>
                      <app-icon [name]="statusIcon(e.status)" class="status-icon" [attr.data-status]="e.status" />
                    </div>
                    <h3>{{ e | loc: 'title' }}</h3>
                    <p class="muted small">{{ e | loc: 'topicTitle' }}</p>
                    <div class="chips">
                      <span class="chip chip-sm" [attr.data-difficulty]="e.difficulty">{{ 'difficulty.' + e.difficulty | t }}</span>
                      <span class="chip chip-sm chip-ghost"><app-icon name="clock" [size]="12" /> {{ e.estimatedMinutes | duration }}</span>
                      @if (e.runner !== 'None') { <span class="chip chip-sm chip-ghost"><app-icon name="play" [size]="11" /> {{ ('practice.runner.' + e.runner) | t }}</span> }
                      @for (s of e.technologies; track s) { <span class="chip chip-sm chip-ghost">{{ 'skills.' + s | t }}</span> }
                      @for (g of e.tags ?? []; track g) { <span class="chip chip-sm chip-ghost" [attr.data-tag]="g">{{ 'practice.tags.' + g | t }}</span> }
                      @if (e.bestScore !== null) { <span class="chip chip-sm" [attr.data-practice]="e.bestScore === 100 ? 'Completed' : 'Attempted'">{{ e.bestScore }}%</span> }
                      @else { <span class="chip chip-sm" [attr.data-practice]="e.status">{{ 'practiceStatus.' + e.status | t }}</span> }
                    </div>
                  </a>
                  }
                </div>
              }
            </li>
          }
        </ol>
      }
    }
    }
  `,
})
export default class PracticePage {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  /** ?tab=challenges, through the router's component input binding. /challenges redirects here. */
  readonly tab = input<string>();
  protected readonly current = computed<'exercises' | 'challenges'>(() => this.tab() === 'challenges' ? 'challenges' : 'exercises');

  protected select(tab: 'exercises' | 'challenges'): void {
    void this.router.navigate([], { queryParams: tab === 'challenges' ? { tab } : {}, replaceUrl: true });
    if (tab === 'exercises') this.filters.set({ q: '', skill: '', type: '', difficulty: '', status: '', runnable: false, tag: '' });
  }

  protected readonly skills = SKILLS;
  protected readonly difficulties = DIFFICULTIES;
  protected readonly statuses: PracticeStatus[] = ['NotStarted', 'Attempted', 'Completed'];
  protected readonly statusIcon = statusIcon;
  protected readonly filters = signal<Filters>(this.fromQuery());

  /** Every exercise is loaded once; filtering is instant in the browser and the stats always cover everything. */
  /** Show every roadmap's content instead of the learner's roadmap only. */
  protected readonly everyRoadmap = signal(false);
  protected readonly data = createLoader(() => this.api.practice({ all: this.everyRoadmap() || null }));
  /** The types that have exercises, from the data: the usual order first, then any kind the list does not know yet. */
  protected readonly types = computed(() => {
    const d = this.data.value();
    const inData = [...new Set([...(d?.stats ?? []).filter(s => s.total > 0).map(s => s.type), ...(d?.exercises ?? []).map(e => e.type)])];
    return [...EXERCISE_TYPES.filter(t => inData.includes(t)), ...inData.filter(t => !EXERCISE_TYPES.includes(t))];
  });
  protected readonly filtered = computed(() => {
    const f = this.filters();
    return !!(f.q || f.skill || f.type || f.difficulty || f.status || f.runnable || f.tag);
  });
  /** The labels some exercise carries (algorithm drills: «خوارزميات», interview prep), from the data. */
  protected readonly tags = computed(() => [...new Set((this.data.value()?.exercises ?? []).flatMap(e => e.tags ?? []))]);
  protected readonly runnableCount = computed(() => (this.data.value()?.exercises ?? []).filter(e => e.runner !== 'None').length);

  protected readonly visible = computed(() => {
    const f = this.filters();
    const q = f.q.trim().toLowerCase();
    return (this.data.value()?.exercises ?? []).filter(e =>
      (!f.skill || e.skill === f.skill || e.technologies.includes(f.skill)) &&
      (!f.type || e.type === f.type) &&
      (!f.difficulty || e.difficulty === f.difficulty) &&
      (!f.status || e.status === f.status) &&
      (!f.runnable || e.runner !== 'None') &&
      (!f.tag || (e.tags ?? []).includes(f.tag)) &&
      (!q || e.titleEn.toLowerCase().includes(q) || e.titleAr.includes(q) || e.topicTitleEn.toLowerCase().includes(q) || e.topicTitleAr.includes(q)));
  });

  /** The exercises shown, one group per kind, in the usual order of kinds. */
  protected readonly groups = computed(() => this.types()
    .map(type => ({ type, items: this.visible().filter(e => e.type === type) }))
    .filter(g => g.items.length > 0)
    .map(g => ({ ...g, done: g.items.filter(e => e.status === 'Completed').length })));
  /** Groups the learner opened or closed by hand; until then the first group is open, or every group while filtering. */
  private readonly toggled = signal(new Map<ExerciseType, boolean>());

  protected isOpen(type: ExerciseType): boolean {
    return this.toggled().get(type) ?? (this.filtered() || this.groups()[0]?.type === type);
  }

  protected toggle(type: ExerciseType): void {
    const open = !this.isOpen(type);
    this.toggled.update(m => new Map(m).set(type, open));
  }

  protected icon(type: ExerciseType): string { return TYPE_ICONS[type]; }

  protected set<K extends keyof Filters>(key: K, value: Filters[K]): void {
    this.filters.update(f => ({ ...f, [key]: value }));
    const f = this.filters();
    void this.router.navigate([], {
      queryParams: { q: f.q || null, skill: f.skill || null, type: f.type || null, difficulty: f.difficulty || null, status: f.status || null, run: f.runnable ? 1 : null, tag: f.tag || null },
      replaceUrl: true,
    });
  }

  protected clear(): void {
    this.filters.set({ q: '', skill: '', type: '', difficulty: '', status: '', runnable: false, tag: '' });
    void this.router.navigate([], { queryParams: {}, replaceUrl: true });
  }

  private fromQuery(): Filters {
    const p = this.route.snapshot.queryParamMap;
    return {
      q: p.get('q') ?? '', skill: (p.get('skill') ?? '') as SkillArea | '', type: (p.get('type') ?? '') as ExerciseType | '',
      difficulty: (p.get('difficulty') ?? '') as Difficulty | '', status: (p.get('status') ?? '') as PracticeStatus | '', runnable: p.get('run') === '1',
      tag: p.get('tag') ?? '',
    };
  }
}
