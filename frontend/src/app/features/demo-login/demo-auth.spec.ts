import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, UrlTree, provideRouter } from '@angular/router';
import { firstValueFrom, isObservable, Observable } from 'rxjs';
import { API_BASE_URL } from '../../core/api.service';
import { authInterceptor } from '../../core/auth.service';
import { AuthService } from '../../core/auth.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { DEMO_LOGIN, DemoAuthService, demoAuthGuard, demoAuthInterceptor, demoTraceInterceptor, safeDemoReturnUrl } from './demo-auth';
import { DemoLoginPage } from './demo-login.pages';
import { TranslocoService } from '@jsverse/transloco';
import { provideDemoI18n } from './demo-i18n';

const tokenBody = (token: string) => ({ accessToken: token, expiresIn: 30, user: { email: 'demo@devpath.dev', name: 'Demo learner' } });

function setup() {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(withInterceptors([authInterceptor, demoAuthInterceptor, demoTraceInterceptor])),
      provideHttpClientTesting(),
      { provide: API_BASE_URL, useValue: '/api' },
      ...provideDemoI18n(),
    ],
  });
  return {
    http: TestBed.inject(HttpClient),
    backend: TestBed.inject(HttpTestingController),
    auth: TestBed.inject(DemoAuthService),
    router: TestBed.inject(Router),
  };
}

async function signIn(auth: DemoAuthService, backend: HttpTestingController, token = 'access-1') {
  const done = firstValueFrom(auth.login('demo@devpath.dev', 'Demo1234'));
  const request = backend.expectOne('/api/demo/auth/token');
  expect(request.request.withCredentials).toBe(true);
  request.flush(tokenBody(token));
  await done;
}

describe('login demo: interceptor', () => {
  it('adds the bearer token to demo API calls only, never to other hosts or to /demo/auth', async () => {
    const { http, backend, auth } = setup();
    await signIn(auth, backend);
    http.get('/api/demo/projects').subscribe();
    expect(backend.expectOne('/api/demo/projects').request.headers.get('Authorization')).toBe('Bearer access-1');
    http.get('https://example.com/data').subscribe();
    expect(backend.expectOne('https://example.com/data').request.headers.has('Authorization')).toBe(false);
    http.get('/api/roadmap').subscribe();
    expect(backend.expectOne('/api/roadmap').request.headers.has('Authorization')).toBe(false);
  });

  it('on a 401 refreshes once, retries with the new token, and the caller never sees the error', async () => {
    const { http, backend, auth } = setup();
    await signIn(auth, backend);
    const result = firstValueFrom(http.get<number[]>('/api/demo/projects'));
    backend.expectOne('/api/demo/projects').flush({}, { status: 401, statusText: 'Unauthorized' });
    backend.expectOne('/api/demo/auth/refresh').flush(tokenBody('access-2'));
    const retry = backend.expectOne('/api/demo/projects');
    expect(retry.request.headers.get('Authorization')).toBe('Bearer access-2');
    retry.flush([1, 2, 3]);
    expect(await result).toEqual([1, 2, 3]);
    expect(auth.isLoggedIn()).toBe(true);
  });

  it('shares one refresh between requests that fail together', async () => {
    const { http, backend, auth } = setup();
    await signIn(auth, backend);
    const a = firstValueFrom(http.get('/api/demo/projects'));
    const b = firstValueFrom(http.get('/api/demo/projects'));
    for (const r of backend.match('/api/demo/projects')) r.flush({}, { status: 401, statusText: 'Unauthorized' });
    backend.expectOne('/api/demo/auth/refresh').flush(tokenBody('access-2'));
    for (const r of backend.match('/api/demo/projects')) r.flush(['ok']);
    expect(await a).toEqual(['ok']);
    expect(await b).toEqual(['ok']);
  });

  it('retries only once: a second 401 after the refresh is passed on', async () => {
    const { http, backend, auth } = setup();
    await signIn(auth, backend);
    const result = firstValueFrom(http.get('/api/demo/projects')).catch((e: { status: number }) => e.status);
    backend.expectOne('/api/demo/projects').flush({}, { status: 401, statusText: 'Unauthorized' });
    backend.expectOne('/api/demo/auth/refresh').flush(tokenBody('access-2'));
    backend.expectOne('/api/demo/projects').flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(await result).toBe(401);
    backend.expectNone('/api/demo/auth/refresh');
  });

  it('signs out to the login page with returnUrl when the refresh fails, without ending the site session', async () => {
    const { http, backend, auth, router } = setup();
    const siteAuth = TestBed.inject(AuthService);
    const ended = vi.spyOn(siteAuth, 'sessionEnded');
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    await signIn(auth, backend);
    const result = firstValueFrom(http.get('/api/demo/projects')).catch(() => 'failed');
    backend.expectOne('/api/demo/projects').flush({}, { status: 401, statusText: 'Unauthorized' });
    backend.expectOne('/api/demo/auth/refresh').flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(await result).toBe('failed');
    expect(auth.isLoggedIn()).toBe(false);
    expect(auth.token()).toBeNull();
    expect(navigate).toHaveBeenCalledWith([DEMO_LOGIN], expect.objectContaining({ queryParams: expect.objectContaining({ returnUrl: expect.any(String) }) }));
    expect(ended).not.toHaveBeenCalled();
  });

  it('logout clears the client state and asks the API to drop the refresh cookie', async () => {
    const { backend, auth } = setup();
    await signIn(auth, backend);
    const done = firstValueFrom(auth.logout());
    expect(auth.token()).toBeNull();
    const request = backend.expectOne('/api/demo/auth/logout');
    expect(request.request.withCredentials).toBe(true);
    request.flush(null, { status: 204, statusText: 'No Content' });
    await done;
    expect(auth.user()).toBeNull();
  });

  it('never keeps the token in localStorage or sessionStorage', async () => {
    const { backend, auth } = setup();
    await signIn(auth, backend, 'secret-access-token');
    const stored = JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage });
    expect(stored).not.toContain('secret-access-token');
  });
});

