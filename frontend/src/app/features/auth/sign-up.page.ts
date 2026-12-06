import { ChangeDetectionStrategy, Component, ElementRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiError } from '../../core/api-error';
import { safeReturnUrl } from '../../core/auth.guard';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/pipes';
import { AuthService } from '../../core/auth.service';
import { ToastService } from '../../core/ui-services';
import { IconComponent } from '../../shared/icon.component';
import {
  AuthCardComponent, authErrorKey, emailShape, FieldMessage, fieldMessage, matchingPasswords, nameLength, normaliseEmail,
  normalisePhone, PasswordInputComponent, passwordStrength, phoneNumber,
} from './auth-ui';

type Field = 'fullName' | 'email' | 'phone' | 'password' | 'confirmPassword';
/** In the order they appear on the page, so "the first field to fix" is the first one the visitor sees. */
const FIELDS: readonly Field[] = ['fullName', 'email', 'password', 'confirmPassword', 'phone'];
/** The input of each field, for moving to the first one that needs fixing. */
const INPUT_IDS: Record<Field, string> = { fullName: 'su-name', email: 'su-email', phone: 'su-phone', password: 'su-password', confirmPassword: 'su-confirm' };

/**
 * Creates an account. Every new account starts with empty progress, notes and videos.
 *
 * Each field shows its message under it once the visitor leaves it, and every field does on submit; the first field to
 * fix gets the focus. The API checks the same rules (Services/SignUpRules.cs) and answers with a code per field, which
 * shows here as the same message. Nothing the visitor typed is ever cleared. The phone number is optional.
 */
