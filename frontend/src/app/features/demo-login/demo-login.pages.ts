import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { API_BASE_URL } from '../../core/api.service';
import { TranslocoDirective } from '@jsverse/transloco';
import { IconComponent } from '../../shared/icon.component';
import { DEMO_HOME, DEMO_LOGIN, DemoAuthService, DemoTrace, safeDemoReturnUrl } from './demo-auth';
import { DemoLocale } from './demo-i18n';

interface DemoProject { id: number; name: string; openTasks: number; }

/**
 * The frame around every demo page: what the demo shows, the demo account, the demo's own navigation, and a live
 * panel with each API call (method, path, status) and the seconds left on the access token.
 */
@Component({
  selector: 'app-demo-frame',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive, IconComponent, TranslocoDirective],
  template: `
    <div class="demo-page stack" *transloco="let t; currentLang as shown">
      <header class="card demo-intro stack-sm">
        <p class="demo-eyebrow muted small"><app-icon name="lock" [size]="14" /> {{ t('eyebrow') }}</p>
        <h1 class="demo-title">{{ t('title') }}</h1>
        <p class="muted">{{ t('intro') }}</p>
        <p class="demo-account small">
          {{ t('account') }} <code dir="ltr">demo&#64;devpath.dev</code> · <code dir="ltr">Demo1234</code>
        </p>
      </header>

      <nav class="demo-nav" [attr.aria-label]="t('title')">
        <a [routerLink]="home + '/projects'" routerLinkActive="active">{{ t('navProjects') }}</a>
        <a [routerLink]="home + '/reports'" routerLinkActive="active">{{ t('navReports') }}</a>
        @if (auth.user(); as user) {
          <span class="demo-who small muted">{{ t('signedInAs', { name: user.name }) }}</span>
          <button type="button" class="btn btn-secondary btn-sm" (click)="logout()"><app-icon name="log-out" [size]="14" /> {{ t('logout') }}</button>
        } @else {
          <a [routerLink]="login" routerLinkActive="active">{{ t('navLogin') }}</a>
        }
      </nav>

      <section class="demo-settings" [attr.aria-label]="t('settings')">
        <div class="demo-setting">
          <span id="demo-lang-label" class="small muted">{{ t('language') }}</span>
          <div class="segmented" role="group" aria-labelledby="demo-lang-label">
            <button type="button" lang="en" dir="ltr" [class.active]="loc.lang() === 'en'" [attr.aria-pressed]="loc.lang() === 'en'" (click)="loc.setLang('en')">English</button>
            <button type="button" lang="ar" dir="rtl" [class.active]="loc.lang() === 'ar'" [attr.aria-pressed]="loc.lang() === 'ar'" (click)="loc.setLang('ar')">العربية</button>
          </div>
        </div>
        @if (loc.lang() === 'ar') {
          <div class="demo-setting">
            <span id="demo-digits-label" class="small muted">{{ t('digits') }}</span>
            <div class="segmented" role="group" aria-labelledby="demo-digits-label">
              <button type="button" dir="ltr" [class.active]="loc.digits() === 'latn'" [attr.aria-pressed]="loc.digits() === 'latn'" (click)="loc.setDigits('latn')">123</button>
              <button type="button" dir="ltr" [class.active]="loc.digits() === 'arab'" [attr.aria-pressed]="loc.digits() === 'arab'" (click)="loc.setDigits('arab')">١٢٣</button>
            </div>
          </div>
        } @else {
          <p class="small muted demo-setting-hint">{{ t('digitsHint') }}</p>
        }
      </section>

      <ng-content />

      <section class="card demo-trace stack-sm" aria-live="polite">
        <div class="row-between">
          <h2 class="demo-trace-title">{{ t('traceTitle') }}</h2>
          @if (secondsLeft() !== null) {
            <span class="badge" dir="auto">{{ t(loc.plural('expiresIn', secondsLeft()!, shown), { n: loc.number(secondsLeft()!) }) }}</span>
          }
        </div>
        <p class="muted small">{{ t('traceHint') }}</p>
        @if (trace.entries().length === 0) {
          <p class="muted small">{{ t('traceEmpty') }}</p>
        } @else {
          <ol class="demo-trace-list" dir="ltr">
            @for (e of trace.entries(); track e.id) {
              <li [attr.data-ok]="e.status >= 200 && e.status < 300">
                <span class="muted">{{ e.time }}</span> <code>{{ e.method }} {{ e.path }}</code> → <strong>{{ e.status }}</strong>
                @if (e.retried) { <span class="badge">retry</span> }
              </li>
            }
          </ol>
        }
      </section>

      <p class="small muted">{{ t('lessonsHint') }}</p>
    </div>
  `,
})
export class DemoFrameComponent {
  protected readonly auth = inject(DemoAuthService);
  protected readonly trace = inject(DemoTrace);
  protected readonly loc = inject(DemoLocale);
  private readonly router = inject(Router);
  protected readonly home = DEMO_HOME;
  protected readonly login = DEMO_LOGIN;

