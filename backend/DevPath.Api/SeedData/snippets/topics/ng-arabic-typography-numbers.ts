// Numbers, dates and plural forms for Arabic and English, with the user's digit choice.
@Injectable({ providedIn: 'root' })
export class AppLocale {
  readonly lang = signal<'en' | 'ar'>('ar');
  readonly digits = signal<'latn' | 'arab'>((localStorage.getItem('app.digits') as 'latn' | 'arab') ?? 'latn');
  private readonly tag = computed(() => (this.lang() === 'ar' ? 'ar-EG' : 'en-GB'));
  private readonly numbering = computed(() => (this.lang() === 'ar' ? this.digits() : 'latn'));

  number(value: number, options: Intl.NumberFormatOptions = {}): string {
    return new Intl.NumberFormat(this.tag(), { ...options, numberingSystem: this.numbering() }).format(value);
  }

  date(value: Date): string {
    return new Intl.DateTimeFormat(this.tag(), { dateStyle: 'long', numberingSystem: this.numbering() }).format(value);
  }

  /** zero, one, two, few, many or other: the key of the form a count needs. */
  plural(key: string, n: number, lang = this.lang()): string {
    if (n === 0) return `${key}.zero`;
    return `${key}.${new Intl.PluralRules(lang).select(n)}`;
  }
}

// new Intl.NumberFormat('ar-EG').format(1234.5)                            -> ١٬٢٣٤٫٥
// new Intl.NumberFormat('ar-EG', { numberingSystem: 'latn' }).format(1234.5) -> 1,234.5
