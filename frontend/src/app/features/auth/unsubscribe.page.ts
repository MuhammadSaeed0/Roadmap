import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { TranslatePipe } from '../../core/i18n/pipes';
import { IconComponent } from '../../shared/icon.component';
import { AuthCardComponent } from './auth-ui';

/**
 * Opened from the weekly email's unsubscribe link (/unsubscribe?token=…), signed in or not. The token is only sent when
 * the person clicks the button, so mail scanners that open links can't unsubscribe anyone.
 */
@Component({
  selector: 'app-unsubscribe-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent, TranslatePipe, AuthCardComponent],
  template: `
    <app-auth-card [heading]="key('title') | t">
      @switch (state()) {
        @case ('ready') {
          <p class="auth-subtitle">{{ key('ready') | t }}</p>
          <button type="button" class="btn btn-primary btn-block" (click)="confirm()">{{ 'unsubscribe.confirm' | t }}</button>
        }
        @case ('working') {
          <p class="auth-subtitle" role="status"><app-icon name="refresh" class="spin" [size]="16" /> {{ 'unsubscribe.working' | t }}</p>
        }
        @case ('done') {
          <div class="callout callout-success" role="status"><app-icon name="check-circle" /><p>{{ key('done') | t }}</p></div>
          <a [routerLink]="auth.account() ? '/settings' : '/'" class="btn btn-secondary btn-block">
            {{ (auth.account() ? 'unsubscribe.toSettings' : 'unsubscribe.home') | t }}</a>
        }
        @case ('failed') {
          <div class="callout callout-danger" role="alert"><app-icon name="alert" /><p>{{ key('failed') | t }}</p></div>
          <a [routerLink]="auth.account() ? '/settings' : '/sign-in'" class="btn btn-primary btn-block">
            {{ (auth.account() ? 'unsubscribe.toSettings' : 'auth.signIn') | t }}</a>
        }
      }
    </app-auth-card>
  `,
})
export default class UnsubscribePage {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly query = inject(ActivatedRoute).snapshot.queryParamMap;
  private readonly token = this.query.get('token') ?? '';
  /** The comeback email's link says kind=comeback; the page then talks about that email (the token decides what turns off). */
  private readonly comeback = this.query.get('kind') === 'comeback';
  protected key(name: 'title' | 'ready' | 'done' | 'failed'): string { return `${this.comeback ? 'unsubscribeComeback' : 'unsubscribe'}.${name}`; }
  protected readonly state = signal<'ready' | 'working' | 'done' | 'failed'>(this.token ? 'ready' : 'failed');

  constructor() { void this.auth.restore(); }

  protected async confirm(): Promise<void> {
    this.state.set('working');
    try {
      await this.api.unsubscribeDigest(this.token);
      this.state.set('done');
    } catch {
      this.state.set('failed');
    }
  }
}
