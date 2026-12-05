import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { DurationPipe, FormatNumberPipe, LocalizePipe, TranslatePipe } from '../../core/i18n/pipes';
import { createLoader } from '../../core/loader';
import { Activity, StudyPlanItem } from '../../core/models';
import { SessionDialogService } from '../../layout/session-dialog.component';
import { isolateLatin } from '../../shared/bidi';
import { IconComponent } from '../../shared/icon.component';
import { EmptyStateComponent, ErrorStateComponent, ProgressBarComponent, ProgressRingComponent, SkeletonComponent } from '../../shared/ui.components';

/** Plan steps that belong to a topic; consecutive ones on the same topic are grouped. */
const TOPIC_STEPS = new Set(['learn', 'practice', 'challenge']);

const PLAN_ICONS: Record<string, string> = {
  learn: 'book', practice: 'code', exercise: 'code', challenge: 'target', review: 'repeat', project: 'folder', interview: 'chat',
};

@Component({
  selector: 'app-dashboard-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent, TranslatePipe, LocalizePipe, DurationPipe, FormatNumberPipe,
    ProgressRingComponent, ProgressBarComponent, SkeletonComponent, ErrorStateComponent, EmptyStateComponent],
  templateUrl: './dashboard.page.html',
  styleUrl: './dashboard.page.css',
})
export default class DashboardPage {
  private readonly api = inject(ApiService);
  protected readonly i18n = inject(I18nService);
  private readonly sessions = inject(SessionDialogService);
  private readonly auth = inject(AuthService);

  protected readonly data = createLoader(() => this.api.dashboard());
  protected readonly activePaths = createLoader(() => this.api.activePaths());
  /** The Project library project the learner touched last, if one is unfinished. */
  protected readonly library = createLoader(() => this.api.currentGuidedProject());
  protected readonly round = Math.round;
  protected readonly planMinutes = signal(60);
  protected readonly plan = createLoader(() => this.api.studyPlan(this.planMinutes()));
  protected readonly planOptions = [30, 60, 120];

  protected readonly greetingKey = computed(() => {
    const h = new Date().getHours();
    return h < 12 ? 'dashboard.morning' : h < 18 ? 'dashboard.afternoon' : 'dashboard.evening';
  });

  /** "Good morning, Mohamed": the greeting with the learner's first name, or the greeting alone. */
  protected readonly greeting = computed(() => {
    const hello = this.i18n.t(this.greetingKey());
    const account = this.auth.account();
    const first = account?.fullName.trim().split(/\s+/)[0];
    return first ? this.i18n.t('dashboard.greetingName', { greeting: hello, name: first }) : hello;
  });

  protected readonly showWeightNote = signal(false);

  /**
   * Today's plan, with consecutive steps on the same topic grouped under one heading so the topic's
   * name isn't repeated on every step. A step on its own keeps its title on the row.
   */
  protected readonly planRows = computed(() => {
    const items = this.plan.value()?.items ?? [];
    const topicOf = (i: StudyPlanItem | undefined) => i && TOPIC_STEPS.has(i.kind) ? i.topicId : null;
    return items.map((item, n) => {
      const topic = topicOf(item);
      const grouped = topic !== null && (topicOf(items[n - 1]) === topic || topicOf(items[n + 1]) === topic);
      const startsGroup = grouped && topicOf(items[n - 1]) !== topic;
      const title = this.text(item.titleEn, item.titleAr, this.planTitle(item));
      return { item, groupTitle: startsGroup ? title : null, title: grouped ? null : title };
    });
  });

  protected readonly activeProject = computed(() => {
    const projects = this.data.value()?.projects ?? [];
    return projects.find(p => p.status === 'active') ?? projects.find(p => p.status === 'notStarted') ?? projects[0];
  });

  /** A learner who has not completed a topic or logged any activity yet is starting, not continuing. */
  protected readonly learningKey = computed(() => {
    const d = this.data.value();
    return d && (d.overall.doneTopics > 0 || d.recentActivity.length > 0) ? 'dashboard.continueLearning' : 'dashboard.startLearning';
  });

  /** "Resume" only when a project is under way; before that the same link starts the first project. */
  protected readonly projectKey = computed(() => this.activeProject()?.status === 'active' ? 'dashboard.resumeProject' : 'dashboard.startProject');

  /** Whole days since the last thing the learner did (the newest recent activity), 0 when there is none. */
  protected readonly daysAway = computed(() => {
    const at = this.data.value()?.recentActivity[0]?.at;
    return at ? Math.max(0, Math.floor((Date.now() - new Date(at).getTime()) / 86_400_000)) : 0;
  });

