import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { I18nService } from '../../core/i18n/i18n.service';
import SignUpPage from './sign-up.page';

describe('SignUpPage', () => {
  let signUp: ReturnType<typeof vi.fn>;

  async function render(lang: 'en' | 'ar' = 'en') {
    signUp = vi.fn().mockResolvedValue(undefined);
    TestBed.configureTestingModule({
      imports: [SignUpPage],
      providers: [provideRouter([]),
        { provide: AuthService, useValue: { signUp, approved: () => false, displayName: () => 'Sara' } }],
    });
    TestBed.inject(I18nService).lang.set(lang);
    const fixture = TestBed.createComponent(SignUpPage);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const refresh = async () => { fixture.detectChanges(); await fixture.whenStable(); await Promise.resolve(); fixture.detectChanges(); };
    const type = async (id: string, value: string) => {
      const input = el.querySelector<HTMLInputElement>('#' + id)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
      input.dispatchEvent(new Event('blur'));
      await refresh();
    };
    const submit = async () => { el.querySelector<HTMLButtonElement>('button[type=submit]')!.click(); await refresh(); };
    const errors = () => [...el.querySelectorAll('.field-error')].map((e) => e.textContent!.trim());
    return { el, type, submit, errors, refresh };
  }

  afterEach(() => document.body.replaceChildren());

  it('shows a message under every required field when the empty form is sent, and focuses the first', async () => {
    const { el, submit, errors } = await render();
    await submit();
    expect(signUp).not.toHaveBeenCalled();
    expect(errors()).toEqual(['This field is required.', 'This field is required.', 'This field is required.', 'This field is required.']);
    expect(el.querySelector('#su-name')!.getAttribute('aria-invalid')).toBe('true');
    expect(el.querySelector('#su-name')!.getAttribute('aria-describedby')).toBe('su-name-err');
    expect(el.querySelector('#su-phone')!.getAttribute('aria-invalid')).toBe('false');   // optional
    expect(document.activeElement?.id).toBe('su-name');
    expect((el.querySelector('button[type=submit]') as HTMLButtonElement).disabled).toBe(false);
  });

  it('focuses the first wrong field in page order: the password comes before the phone', async () => {
    const { el, type, submit } = await render();
    await type('su-name', 'Sara Ali');
    await type('su-email', 'sara@example.com');
    await type('su-password', 'onlyletters');
    await type('su-confirm', 'onlyletters');
    await type('su-phone', '12');
    await submit();
    expect(signUp).not.toHaveBeenCalled();
    expect(document.activeElement?.id).toBe('su-password');
    expect(el.querySelector('#su-phone')!.getAttribute('aria-invalid')).toBe('true');
    expect(el.querySelector('#su-phone')!.getAttribute('aria-describedby')).toBe('su-phone-help');
  });

  it('checks each field when the visitor leaves it, and keeps what was typed', async () => {
    const { el, type, errors } = await render();
    await type('su-name', 'Al');
    expect(errors()).toEqual(['Enter at least 3 characters.']);
    await type('su-email', 'sara@example');
    await type('su-password', 'onlyletters');
    await type('su-confirm', 'different1');
    expect(errors()).toEqual(['Enter at least 3 characters.', 'Enter a valid email address.',
      'Use at least 8 characters, with a letter and a number.', 'The passwords don’t match.']);
    expect(el.querySelector<HTMLInputElement>('#su-email')!.value).toBe('sara@example');
  });

  it('signs up without a phone number', async () => {
    const { type, submit, errors } = await render();
    await type('su-name', 'Sara Ali');
    await type('su-email', 'Sara@Example.com ');
    await type('su-password', 'secret123');
    await type('su-confirm', 'secret123');
    await submit();
    expect(errors()).toEqual([]);
    expect(signUp).toHaveBeenCalledWith({ fullName: 'Sara Ali', email: 'sara@example.com', phone: null, password: 'secret123', confirmPassword: 'secret123' });
  });

  it('shows the API’s codes as the same messages under the same fields', async () => {
    const { el, type, submit, errors } = await render('ar');
    signUp.mockRejectedValue(new HttpErrorResponse({ status: 400, error: { code: 'validation_failed', fields: { fullName: 'too_short', email: 'invalid' } } }));
    await type('su-name', 'Sara Ali');
    await type('su-email', 'sara@example.com');
    await type('su-password', 'secret123');
    await type('su-confirm', 'secret123');
    await submit();
    expect(errors()).toEqual(['اكتب 3 حروف على الأقل.', 'اكتب إيميل صحيح، زي name@example.com.']);
    expect(el.querySelector('.callout-danger')).toBeNull();
    expect(el.querySelector<HTMLInputElement>('#su-name')!.value).toBe('Sara Ali');
    expect(document.activeElement?.id).toBe('su-name');
  });
});