@Component({
  selector: 'app-sign-up-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, IconComponent, TranslatePipe, AuthCardComponent, PasswordInputComponent],
  template: `
    <app-auth-card [heading]="'auth.signUpTitle' | t" [subtitle]="'auth.signUpBody' | t">
        @if (errorCode(); as code) {
          <div class="callout callout-danger" role="alert">
            <app-icon name="alert" />
            <div>
              <p>{{ 'auth.errors.' + code | t }}</p>
              @if (code === 'email_taken') {
                <a routerLink="/sign-in" [queryParams]="returnParams">{{ 'auth.signInLink' | t }}</a>
              }
            </div>
          </div>
        }

        <form class="stack" [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <div class="field">
            <label for="su-name">{{ 'auth.fullName' | t }}</label>
            <input id="su-name" class="input" formControlName="fullName" autocomplete="name" maxlength="100"
                   [attr.aria-invalid]="!!message('fullName')" [attr.aria-describedby]="message('fullName') ? 'su-name-err' : null" />
            @if (message('fullName'); as m) {
              <small id="su-name-err" class="field-error">{{ m.key | t: m.params }}</small>
            }
          </div>

          <div class="field">
            <label for="su-email">{{ 'auth.email' | t }}</label>
            <input id="su-email" type="email" class="input" formControlName="email" autocomplete="email" inputmode="email" dir="ltr"
                   autocapitalize="off" spellcheck="false" maxlength="254"
                   [attr.aria-invalid]="!!message('email')" [attr.aria-describedby]="message('email') ? 'su-email-err' : null" />
            @if (message('email'); as m) {
              <small id="su-email-err" class="field-error">{{ m.key | t: m.params }}</small>
            }
          </div>

          <div class="field">
            <label for="su-password">{{ 'auth.password' | t }}</label>
            <app-password-input [control]="form.controls.password" inputId="su-password" autocomplete="new-password"
                                [invalid]="!!message('password')" describedBy="su-password-help" />
            @if (message('password'); as m) {
              <small id="su-password-help" class="field-error">{{ m.key | t: m.params }}</small>
            } @else {
              <small id="su-password-help" class="muted small">{{ 'auth.passwordHint' | t }}</small>
            }
          </div>

          <div class="field">
            <label for="su-confirm">{{ 'auth.confirmPassword' | t }}</label>
            <app-password-input [control]="form.controls.confirmPassword" inputId="su-confirm" autocomplete="new-password"
                                [invalid]="!!message('confirmPassword')" [describedBy]="message('confirmPassword') ? 'su-confirm-err' : ''" />
            @if (message('confirmPassword'); as m) {
              <small id="su-confirm-err" class="field-error">{{ m.key | t: m.params }}</small>
            }
          </div>

          <div class="field">
            <label for="su-phone">{{ 'auth.phone' | t }} <span class="muted small">{{ 'auth.optional' | t }}</span></label>
            <input id="su-phone" type="tel" class="input" formControlName="phone" autocomplete="tel" inputmode="tel" dir="ltr"
                   maxlength="30" placeholder="+20 10 1234 5678" [attr.aria-invalid]="!!message('phone')" aria-describedby="su-phone-help" />
            <small id="su-phone-help" [class]="message('phone') ? 'field-error' : 'muted small'">
              {{ (message('phone') ? 'validation.phone' : 'auth.phoneHint') | t }}
              <bdi dir="ltr" class="nowrap">+20 10 1234 5678</bdi>
            </small>
          </div>

          <button type="submit" class="btn btn-primary btn-block" [disabled]="busy()">
            @if (busy()) { <app-icon name="refresh" class="spin" [size]="16" /> {{ 'auth.signingUp' | t }} }
            @else { {{ 'auth.signUp' | t }} }
          </button>
        </form>

        <p class="auth-switch">
          {{ 'auth.haveAccount' | t }}
          <a routerLink="/sign-in" [queryParams]="returnParams">{{ 'auth.signInLink' | t }}</a>
        </p>
    </app-auth-card>
  `,
})
export default class SignUpPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly i18n = inject(I18nService);
  private readonly toast = inject(ToastService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  private readonly returnUrl = safeReturnUrl(inject(ActivatedRoute).snapshot.queryParamMap.get('returnUrl'));
  protected readonly returnParams = this.returnUrl !== '/' ? { returnUrl: this.returnUrl } : {};

  protected readonly busy = signal(false);
  protected readonly errorCode = signal<string | null>(null);
  private readonly submitted = signal(false);
  /** Bumped when a field is left or the API answers, so the OnPush template reads the messages again. */
  private readonly revision = signal(0);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    fullName: ['', [Validators.required, nameLength]],
    email: ['', [Validators.required, emailShape]],
    phone: ['', [phoneNumber]],
    password: ['', [Validators.required, Validators.maxLength(128), passwordStrength]],
    confirmPassword: ['', Validators.required],
  }, { validators: matchingPasswords(), updateOn: 'change' });

  constructor() {
    // A field is "left" on blur: Angular marks it touched, and the message shows from then on.
    this.form.events.pipe(takeUntilDestroyed()).subscribe(() => this.revision.update((n) => n + 1));
  }

  /** The message under a field, once the visitor has left it or tried to submit; null when it is fine. */
  protected message(name: Field): FieldMessage | null {
    this.revision();
    const control = this.form.controls[name];
    if (!control.touched && !this.submitted()) return null;
    if (name === 'confirmPassword' && control.valid && this.form.hasError('passwordMismatch')) return fieldMessage({ passwordMismatch: true });
    return control.invalid ? fieldMessage(control.errors) : null;
  }

  protected async submit(): Promise<void> {
    this.submitted.set(true);
    this.errorCode.set(null);
    this.form.markAllAsTouched();
    this.revision.update((n) => n + 1);
    if (this.form.invalid) { this.focusFirstError(); return; }
    this.busy.set(true);
    const { fullName, email, phone, password, confirmPassword } = this.form.getRawValue();
    try {
      await this.auth.signUp({
        fullName: fullName.trim(), email: normaliseEmail(email), phone: normalisePhone(phone), password, confirmPassword,
      });
      this.toast.success(this.i18n.t('auth.welcomeNew', { name: this.auth.displayName() }));
      // New accounts confirm their email first; the status page explains that.
      await this.router.navigateByUrl(this.auth.approved() ? this.returnUrl : '/account-status');
    } catch (e) {
      if (!this.showServerFields(e)) this.errorCode.set(authErrorKey(this.i18n, e));
    } finally {
      this.busy.set(false);
    }
  }

  /** The API's codes per field (Services/SignUpRules.cs) as the same messages under the same fields. */
  private showServerFields(error: unknown): boolean {
    const fields = ApiError.from(error).fields;
    const known = FIELDS.filter((f) => typeof fields[f] === 'string');
    if (known.length === 0) return false;
    for (const f of known) {
      const code = fields[f];
      // "invalid" names a different rule on each field.
      const server = code === 'invalid' ? (f === 'email' ? 'invalid_email' : 'invalid_phone') : code;
      this.form.controls[f].setErrors({ server });
    }
    this.revision.update((n) => n + 1);
    this.focusFirstError();
    return true;
  }

  /** Moves to the first field that needs fixing, so its message is read out and the visitor sees it. */
  private focusFirstError(): void {
    const first = FIELDS.find((f) => this.message(f));
    if (!first) return;
    queueMicrotask(() => this.host.nativeElement.querySelector<HTMLElement>(`#${INPUT_IDS[first]}`)?.focus());
  }
}