describe('login demo: guard and returnUrl', () => {
  const run = (url: string) => TestBed.runInInjectionContext(() => demoAuthGuard({} as never, { url } as never));

  it('lets a signed-in user through', async () => {
    const { backend, auth } = setup();
    await signIn(auth, backend);
    expect(run('/demo/login-flow/reports')).toBe(true);
  });

  it('after a reload tries one quiet refresh, then sends a signed-out visitor to login with returnUrl', async () => {
    const { backend, router } = setup();
    const result = run('/demo/login-flow/reports') as Observable<boolean | UrlTree>;
    expect(isObservable(result)).toBe(true);
    const value = firstValueFrom(result);
    backend.expectOne('/api/demo/auth/refresh').flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(router.serializeUrl((await value) as UrlTree)).toBe('/demo/login-flow/login?returnUrl=%2Fdemo%2Flogin-flow%2Freports');
  });

  it('accepts only demo pages as returnUrl', () => {
    expect(safeDemoReturnUrl('/demo/login-flow/reports')).toBe('/demo/login-flow/reports');
    for (const bad of ['https://evil.example', '//evil.example', '/admin', '/demo/login-flow/login', null])
      expect(safeDemoReturnUrl(bad)).toBe('/demo/login-flow/projects');
  });
});

describe('login demo: login form', () => {
  it('shows inline errors and keeps the button disabled while the request is pending', async () => {
    const { backend } = setup();
    TestBed.inject(I18nService).lang.set('en');
    await firstValueFrom(TestBed.inject(TranslocoService).load('en'));
    const fixture = TestBed.createComponent(DemoLoginPage);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const button = el.querySelector<HTMLButtonElement>('button[type=submit]')!;

    button.click();
    fixture.detectChanges();
    expect(el.querySelectorAll('.field-error').length).toBe(2);
    backend.expectNone('/api/demo/auth/token');

    const email = el.querySelector<HTMLInputElement>('#demo-email')!;
    const password = el.querySelector<HTMLInputElement>('#demo-password')!;
    email.value = 'demo@devpath.dev'; email.dispatchEvent(new Event('input'));
    password.value = 'Demo1234'; password.dispatchEvent(new Event('input'));
    button.click();
    fixture.detectChanges();
    expect(button.disabled).toBe(true);
    backend.expectOne('/api/demo/auth/token').flush({}, { status: 401, statusText: 'Unauthorized' });
    fixture.detectChanges();
    expect(button.disabled).toBe(false);
    expect(el.querySelector('.callout-danger')?.textContent).toContain('incorrect');
  });
});
