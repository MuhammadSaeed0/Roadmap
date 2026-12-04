import { DOCUMENT } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { API_BASE_URL } from './api.service';

/** The site's numbers, counted from the database by the server (backend Services/SiteStats.cs). */
export interface SiteStats {
  phases: number; topics: number; exercises: number; challenges: number;
  /** Main projects plus library (guided) projects. */
  projects: number;
  interviewQuestions: number; videos: number;
}

/**
 * The one place the app takes its numbers from: the front page's figures and the meta description. The server
 * writes them into index.html (<script id="site-stats">); the Angular dev server serves its own index.html, so
 * there they are fetched from /api/site-stats. Null until known (and if the server couldn't count them).
 */
@Injectable({ providedIn: 'root' })
export class SiteStatsService {
  private readonly http = inject(HttpClient, { optional: true });
  private readonly base = inject(API_BASE_URL);
  readonly stats = signal<SiteStats | null>(read(inject(DOCUMENT)));

  /** The numbers as translation parameters: {phases}, {topics}, {exercises}, {challenges}, {projects}, {interviews}, {videos}. */
  readonly params = computed(() => {
    const s = this.stats();
    return s && { phases: s.phases, topics: s.topics, exercises: s.exercises, challenges: s.challenges,
      projects: s.projects, interviews: s.interviewQuestions, videos: s.videos };
  });

  private requested = false;

  /** Pages that show the numbers call this: it asks the server once, only when index.html didn't carry them. */
  load(): void {
    if (this.stats() || this.requested || !this.http) return;
    this.requested = true;
    this.http.get<SiteStats>(`${this.base}/site-stats`).subscribe({ next: s => this.stats.set(s), error: () => { /* no numbers shown */ } });
  }
}

function read(document: Document): SiteStats | null {
  try {
    const raw = JSON.parse(document.getElementById('site-stats')?.textContent ?? 'null') as SiteStats | null;
    return raw && typeof raw.topics === 'number' ? raw : null;
  } catch {
    return null;
  }
}
