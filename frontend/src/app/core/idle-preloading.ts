import { Injectable, inject } from '@angular/core';
import { PreloadingStrategy, Route } from '@angular/router';
import { Observable, EMPTY, defer, from, lastValueFrom, timer } from 'rxjs';
import { switchMap } from 'rxjs/operators';
import { ApiService } from './api.service';
import { AuthService } from './auth.service';

/** Pages a signed-out visitor opens next from the public front page. */
const PUBLIC_NEXT = new Set(['sign-up', 'sign-in', 'pre-roadmap']);
/** The pages of the main menu and the phone tab bar, and the topic page the roadmap leads to. */
const LEARNER_NEXT = new Set(['', 'roadmap', 'topics/:id', 'practice', 'videos', 'interviews']);
/** How long the API must have been idle before the next background download starts. */
export const QUIET_MS = 1500;
const START_MS = 3000;
const CHECK_MS = 300;

/**
 * Downloads the code of the pages a visitor most likely opens next, so a click doesn't wait for it from the slow host
 * (about 20 KB/s, measured 2026-12-04). Because the link is that slow, the downloads must not compete with what the
 * visitor is waiting for:
 * - only the main pages (the menu and tab bar for learners; the account pages and Before the roadmap for visitors);
 * - one page at a time;
 * - each one only after no API request has been running for QUIET_MS.
 * Nothing is downloaded in advance when the browser asks to save data or reports a 2G link.
 */
@Injectable({ providedIn: 'root' })
export class IdlePreloading implements PreloadingStrategy {
  private readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  /** The previous background download; the next one starts after it. */
  private turn: Promise<unknown> = Promise.resolve();

  preload(route: Route, load: () => Observable<unknown>): Observable<unknown> {
    if (saveData()) return EMPTY;
    return timer(START_MS).pipe(switchMap(() => (this.wanted(route) ? defer(() => from(this.inTurn(load))) : EMPTY)));
  }

  /** Visitors' pages use the public layout ('auth'); a learner skips those (the landing page shares the path ''). */
  private wanted(route: Route): boolean {
    const path = route.path ?? '';
    const publicPage = route.data?.['layout'] === 'auth';
    return this.auth.account() ? LEARNER_NEXT.has(path) && !publicPage : PUBLIC_NEXT.has(path) && publicPage;
  }

  private inTurn(load: () => Observable<unknown>): Promise<unknown> {
    const next = this.turn
      .then(() => this.quiet())
      .then(() => lastValueFrom(load(), { defaultValue: null }))
      .catch(() => null); // a failed download is retried by the router when the page is opened
    this.turn = next;
    return next;
  }

  /** Resolves once no API request is running and the last one ended at least QUIET_MS ago. */
  private quiet(): Promise<void> {
    return new Promise((resolve) => {
      const check = () =>
        this.api.inFlight() === 0 && Date.now() - this.api.lastSettled >= QUIET_MS ? resolve() : setTimeout(check, CHECK_MS);
      check();
    });
  }
}

function saveData(): boolean {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return !!connection && (connection.saveData === true || /2g/.test(connection.effectiveType ?? ''));
}
