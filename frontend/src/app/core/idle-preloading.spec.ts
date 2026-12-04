import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Route } from '@angular/router';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import { AuthService } from './auth.service';
import { IdlePreloading, QUIET_MS } from './idle-preloading';

function setup(signedIn: boolean) {
  const api = { inFlight: signal(0), lastSettled: 0 };
  TestBed.configureTestingModule({
    providers: [
      { provide: ApiService, useValue: api },
      { provide: AuthService, useValue: { account: signal(signedIn ? { fullName: 'A' } : null) } },
    ],
  });
  return { strategy: TestBed.inject(IdlePreloading), api };
}

/** Starts the strategy for each route and records the order in which their code is downloaded. */
function preloadAll(strategy: IdlePreloading, routes: Route[]) {
  const loaded: string[] = [];
  for (const route of routes) {
    strategy.preload(route, () => new Observable((sub) => { loaded.push(route.path ?? ''); sub.next(true); sub.complete(); })).subscribe();
  }
  return loaded;
}

describe('IdlePreloading', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('downloads only the main pages for a learner, after a short delay, and skips the public ones', async () => {
    const { strategy } = setup(true);
    const loaded = preloadAll(strategy, [
      { path: 'videos' }, { path: 'admin' }, { path: '', data: { layout: 'auth' } }, { path: 'roadmap' }, { path: 'cv' },
    ]);
    await vi.advanceTimersByTimeAsync(2900);
    expect(loaded).toEqual([]);
    await vi.advanceTimersByTimeAsync(200);
    expect(loaded).toEqual(['videos', 'roadmap']);
  });

  it('waits while the page is still loading its data', async () => {
    const { strategy, api } = setup(true);
    api.inFlight.set(1);
    const loaded = preloadAll(strategy, [{ path: 'videos' }]);
    await vi.advanceTimersByTimeAsync(10000);
    expect(loaded).toEqual([]);

    api.inFlight.set(0);
    api.lastSettled = Date.now();
    await vi.advanceTimersByTimeAsync(QUIET_MS - 400);
    expect(loaded).toEqual([]);
    await vi.advanceTimersByTimeAsync(700);
    expect(loaded).toEqual(['videos']);
  });

  it('gives a visitor only the account pages and the public guide', async () => {
    const { strategy } = setup(false);
    const loaded = preloadAll(strategy, [
      { path: 'sign-up', data: { layout: 'auth' } }, { path: 'videos' }, { path: 'pre-roadmap', data: { layout: 'auth' } }, { path: 'pre-roadmap' },
    ]);
    await vi.advanceTimersByTimeAsync(10000);
    expect(loaded).toEqual(['sign-up', 'pre-roadmap']);
  });
});
