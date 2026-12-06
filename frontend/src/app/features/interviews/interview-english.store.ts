import { Injectable, computed, signal } from '@angular/core';
import { ENGLISH_EXERCISES, EnglishCriterionKey } from './interview-english.data';

/** What is remembered per exercise in this browser: when it was last recorded, and the learner's self-rating. */
export interface EnglishProgress { lastAttemptAt: string; criteria: Partial<Record<EnglishCriterionKey, boolean>>; }

export const ENGLISH_PROGRESS_KEY = 'devpath.interviewEnglish';

/**
 * Interview-English progress, kept in localStorage only (the recordings themselves stay in memory and are never
 * uploaded). Read by the exercises on /interviews and by the career tab's "تمارين الإنجليزي: X من 9" line.
 */
@Injectable({ providedIn: 'root' })
export class InterviewEnglishStore {
  private readonly state = signal<Record<string, EnglishProgress>>(read());

  readonly progress = this.state.asReadonly();
  readonly practisedCount = computed(() => ENGLISH_EXERCISES.filter(e => this.state()[e.id]?.lastAttemptAt).length);
  readonly total = ENGLISH_EXERCISES.length;

  recordAttempt(id: string, at = new Date()): void {
    this.state.update(s => ({ ...s, [id]: { criteria: s[id]?.criteria ?? {}, lastAttemptAt: at.toISOString() } }));
    this.save();
  }

  setCriterion(id: string, key: EnglishCriterionKey, met: boolean): void {
    const current = this.state()[id];
    if (!current) return;
    this.state.update(s => ({ ...s, [id]: { ...current, criteria: { ...current.criteria, [key]: met } } }));
    this.save();
  }

  /** Reads the storage again (another tab may have changed it). */
  refresh(): void { this.state.set(read()); }

  private save(): void {
    try { localStorage.setItem(ENGLISH_PROGRESS_KEY, JSON.stringify(this.state())); } catch { /* not remembered */ }
  }
}

function read(): Record<string, EnglishProgress> {
  try {
    const raw = JSON.parse(localStorage.getItem(ENGLISH_PROGRESS_KEY) ?? '{}') as unknown;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    const out: Record<string, EnglishProgress> = {};
    for (const [id, value] of Object.entries(raw as Record<string, Partial<EnglishProgress>>)) {
      if (value && typeof value.lastAttemptAt === 'string') out[id] = { lastAttemptAt: value.lastAttemptAt, criteria: value.criteria ?? {} };
    }
    return out;
  } catch {
    return {};
  }
}
