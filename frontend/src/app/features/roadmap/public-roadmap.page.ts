import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { TranslatePipe, LocalizePipe, FormatNumberPipe } from '../../core/i18n/pipes';
import { createLoader } from '../../core/loader';
import { Catalog, Tracks } from '../../core/models';
import { IconComponent } from '../../shared/icon.component';
import { ErrorStateComponent, PageHeaderComponent, SkeletonComponent } from '../../shared/ui.components';
import { PHASE_TOOLS } from './public-roadmap.tools';
import { SiteStatsService } from '../../core/site-stats.service';

/** A phase as the public page shows it: names, topic titles, hours and tools. No progress, lessons or videos. */
export interface PublicPhase {
  id: number; slug: string; position: number; titleEn: string; titleAr: string;
  topics: { id: number; titleEn: string; titleAr: string }[];
  /** Rounded from the topics' estimated minutes; 0 for a phase without timed topics (the projects phase). */
  hours: number;
  /** The sum of the topics' estimated minutes: the page total is computed from these, not from the rounded hours. */
  minutes: number;
  /** Can wait until after the first job (labelled «بعد أول شغل»). */
  afterFirstJob: boolean;
  tools: readonly string[];
}

/** Builds the public phases: the published roadmap's order when it is known, the catalogue's order otherwise. */
export function publicPhases(catalog: Catalog, tracks: Tracks | undefined): PublicPhase[] {
  const published = tracks?.tracks.find(t => !t.isDraft);
  const byId = new Map(catalog.phases.map(p => [p.id, p]));
  const ordered = published
    ? published.phaseIds.map(id => byId.get(id)).filter(p => p !== undefined)
    : [...catalog.phases].sort((a, b) => a.order - b.order);
  return ordered.map((p, i) => {
    const minutes = p.topics.reduce((sum, t) => sum + (t.estimatedMinutes ?? 0), 0);
    return {
      id: p.id, slug: p.slug, position: i + 1, titleEn: p.titleEn, titleAr: p.titleAr,
      topics: p.topics.map(t => ({ id: t.id, titleEn: t.titleEn, titleAr: t.titleAr })),
      hours: minutes > 0 ? Math.max(1, Math.round(minutes / 60)) : 0,
      minutes,
      afterFirstJob: p.afterFirstJob === true,
      tools: PHASE_TOOLS[p.slug] ?? [],
    };
  });
}

/**
 * /roadmap for visitors without an account: the roadmap's phases, topic titles, hours and tools, read-only,
 * with a call to create a free account under each phase and at the end. Signed-in learners get roadmap.page.ts.
 * Topic titles are plain text: lessons, videos and progress need an account.
 */
@Component({
  selector: 'app-public-roadmap-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './public-roadmap.css',
  imports: [RouterLink, IconComponent, TranslatePipe, LocalizePipe, FormatNumberPipe, PageHeaderComponent, SkeletonComponent, ErrorStateComponent],
  templateUrl: './public-roadmap.page.html',
})
export default class PublicRoadmapPage {
  private readonly api = inject(ApiService);

  protected readonly catalog = createLoader(() => this.api.catalog());
  // The roadmap's own order; the page still works from the catalogue if this fails.
  private readonly tracks = createLoader(() => this.api.tracks().catch(() => undefined));

  protected readonly phases = computed(() => {
    const catalog = this.catalog.value();
    return catalog && !this.tracks.loading() ? publicPhases(catalog, this.tracks.value()) : [];
  });
  protected readonly topicCount = computed(() => this.phases().reduce((sum, p) => sum + p.topics.length, 0));
  protected readonly totalHours = computed(() => Math.round(this.phases().reduce((sum, p) => sum + p.minutes, 0) / 60));

  /** The phase a link points at (#phase-<id>, e.g. from the Pre-Roadmap page): opened and scrolled into view. */
  protected readonly linked = signal(Number(location.hash.replace('#phase-', '')) || 0);

  constructor() {
    // The tab title and description mention the number of phases and topics.
    inject(SiteStatsService).load();
    effect(() => {
      const id = this.linked();
      if (id && this.phases().some(p => p.id === id)) {
        setTimeout(() => document.getElementById('phase-' + id)?.scrollIntoView({ block: 'start' }), 0);
      }
    });
  }

  protected retry(): void {
    void this.catalog.reload();
    void this.tracks.reload();
  }
}
