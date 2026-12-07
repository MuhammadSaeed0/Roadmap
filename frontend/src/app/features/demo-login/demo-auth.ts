import { HttpClient, HttpContextToken, HttpErrorResponse, HttpInterceptorFn, HttpRequest, HttpResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Observable, catchError, finalize, map, of, shareReplay, switchMap, tap, throwError } from 'rxjs';
import { API_BASE_URL } from '../../core/api.service';

// ---------------------------------------------------------------------------
// The login flow of the lessons "Login and logout end to end", "Interceptors, guards and protected routes" and
// "Refresh tokens and 401 handling", running for real at /demo/login-flow against /api/demo/*. The lessons show the
// same code with the names of a learner's own app (AuthService, authInterceptor, authGuard).
//
// The access token lives only in memory (a private field): never in localStorage, sessionStorage, a cookie, a URL
// or the console. The refresh token never reaches JavaScript at all: it is an HttpOnly cookie the browser sends to
// /api/demo/auth/* by itself.
// ---------------------------------------------------------------------------

export const DEMO_HOME = '/demo/login-flow';
export const DEMO_LOGIN = '/demo/login-flow/login';

export interface DemoUser { email: string; name: string; }
interface TokenResponse { accessToken: string; expiresIn: number; user: DemoUser; }

/** A returnUrl from the query string, used only if it is a page of the demo (no open redirect to another site). */
export function safeDemoReturnUrl(value: string | null | undefined): string {
  if (!value || !value.startsWith(`${DEMO_HOME}/`) || value.startsWith('//') || value.startsWith(DEMO_LOGIN)) return `${DEMO_HOME}/projects`;
  return value;
}

@Injectable({ providedIn: 'root' })
export class DemoAuthService {
  private readonly http = inject(HttpClient);
  private readonly api = `${inject(API_BASE_URL)}/demo/auth`;

  /** In memory only: gone after a reload, which is why the guard tries one quiet refresh. */
  private accessToken: string | null = null;
  /** One refresh at a time: requests that fail together wait for the same one. */
  private refreshing: Observable<string> | null = null;

  readonly user = signal<DemoUser | null>(null);
  /** When the access token expires (ms since 1970), for the countdown on the demo page. Not the token itself. */
  readonly expiresAt = signal<number | null>(null);
  readonly isLoggedIn = computed(() => this.user() !== null);

  token(): string | null { return this.accessToken; }

  login(email: string, password: string): Observable<DemoUser> {
    // withCredentials: the response sets the refresh cookie (the dev server and the API are on different ports).
    return this.http.post<TokenResponse>(`${this.api}/token`, { email, password }, { withCredentials: true })
      .pipe(map(response => this.store(response)));
  }

  refresh(): Observable<string> {
    this.refreshing ??= this.http.post<TokenResponse>(`${this.api}/refresh`, {}, { withCredentials: true }).pipe(
      map(response => { this.store(response); return response.accessToken; }),
      finalize(() => (this.refreshing = null)),
      shareReplay(1),
    );
    return this.refreshing;
  }

  /** Clears the client first, so the app is signed out even if the request fails; the API revokes the cookie. */
  logout(): Observable<void> {
    this.clear();
    return this.http.post<void>(`${this.api}/logout`, {}, { withCredentials: true }).pipe(catchError(() => of(undefined)));
  }

  clear(): void {
    this.accessToken = null;
    this.user.set(null);
    this.expiresAt.set(null);
  }

  private store(response: TokenResponse): DemoUser {
    this.accessToken = response.accessToken;
    this.expiresAt.set(Date.now() + response.expiresIn * 1000);
    this.user.set(response.user);
    return response.user;
  }
}

/** Marks a request that was already retried after a refresh, so a second 401 doesn't loop. */
const RETRIED = new HttpContextToken<boolean>(() => false);

function withToken(request: HttpRequest<unknown>, token: string | null): HttpRequest<unknown> {
  return token ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : request;
}

/**
 * Adds the bearer token to the demo API's requests (never to other hosts, never to /demo/auth itself). On a 401 it
 * refreshes once, retries the original request with the new token, and signs out to the login page if the refresh
 * fails.
 */
export const demoAuthInterceptor: HttpInterceptorFn = (request, next) => {
  const base = inject(API_BASE_URL);
  if (!request.url.startsWith(`${base}/demo/`) || request.url.startsWith(`${base}/demo/auth/`)) return next(request);
  const auth = inject(DemoAuthService);
  const router = inject(Router);

  return next(withToken(request, auth.token())).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse) || error.status !== 401 || request.context.get(RETRIED)) return throwError(() => error);
      return auth.refresh().pipe(
        catchError(refreshError => {
          // The refresh cookie is missing, expired or already used: the session is over.
          auth.clear();
          void router.navigate([DEMO_LOGIN], { queryParams: { returnUrl: router.url } });
          return throwError(() => refreshError);
        }),
        switchMap(token => next(withToken(request.clone({ context: request.context.set(RETRIED, true) }), token))),
      );
    }),
  );
};

/**
 * Lets a signed-in user through. Otherwise tries one quiet refresh (after a reload the token is gone but the cookie
 * may still be valid), and else goes to the login page with the page asked for as returnUrl.
 */
export const demoAuthGuard: CanActivateFn = (_route, state) => {
  const auth = inject(DemoAuthService);
  if (auth.isLoggedIn()) return true;
  const toLogin = inject(Router).createUrlTree([DEMO_LOGIN], { queryParams: { returnUrl: state.url } });
  return auth.refresh().pipe(map(() => true), catchError(() => of(toLogin)));
};

/** What the demo page shows of each call: method, path and status. Never headers or bodies, so never a token. */
export interface DemoTraceEntry { id: number; time: string; method: string; path: string; status: number; retried: boolean; }

@Injectable({ providedIn: 'root' })
export class DemoTrace {
  private next = 1;
  readonly entries = signal<DemoTraceEntry[]>([]);
  add(entry: Omit<DemoTraceEntry, 'id' | 'time'>): void {
    const time = new Date().toLocaleTimeString('en-GB');
    this.entries.update(list => [{ ...entry, id: this.next++, time }, ...list].slice(0, 12));
  }
  clear(): void { this.entries.set([]); }
}

/** Records the demo API's calls for the panel on the demo page (innermost, so it sees the refresh and the retry). */
export const demoTraceInterceptor: HttpInterceptorFn = (request, next) => {
  const base = inject(API_BASE_URL);
  if (!request.url.startsWith(`${base}/demo/`)) return next(request);
  const trace = inject(DemoTrace);
  const entry = { method: request.method, path: request.url.slice(base.length), retried: request.context.get(RETRIED) };
  return next(request).pipe(
    tap(event => { if (event instanceof HttpResponse) trace.add({ ...entry, status: event.status }); }),
    catchError((error: unknown) => {
      trace.add({ ...entry, status: error instanceof HttpErrorResponse ? error.status : 0 });
      return throwError(() => error);
    }),
  );
};
