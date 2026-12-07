import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { API_BASE_URL } from '../../core/api.service';
import { TranslatePipe } from '../../core/i18n/pipes';
import { IconComponent } from '../../shared/icon.component';
import { DEMO_HOME, DEMO_LOGIN, DemoAuthService, DemoTrace, safeDemoReturnUrl } from './demo-auth';

interface DemoProject { id: number; name: string; openTasks: number; }

/**
 * The frame around every demo page: what the demo shows, the demo account, the demo's own navigation, and a live
 * panel with each API call (method, path, status) and the seconds left on the access token.
 */
@Component({
  selector: 'app-demo-frame',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive, IconComponent, TranslatePipe],
  template: `
    <div class="demo-page stack">
      <header class="card demo-intro stack-sm">
        <p class="demo-eyebrow muted small"><app-icon name="lock" [size]="14" /> {{ 'demoLogin.eyebrow' | t }}</p>
        <h1 class="demo-title">{{ 'demoLogin.title' | t }}</h1>
        <p class="muted">{{ 'demoLogin.intro' | t }}</p>
        <p class="demo-account small">
          {{ 'demoLogin.account' | t }} <code dir="ltr">demo&#64;devpath.dev</code> · <code dir="ltr">Demo1234</code>
        </p>
      </header>

      <nav class="demo-nav" [attr.aria-label]="'demoLogin.title' | t">
        <a [routerLink]="home + '/projects'" routerLinkActive="active">{{ 'demoLogin.navProjects' | t }}</a>
        <a [routerLink]="home + '/reports'" routerLinkActive="active">{{ 'demoLogin.navReports' | t }}</a>
        @if (auth.user(); as user) {
          <span class="demo-who small muted">{{ 'demoLogin.signedInAs' | t: { name: user.name } }}</span>
          <button type="button" class="btn btn-secondary btn-sm" (click)="logout()"><app-icon name="log-out" [size]="14" /> {{ 'demoLogin.logout' | t }}</button>
        } @else {
          <a [routerLink]="login" routerLinkActive="active">{{ 'demoLogin.navLogin' | t }}</a>
        }
      </nav>

      <ng-content />

      <section class="card demo-trace stack-sm" aria-live="polite">
        <div class="row-between">
          <h2 class="demo-trace-title">{{ 'demoLogin.traceTitle' | t }}</h2>
          @if (secondsLeft() !== null) {
            <span class="badge" dir="auto">{{ 'demoLogin.expiresIn' | t: { n: secondsLeft() } }}</span>
          }
        </div>
        <p class="muted small">{{ 'demoLogin.traceHint' | t }}</p>
        @if (trace.entries().length === 0) {
          <p class="muted small">{{ 'demoLogin.traceEmpty' | t }}</p>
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

      <p class="small muted">{{ 'demoLogin.lessonsHint' | t }}</p>
    </div>
  `,
})
export class DemoFrameComponent {
  protected readonly auth = inject(DemoAuthService);
  protected readonly trace = inject(DemoTrace);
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
  imports: [ReactiveFormsModule, IconComponent, TranslatePipe, DemoFrameComponent],
  template: `
    <app-demo-frame>
      <section class="card demo-form-card">
        <h2 class="demo-section-title">{{ 'demoLogin.loginTitle' | t }}</h2>
        @if (returnUrl !== defaultUrl) { <p class="muted small">{{ 'demoLogin.returnHint' | t }} <code dir="ltr">{{ returnUrl }}</code></p> }
        @if (failed()) {
          <div class="callout callout-danger" role="alert"><app-icon name="alert" /><p>{{ 'demoLogin.invalid' | t }}</p></div>
        }
        <form class="stack" [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <div class="field">
            <label for="demo-email">{{ 'auth.email' | t }}</label>
            <input id="demo-email" type="email" class="input" formControlName="email" autocomplete="off" inputmode="email" dir="ltr"
                   [attr.aria-invalid]="showError('email')" aria-describedby="demo-email-err" />
            @if (showError('email')) {
              <small id="demo-email-err" class="field-error">
                {{ (form.controls.email.hasError('required') ? 'validation.required' : 'validation.email') | t }}
              </small>
            }
          </div>
          <div class="field">
            <label for="demo-password">{{ 'auth.password' | t }}</label>
            <input id="demo-password" type="password" class="input" formControlName="password" autocomplete="off" dir="ltr"
                   [attr.aria-invalid]="showError('password')" aria-describedby="demo-password-err" />
            @if (showError('password')) {
              <small id="demo-password-err" class="field-error">{{ 'validation.required' | t }}</small>
            }
          </div>
          <button type="submit" class="btn btn-primary btn-block" [disabled]="pending()">
            @if (pending()) { <app-icon name="refresh" class="spin" [size]="16" /> {{ 'auth.signingIn' | t }} }
            @else { {{ 'auth.signIn' | t }} }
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
  imports: [IconComponent, TranslatePipe, DemoFrameComponent],
  template: `
    <app-demo-frame>
      <section class="card stack-sm">
        <div class="row-between">
          <h2 class="demo-section-title">{{ 'demoLogin.projectsTitle' | t }}</h2>
          <button type="button" class="btn btn-secondary btn-sm" (click)="load()" [disabled]="loading()">
            <app-icon name="refresh" [size]="14" [class.spin]="loading()" /> {{ 'demoLogin.reload' | t }}
          </button>
        </div>
        <p class="muted small">{{ 'demoLogin.reloadHint' | t }}</p>
        @if (error()) {
          <div class="callout callout-danger" role="alert"><app-icon name="alert" /><p>{{ 'demoLogin.loadError' | t }}</p></div>
        }
        <ul class="demo-projects">
          @for (p of projects(); track p.id) {
            <li><span>{{ p.name }}</span> <span class="badge">{{ 'demoLogin.openTasks' | t: { n: p.openTasks } }}</span></li>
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
  imports: [TranslatePipe, DemoFrameComponent],
  template: `
    <app-demo-frame>
      <section class="card stack-sm">
        <h2 class="demo-section-title">{{ 'demoLogin.reportsTitle' | t }}</h2>
        <p class="muted">{{ 'demoLogin.reportsBody' | t }}</p>
      </section>
    </app-demo-frame>
  `,
})
export class DemoReportsPage {}
