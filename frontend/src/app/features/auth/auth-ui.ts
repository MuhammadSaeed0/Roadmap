import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { AbstractControl, FormControl, ReactiveFormsModule, ValidationErrors, ValidatorFn } from '@angular/forms';
import { ApiError } from '../../core/api-error';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/pipes';
import { IconComponent } from '../../shared/icon.component';

export const PASSWORD_MIN_LENGTH = 8;

/** At least 8 characters with a letter and a digit. The API enforces the same rules. */
export const passwordStrength: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value = String(control.value ?? '');
  if (!value) return null; // `required` reports empty values
  const strong = value.length >= PASSWORD_MIN_LENGTH && /\p{L}/u.test(value) && /\d/.test(value);
  return strong ? null : { passwordWeak: true };
};

/** Group validator: `confirm` must equal `password`. The error is set on the group. */
export function matchingPasswords(password = 'password', confirm = 'confirmPassword'): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const a = group.get(password)?.value;
    const b = group.get(confirm)?.value;
    return a && b && a !== b ? { passwordMismatch: true } : null;
  };
}

/**
 * A phone number as typed on a phone, in the international form (+ and up to 15 digits), or null. Spaces, dashes,
 * dots and brackets are ignored, Arabic-Indic digits count, "00" works like "+", and an Egyptian mobile written the
 * local way (01x xxxx xxxx) gets +20. The API applies the same rules (Services/PhoneNumbers.cs).
 */
export function normalisePhone(input: string | null | undefined): string | null {
  const value = (input ?? '').trim();
  if (!value || value.length > 30) return null;
  let digits = '';
  let plus = false;
  for (const raw of value) {
    const code = raw.charCodeAt(0);
    const c = code >= 0x660 && code <= 0x669 ? String(code - 0x660) : code >= 0x6f0 && code <= 0x6f9 ? String(code - 0x6f0) : raw;
    if (/[0-9]/.test(c)) digits += c;
    else if (c === '+' && !digits && !plus) plus = true;
    else if (!/[\s\-.()‎‏]/.test(c)) return null;
  }
  if (!plus && digits.startsWith('00')) { digits = digits.slice(2); plus = true; }
  if (!plus) {
    if (digits.length === 11 && digits.startsWith('01')) digits = '20' + digits.slice(1);
    else return null;
  }
  if (digits.length === 13 && digits.startsWith('2001')) digits = '20' + digits.slice(3);
  if (digits.length < 8 || digits.length > 15 || digits.startsWith('0')) return null;
  if (digits.startsWith('201') && digits.length !== 12) return null;
  return '+' + digits;
}

/** The control holds a phone number with its country code (see normalisePhone); `required` reports empty values. */
export const phoneNumber: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value = String(control.value ?? '');
  return !value.trim() || normalisePhone(value) ? null : { phone: true };
};

export const NAME_MIN_LENGTH = 3;
export const NAME_MAX_LENGTH = 100;

/** At least 3 characters once trimmed (the API's Services/SignUpRules.cs checks the same); `required` reports empty values. */
export const nameLength: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value = String(control.value ?? '').trim();
  if (!String(control.value ?? '')) return null;
  if (!value) return { required: true };
  if (value.length < NAME_MIN_LENGTH) return { tooShort: true };
  return value.length > NAME_MAX_LENGTH ? { tooLong: true } : null;
};

/** something@something.something without spaces: the same shape the API checks. */
export const emailShape: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value = String(control.value ?? '').trim();
  return !value || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value) ? null : { email: true };
};

/** A field's message: a translation key and its parameters. */
export interface FieldMessage { key: string; params?: Record<string, number> }

/**
 * The message for a control's first error. The form's own checks and the codes the API returns for the same rule
 * (`server` errors, from Services/SignUpRules.cs) give the same message, so the visitor reads one wording either way.
 */
export function fieldMessage(errors: ValidationErrors | null | undefined): FieldMessage | null {
  if (!errors) return null;
  const server = typeof errors['server'] === 'string' ? errors['server'] : null;
  if (errors['required'] || server === 'required') return { key: 'validation.required' };
  if (errors['tooShort'] || server === 'too_short') return { key: 'validation.nameShort', params: { min: NAME_MIN_LENGTH } };
  if (errors['tooLong'] || errors['maxlength'] || server === 'too_long') return { key: 'validation.maxLength', params: { max: NAME_MAX_LENGTH } };
  if (errors['email'] || server === 'invalid_email') return { key: 'validation.email' };
  if (errors['passwordWeak'] || server === 'weak') return { key: 'validation.passwordWeak' };
  if (errors['passwordMismatch'] || server === 'mismatch') return { key: 'validation.passwordMismatch' };
  if (errors['phone'] || server === 'invalid_phone') return { key: 'validation.phone' };
  return { key: 'validation.invalid' };
}

/** The `auth.errors.*` key suffix for a failed auth call: the API's error code, "offline", or "generic". */
export function authErrorKey(i18n: I18nService, error: unknown): string {
  const e = ApiError.from(error);
  const code = e.isOffline ? 'offline' : e.code;
  return i18n.has(`auth.errors.${code}`) ? code : 'generic';
}

/** Trimmed, lower-cased email. */
export const normaliseEmail = (value: string): string => value.trim().toLowerCase();

/** Centred card used by every account page, with the app's brand mark on top. */
@Component({
  selector: 'app-auth-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card auth-card" [attr.aria-labelledby]="headingId">
      <span class="brand-mark auth-mark" aria-hidden="true">
        <svg viewBox="0 0 32 32" width="40" height="40"><defs><linearGradient id="auth-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="var(--accent)" /><stop offset="1" stop-color="var(--accent-2)" /></linearGradient></defs>
          <rect width="32" height="32" rx="9" fill="url(#auth-bg)" />
          <path d="M9 21.5 14 16l-5-5.5M16.5 22h7" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </span>
      <h1 [id]="headingId" class="auth-title" tabindex="-1">{{ heading() }}</h1>
      @if (subtitle()) { <p class="auth-subtitle">{{ subtitle() }}</p> }
      <ng-content />
    </section>
  `,
})
export class AuthCardComponent {
  readonly heading = input.required<string>();
  readonly subtitle = input('');
  protected readonly headingId = 'auth-heading';
}

/** Password input with a show/hide toggle. The toggle is a real button, so it works with the keyboard. */
@Component({
  selector: 'app-password-input',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, IconComponent, TranslatePipe],
  template: `
    <div class="password-input">
      <input class="input" [id]="inputId()" [type]="visible() ? 'text' : 'password'" [formControl]="control()"
             [attr.autocomplete]="autocomplete()" [attr.aria-invalid]="invalid()" [attr.aria-describedby]="describedBy() || null"
             autocapitalize="off" spellcheck="false" />
      <button type="button" class="icon-btn password-toggle" (click)="visible.set(!visible())"
              [attr.aria-label]="(visible() ? 'auth.hidePassword' : 'auth.showPassword') | t" [attr.aria-pressed]="visible()"
              [attr.aria-controls]="inputId()">
        <app-icon [name]="visible() ? 'eye-off' : 'eye'" [size]="17" />
      </button>
    </div>
  `,
})
export class PasswordInputComponent {
  readonly control = input.required<FormControl<string>>();
  readonly inputId = input.required<string>();
  readonly autocomplete = input<'current-password' | 'new-password'>('current-password');
  readonly invalid = input(false);
  readonly describedBy = input('');
  protected readonly visible = signal(false);
}
