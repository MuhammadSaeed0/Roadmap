import { Injectable, computed, inject, signal } from '@angular/core';
import { ApiService } from '../../core/api.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { ToastService } from '../../core/ui-services';
import { ENGLISH_EXERCISES, EnglishCriterionKey } from './interview-english.data';

/** What is remembered per exercise: when it was last recorded, and the learner's self-rating. */
export interface EnglishProgress { lastAttemptAt: string; criteria: Partial<Record<EnglishCriterionKey, boolean>>; }

/** Where this browser kept the progress before it moved to the account; read once, sent up, then removed. */
export const ENGLISH_PROGRESS_KEY = 'devpath.interviewEnglish';

/**
 * Interview-English progress, saved with the account (GET/PUT /api/interview-english) so it follows the learner to every
 * device. The recordings themselves stay in the page's memory and are never uploaded. Changes show at once and are
 * saved in the background. Read by the exercises on /interviews and by the career tab's "تمارين الإنجليزي: X من 9".
 */
@Injectable({ providedIn: 'root' })
export class InterviewEnglishStore {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  private readonly i18n = inject(I18nService);
  private readonly state = signal<Record<string, EnglishProgress>>({});
  private loading: Promise<void> | null = null;

  readonly progress = this.state.asReadonly();
  readonly loaded = signal(false);
  readonly practisedCount = computed(() => ENGLISH_EXERCISES.filter(e => this.state()[e.id]?.lastAttemptAt).length);
  readonly total = ENGLISH_EXERCISES.length;

  /** Reads the account's progress (once per visit unless forced) and moves anything this browser still kept locally. */
  load(force = false): Promise<void> {
    if (!this.loading || force) this.loading = this.fetch();
    return this.loading;
  }

  recordAttempt(id: string, at = new Date()): Promise<void> {
    this.state.update(s => ({ ...s, [id]: { criteria: s[id]?.criteria ?? {}, lastAttemptAt: at.toISOString() } }));
    return this.save(() => this.api.recordEnglishAttempt(id, {}));
  }

  setCriterion(id: string, key: EnglishCriterionKey, met: boolean): Promise<void> {
    const current = this.state()[id];
    if (!current) return Promise.resolve();
    this.state.update(s => ({ ...s, [id]: { ...current, criteria: { ...current.criteria, [key]: met } } }));
    return this.save(() => this.api.setEnglishCriteria(id, { [key]: met }));
  }

  private async fetch(): Promise<void> {
    try {
      const rows = await this.api.englishProgress();
      const server: Record<string, EnglishProgress> = {};
      for (const r of rows) server[r.exerciseId] = { lastAttemptAt: r.lastAttemptAt, criteria: r.criteria };
      this.state.set(server);
      this.loaded.set(true);
      await this.moveLocal(server);
    } catch {
      this.loading = null;   // try again next time
    }
  }

  /** Progress made before it was saved with the account: sent up once (the server keeps the later time), then forgotten here. */
  private async moveLocal(server: Record<string, EnglishProgress>): Promise<void> {
    const local = readLocal();
    const ids = Object.keys(local).filter(id => ENGLISH_EXERCISES.some(e => e.id === id));
    if (ids.length === 0) { clearLocal(); return; }
    try {
      for (const id of ids) {
        const mine = local[id];
        const saved = await this.api.recordEnglishAttempt(id, {
          lastAttemptAt: mine.lastAttemptAt,
          // The account's own rating wins where both have one.
          criteria: { ...mine.criteria, ...(server[id]?.criteria ?? {}) },
        });
        this.state.update(s => ({ ...s, [id]: { lastAttemptAt: saved.lastAttemptAt, criteria: saved.criteria } }));
      }
      clearLocal();
    } catch { /* kept locally; tried again on the next visit */ }
  }

  private async save(request: () => Promise<unknown>): Promise<void> {
    try { await request(); } catch { this.toast.error(this.i18n.t('interviews.english.saveFailed')); }
  }
}

function readLocal(): Record<string, EnglishProgress> {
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

function clearLocal(): void {
  try { localStorage.removeItem(ENGLISH_PROGRESS_KEY); } catch { /* nothing to clear */ }
}
