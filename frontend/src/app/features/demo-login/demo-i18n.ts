import { EnvironmentProviders, Injectable, Provider, computed, effect, inject, isDevMode, provideEnvironmentInitializer, signal } from '@angular/core';
import { Translation, TranslocoLoader, TranslocoService, provideTransloco } from '@jsverse/transloco';
import { from, Observable } from 'rxjs';
import { I18nService, Lang } from '../../core/i18n/i18n.service';

/**
 * Transloco for the login demo only. The rest of the site keeps its own dictionaries (core/i18n); these providers sit
 * on the demo's lazy routes (demo.routes.ts), so Transloco and both translation files load only when the demo opens.
 *
 * The language is not the demo's own: it follows the site's (I18nService), which already sets <html lang> and
 * <html dir>, keeps ?lang= in step and saves the devpath.lang cookie the server reads. The demo's switch calls
 * I18nService.setLang, and the effect below hands every change to Transloco.
 */

/** Each language is its own chunk, fetched the first time it is shown. */
@Injectable()
export class DemoTranslationLoader implements TranslocoLoader {
  getTranslation(lang: string): Observable<Translation> {
    return from(lang === 'ar'
      ? import('./i18n/ar').then(m => m.DEMO_AR)
      : import('./i18n/en').then(m => m.DEMO_EN));
  }
}

export type Digits = 'latn' | 'arab';
export const DIGITS_KEY = 'devpath.demo.digits';

function savedDigits(): Digits {
  try { return localStorage.getItem(DIGITS_KEY) === 'arab' ? 'arab' : 'latn'; } catch { return 'latn'; }
}

/**
 * Numbers, dates and plural forms for the demo, in the site's language and the visitor's digit style.
 * - Western digits (123) by default; Arabic-Indic (١٢٣) is a saved choice, and it applies to Arabic only.
 * - Formatting goes through Intl with numberingSystem, never by replacing characters in a string.
 * - plural() returns the form's key (zero, one, two, few, many or other) for Intl.PluralRules of the language;
 *   0 always uses the explicit "zero" form (every plural text has one), as English has no zero category of its own.
 */
@Injectable()
export class DemoLocale {
  private readonly i18n = inject(I18nService);
  readonly lang = this.i18n.lang;
  readonly digits = signal<Digits>(savedDigits());
  readonly numberingSystem = computed<Digits>(() => (this.lang() === 'ar' ? this.digits() : 'latn'));
  private readonly tag = computed(() => (this.lang() === 'ar' ? 'ar-EG' : 'en-GB'));

  setLang(lang: Lang): void { this.i18n.setLang(lang); }

  setDigits(digits: Digits): void {
    this.digits.set(digits);
    try { localStorage.setItem(DIGITS_KEY, digits); } catch { /* not remembered, still shown */ }
  }

  number(value: number, options: Intl.NumberFormatOptions = {}): string {
    return new Intl.NumberFormat(this.tag(), { ...options, numberingSystem: this.numberingSystem() }).format(value);
  }

  date(value: Date, options: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' }): string {
    return new Intl.DateTimeFormat(this.tag(), { ...options, numberingSystem: this.numberingSystem() }).format(value);
  }

  /**
   * `shown` is the language of the text on screen (the transloco directive's currentLang): while the other language
   * is still loading, the form is chosen for the text that is actually there, so no key goes missing.
   */
  plural(key: string, n: number, shown: string = this.lang()): string {
    if (n === 0) return `${key}.zero`;
    return `${key}.${new Intl.PluralRules(shown === 'ar' ? 'ar-EG' : 'en-GB').select(n)}`;
  }
}

export function provideDemoI18n(): (Provider | EnvironmentProviders)[] {
  return [
    provideTransloco({
      config: {
        availableLangs: ['en', 'ar'],
        defaultLang: 'en',
        reRenderOnLangChange: true,
        prodMode: !isDevMode(),
        // No fallback: a missing key shows as the key itself, and demo-i18n.spec.ts fails on it.
        missingHandler: { useFallbackTranslation: false, logMissingKey: true },
      },
      loader: DemoTranslationLoader,
    }),
    // TranslocoService is providedIn: 'root'. Listed here, it is created in the demo's route injector, next to the
    // config, loader and transpiler above, instead of in the root injector where none of them exist.
    TranslocoService,
    DemoLocale,
    provideEnvironmentInitializer(() => {
      const transloco = inject(TranslocoService);
      const i18n = inject(I18nService);
      transloco.setActiveLang(i18n.lang());
      effect(() => { transloco.setActiveLang(i18n.lang()); });
    }),
  ];
}