  private readonly now = signal(Date.now());
  protected readonly secondsLeft = computed(() => {
    const at = this.auth.expiresAt();
    return at === null ? null : Math.max(0, Math.ceil((at - this.now()) / 1000));
  });

  constructor() {
    const timer = setInterval(() => this.now.set(Date.now()), 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  protected logout(): void {
    this.auth.logout().subscribe(() => void this.router.navigateByUrl(DEMO_LOGIN));
  }
}

/** The reactive login form: inline errors, and the button disabled while the request is pending. */
@Component({
  selector: 'app-demo-login-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, IconComponent, TranslocoDirective, DemoFrameComponent],
  template: `
    <app-demo-frame *transloco="let t; currentLang as shown">
      <section class="card demo-form-card">
        <h2 class="demo-section-title">{{ t('loginTitle') }}</h2>
        @if (returnUrl !== defaultUrl) { <p class="muted small">{{ t('returnHint') }} <code dir="ltr">{{ returnUrl }}</code></p> }
        @if (failed()) {
          <div class="callout callout-danger" role="alert"><app-icon name="alert" /><p>{{ t('invalid') }}</p></div>
        }
        <form class="stack" [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <div class="field">
            <label for="demo-email">{{ t('email') }}</label>
            <input id="demo-email" type="email" class="input" formControlName="email" autocomplete="off" inputmode="email" dir="ltr"
                   [attr.aria-invalid]="showError('email')" aria-describedby="demo-email-err" />
            @if (showError('email')) {
              <small id="demo-email-err" class="field-error">
                {{ t(form.controls.email.hasError('required') ? 'required' : 'emailInvalid') }}
              </small>
            }
          </div>
          <div class="field">
            <label for="demo-password">{{ t('password') }}</label>
            <input id="demo-password" type="password" class="input" formControlName="password" autocomplete="off" dir="ltr"
                   [attr.aria-invalid]="showError('password')" aria-describedby="demo-password-err" />
            @if (showError('password')) {
              <small id="demo-password-err" class="field-error">{{ t('required') }}</small>
            }
          </div>
          <button type="submit" class="btn btn-primary btn-block" [disabled]="pending()">
            @if (pending()) { <app-icon name="refresh" class="spin" [size]="16" /> {{ t('signingIn') }} }
            @else { {{ t('signIn') }} }
          </button>
        </form>
      </section>
    </app-demo-frame>
  `,
})
export class DemoLoginPage {
  private readonly auth = inject(DemoAuthService);
  private readonly router = inject(Router);
  protected readonly defaultUrl = safeDemoReturnUrl(null);
  protected readonly returnUrl = safeDemoReturnUrl(inject(ActivatedRoute).snapshot.queryParamMap.get('returnUrl'));

  protected readonly pending = signal(false);
  protected readonly failed = signal(false);
  private readonly submitted = signal(false);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  protected showError(name: 'email' | 'password'): boolean {
    const control = this.form.controls[name];
    return control.invalid && (control.touched || this.submitted());
  }

  protected submit(): void {
    this.submitted.set(true);
    this.failed.set(false);
    if (this.form.invalid || this.pending()) return;
    this.pending.set(true);
    const { email, password } = this.form.getRawValue();
    this.auth.login(email, password).subscribe({
      next: () => void this.router.navigateByUrl(this.returnUrl),
      error: () => { this.failed.set(true); this.pending.set(false); },
    });
  }
}

/** A guarded page: loads the demo projects with the bearer token (the interceptor adds it and handles 401). */
@Component({
  selector: 'app-demo-projects-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, TranslocoDirective, DemoFrameComponent],
  template: `
    <app-demo-frame *transloco="let t; currentLang as shown">
      <section class="card stack-sm">
        <div class="row-between">
          <h2 class="demo-section-title">{{ t('projectsTitle') }}</h2>
          <button type="button" class="btn btn-secondary btn-sm" (click)="load()" [disabled]="loading()">
            <app-icon name="refresh" [size]="14" [class.spin]="loading()" /> {{ t('reload') }}
          </button>
        </div>
        <p class="muted small">{{ t('reloadHint') }}</p>
        @if (error()) {
          <div class="callout callout-danger" role="alert"><app-icon name="alert" /><p>{{ t('loadError') }}</p></div>
        }
        <ul class="demo-projects">
          @for (p of projects(); track p.id) {
            <li><span>{{ translatedNames.has(p.id) ? t('projectNames.' + p.id) : p.name }}</span> <span class="badge">{{ t(loc.plural('openTasks', p.openTasks, shown), { n: loc.number(p.openTasks) }) }}</span></li>
          }
        </ul>
      </section>
    </app-demo-frame>
  `,
})
export class DemoProjectsPage {
  // HttpClient directly, not the site's ApiService: the first, expected 401 must not reach the site's error handling.
  private readonly http = inject(HttpClient);
  private readonly url = `${inject(API_BASE_URL)}/demo/projects`;
  protected readonly loc = inject(DemoLocale);
  /** The demo API sends its three projects' names in English; the page shows them in the demo's language. */
  protected readonly translatedNames = new Set([1, 2, 3]);
  protected readonly projects = signal<DemoProject[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal(false);

  constructor() { this.load(); }

  protected load(): void {
    this.loading.set(true);
    this.error.set(false);
    this.http.get<DemoProject[]>(this.url).subscribe({
      next: list => { this.projects.set(list); this.loading.set(false); },
      // Only when the refresh failed too; the interceptor has already gone to the login page.
      error: () => { this.error.set(true); this.loading.set(false); },
    });
  }
}

/** A second guarded page, to try returnUrl: open it signed out, sign in, and land back here. */
@Component({
  selector: 'app-demo-reports-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslocoDirective, DemoFrameComponent],
  template: `
    <app-demo-frame *transloco="let t; currentLang as shown">
      <section class="card stack-sm">
        <h2 class="demo-section-title">{{ t('reportsTitle') }}</h2>
        <p class="muted">{{ t('reportsBody') }}</p>
        <h3 class="demo-subtitle">{{ t('weekTitle') }}</h3>
        <table class="table table-stack demo-week">
          <thead><tr><th scope="col">{{ t('colDay') }}</th><th scope="col">{{ t('colDone') }}</th><th scope="col">{{ t('colRate') }}</th></tr></thead>
          <tbody>
            @for (day of days; track day.daysAgo) {
              <tr>
                <td [attr.data-label]="t('colDay')">{{ loc.date(day.date) }}</td>
                <td [attr.data-label]="t('colDone')">{{ t(loc.plural('tasksDone', day.done, shown), { n: loc.number(day.done) }) }}</td>
                <td [attr.data-label]="t('colRate')">{{ loc.number(day.done / day.planned, { style: 'percent' }) }}</td>
              </tr>
            }
          </tbody>
        </table>
      </section>
    </app-demo-frame>
  `,
})
export class DemoReportsPage {
  protected readonly loc = inject(DemoLocale);
  /** Sample numbers chosen to show the plural forms: few (3 to 10), many (11 to 99) and zero. */
  protected readonly days = [
    { daysAgo: 0, done: 3, planned: 4 },
    { daysAgo: 1, done: 11, planned: 12 },
    { daysAgo: 2, done: 0, planned: 5 },
  ].map(d => ({ ...d, date: new Date(Date.now() - d.daysAgo * 86_400_000) }));
}