  protected readonly weekMinutes = computed(() => (this.data.value()?.weekPlan ?? []).reduce((n, t) => n + t.minutes, 0));

  /** Today to six days ahead, in the current language: the dates the printed week plan covers. */
  protected readonly weekRange = computed(() => {
    const from = new Date();
    const to = new Date(from.getTime() + 6 * 86_400_000);
    // The site's own locale: Arabic month names with Western digits, as everywhere else.
    const f = new Intl.DateTimeFormat(this.i18n.locale(), { day: 'numeric', month: 'long' });
    return `${f.format(from)} – ${f.format(to)}`;
  });

  protected readonly origin = typeof location === 'undefined' ? '' : location.host;

  /**
   * Prints the week plan alone (the browser's dialog also saves it as PDF): the page is marked so the print styles
   * (styles.css, body.printing-week) show only the .week-print section, and the mark goes once the dialog closes.
   */
  protected printWeek(): void {
    const body = document.body;
    body.classList.add('printing-week');
    const done = () => body.classList.remove('printing-week');
    window.addEventListener('afterprint', done, { once: true });
    window.print();
    // Browsers that print synchronously have closed the dialog by now; afterprint may not fire in all of them.
    setTimeout(done, 1000);
  }

  protected readonly todayPercent = computed(() => {
    const d = this.data.value();
    return d ? Math.min(100, (d.minutesToday / Math.max(1, d.dailyGoalMinutes)) * 100) : 0;
  });

  constructor() {
    // Reload after a study session is logged from the top bar.
    effect(() => {
      if (this.sessions.savedCount() > 0) untracked(() => { void this.data.reload(); void this.plan.reload(); });
    });
  }

  protected choosePlan(minutes: number): void {
    this.planMinutes.set(minutes);
    void this.plan.reload();
  }

  protected planIcon(item: StudyPlanItem): string { return PLAN_ICONS[item.kind] ?? 'book'; }

  protected planLink(item: StudyPlanItem): { link: unknown[]; fragment?: string; query?: Record<string, unknown> } {
    switch (item.kind) {
      case 'exercise': return { link: ['/practice', item.exerciseId] };
      case 'practice': return { link: ['/topics', item.topicId], fragment: 'practice' };
      case 'challenge': return { link: ['/topics', item.topicId], fragment: 'practice' };
      case 'review': return { link: ['/skills'], query: { tab: 'reviews', view: 'review' } };
      case 'project': return { link: ['/projects', item.projectId], fragment: `task-${item.projectTaskId}` };
      case 'interview': return { link: ['/interviews'], query: { category: item.interviewCategory, mode: 'practice' } };
      default: return { link: ['/topics', item.topicId] };
    }
  }

  protected planTitle(item: StudyPlanItem): string {
    return item.kind === 'interview' && item.interviewCategory
      ? this.i18n.t(`interviewCategory.${item.interviewCategory}`)
      : this.i18n.pick(item.titleEn, item.titleAr);
  }

  protected activityLink(a: Activity): unknown[] | null {
    switch (a.kind) {
      case 'topicCompleted': case 'topicSkipped': case 'studySession': return a.entityId ? ['/topics', a.entityId] : null;
      case 'exerciseCompleted': return ['/practice', a.entityId];
      case 'taskCompleted': return ['/projects', a.parentId];
      default: return ['/notes'];
    }
  }

  protected activityIcon(kind: string): string {
    return ({ topicCompleted: 'check-circle', topicSkipped: 'skip', noteCreated: 'note', noteUpdated: 'edit',
      exerciseCompleted: 'code', taskCompleted: 'folder', studySession: 'clock' } as Record<string, string>)[kind] ?? 'circle';
  }

  protected activityQuery(a: Activity): Record<string, unknown> | null {
    return a.kind === 'noteCreated' || a.kind === 'noteUpdated' ? { id: a.entityId } : null;
  }

  /** Text in the current language, with English terms inside Arabic kept in order (for [innerHTML]). */
  protected text(en: string, ar: string, override?: string): string {
    return isolateLatin(override ?? this.i18n.pick(en, ar), this.i18n.lang());
  }

  /** Already translated text, with English terms inside Arabic kept in order (for [innerHTML]). */
  protected iso(text: string): string { return isolateLatin(text, this.i18n.lang()); }

  protected logSession(topicId: number | null = null): void { this.sessions.open(topicId); }
}
