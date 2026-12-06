import { DOCUMENT } from '@angular/common';
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { ar } from './ar';
import { en, Translations } from './en';
import { SiteStatsService } from '../site-stats.service';

export type Lang = 'en' | 'ar';
type Params = Record<string, string | number | null | undefined>;

const STORAGE_KEY = 'devpath.lang';

/**
 * Saves the choice in localStorage and in the devpath.lang cookie, the copy the server reads to send each page in the
 * same language (Services/PageLanguage.cs). A year; the whole site; sent on same-site navigations only.
 */
export function saveLang(lang: Lang): void {
  try { localStorage.setItem(STORAGE_KEY, lang); } catch { /* storage unavailable: preference just isn't remembered */ }
  if (typeof document === 'undefined') return;
  const secure = typeof location !== 'undefined' && location.protocol === 'https:' ? '; secure' : '';
  document.cookie = `${STORAGE_KEY}=${lang}; max-age=31536000; path=/; samesite=lax${secure}`;
}
const dictionaries: Record<Lang, Translations> = { en, ar };
/** Sections registered by lazily loaded pages (see registerTranslations). */
const extensions: Record<Lang, Record<string, unknown>> = { en: {}, ar: {} };

/**
 * Adds translation sections that ship with a lazily loaded part of the app (the code editor, the playground)
 * instead of with the first download. Call it at the top of the module that uses them.
 */
export function registerTranslations(enSections: object, arSections: object): void {
  Object.assign(extensions.en, enSections);
  Object.assign(extensions.ar, arSections);
}

function find(lang: Lang, key: string): unknown {
  return lookup(dictionaries[lang], key) ?? lookup(extensions[lang], key);
}

/**
 * Lightweight translation service.
 * - `lang` is a signal, so every template that reads a translation re-renders when it changes.
 * - Switching language updates <html lang> and <html dir> (ltr/rtl) and is saved in localStorage.
 * - Learning content comes from the API in both languages; `pick()` chooses the right field.
 */
@Injectable({ providedIn: 'root' })
export class I18nService {
  private readonly document = inject(DOCUMENT);
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  /** The site's numbers, for titles and descriptions that mention them ({phases}, {topics}…). */
  private readonly siteStats = inject(SiteStatsService);

  readonly lang = signal<Lang>(initialLang());
  readonly dir = computed(() => (this.lang() === 'ar' ? 'rtl' : 'ltr'));
  readonly isRtl = computed(() => this.lang() === 'ar');
  /** Arabic month/day names with Western digits — easier to read next to code and percentages. */
  readonly locale = computed(() => (this.lang() === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB'));
  /** Translation key of the page being shown (set by the shell from the route); the browser tab reads "Page · DevPath". */
  readonly pageKey = signal<string | null>(null);
  /** Translation key of the page's meta description (route data.descriptionKey); null = the site's description. */
  readonly descriptionKey = signal<string | null>(null);
  /**
   * A page's own name in both languages (a topic's title), shown in the browser tab instead of the route's pageKey;
   * the shell clears it on every navigation and the page sets it once its data arrives.
   */
  readonly pageName = signal<{ en: string; ar: string } | null>(null);

  constructor() {
    effect(() => {
      const lang = this.lang();
      const html = this.document.documentElement;
      html.lang = lang;
      html.dir = this.dir();
      const app = dictionaries[lang].app.fullName;
      const page = this.pageKey();
      // Texts with the site's numbers ({topics}…) are filled from SiteStatsService; until the numbers are known, a
      // title that needs them falls back to the site name and a description to the site's own description.
      const numbers = this.siteStats.params() ?? undefined;
      const filled = (key: string) => this.t(key, numbers);
      const own = this.pageName();
      const pageName = own ? (lang === 'ar' && own.ar.trim() ? own.ar : own.en) : page ? filled(page) : '';
      const name = pageName.includes('{') ? '' : pageName;
      const wanted = filled(this.descriptionKey() ?? 'app.description');
      const description = wanted.includes('{') ? this.t('app.description') : wanted;
      const title = !name || name === page ? app : name.includes(app) ? name : `${name} · ${app}`;
      this.meta.updateTag({ name: 'description', content: description });
      this.title.setTitle(title);
      // The link preview tags follow the page's language too (the server writes them for crawlers; see PageLanguage.cs).
      this.meta.updateTag({ property: 'og:title', content: title });
      this.meta.updateTag({ property: 'og:site_name', content: app });
      this.meta.updateTag({ property: 'og:description', content: description });
      this.meta.updateTag({ property: 'og:locale', content: lang === 'ar' ? 'ar_EG' : 'en_US' });
      this.meta.updateTag({ property: 'og:locale:alternate', content: lang === 'ar' ? 'en_US' : 'ar_EG' });
      this.meta.updateTag({ name: 'twitter:title', content: title });
      this.meta.updateTag({ name: 'twitter:description', content: description });
    });
  }

  /**
   * The visitor's own choice (the EN/AR toggle): shown at once and remembered. A language picked from the browser on the
   * first visit is not saved, so it keeps following the browser until the visitor chooses.
   */
  setLang(lang: Lang): void {
    this.lang.set(lang);
    saveLang(lang);
    // A page opened as ?lang=ar (a shared or search link) keeps the parameter in step, so a reload or a copied
    // address opens in the language just chosen, not the one in the link.
    if (typeof location !== 'undefined' && typeof history !== 'undefined') {
      const url = new URL(location.href);
      if (url.searchParams.has('lang') && url.searchParams.get('lang') !== lang) {
        url.searchParams.set('lang', lang);
        history.replaceState(history.state, '', url);
      }
    }
  }

  toggle(): void {
    this.setLang(this.lang() === 'en' ? 'ar' : 'en');
  }

  /** Translate a dotted key such as "nav.dashboard", replacing {placeholders}. */
  t(key: string, params?: Params): string {
    const value = find(this.lang(), key) ?? find('en', key);
    if (typeof value !== 'string') return key;
    return this.bidi(params ? interpolate(value, params) : value);
  }

  /** Whether a key exists (used for optional translations such as API error codes). */
  has(key: string): boolean {
    return typeof find(this.lang(), key) === 'string';
  }

  /** Pick the English or Arabic version of a field; falls back to English when Arabic is empty. */
  pick(en: string | null | undefined, ar: string | null | undefined): string {
    return this.lang() === 'ar' ? this.bidi(ar || en || '') : (en || ar || '');
  }

  /**
   * In right-to-left text, neutral characters next to Latin words get reordered:
   * "C#" shows as "#C", ".NET" as "NET." and "First()" as "()First". Adding an
   * invisible left-to-right mark (U+200E) keeps them attached to the Latin word.
   */
  private bidi(text: string): string {
    if (this.lang() !== 'ar' || !text) return text;
    return text
      .replace(/([A-Za-z])#/g, '$1#‎')
      .replace(/(^|[\s(«])\.([A-Za-z])/g, '$1‎.$2')
      .replace(/([A-Za-z0-9_])(\(\)|\[\]|<T>)/g, '$1$2‎')
      // "409 Conflict" would otherwise render as "Conflict 409"
      .replace(/(^|[\s(])(\d+(?:\.\d+)?)(?=\s+[A-Za-z])/g, '$1‎$2');
  }

  /** Read `${field}En` / `${field}Ar` from an object. */
  loc(obj: object | null | undefined, field: string): string {
    if (!obj) return '';
    const record = obj as Record<string, unknown>;
    return this.pick(record[`${field}En`] as string | null, record[`${field}Ar`] as string | null);
  }

  /**
   * Translate a server "reason" (code + params). Params that come in En/Ar pairs
   * (en/ar, projectEn/projectAr) are collapsed into the current language.
   */
  reason(prefix: string, code: string, params: Record<string, string> | null | undefined): string {
    const p: Params = { ...(params ?? {}) };
    const localized = this.pick(params?.['en'], params?.['ar']);
    if (localized) { p['title'] = localized; p['name'] = localized; }
    if (params?.['projectEn']) p['project'] = this.pick(params['projectEn'], params['projectAr']);
    return this.t(`${prefix}.${code}`, p);
  }

  /** Message for an API error code, falling back to a generic message. */
  errorMessage(error: { code: string; status?: number } | null | undefined): string {
    if (!error) return '';
    return this.has(`errors.codes.${error.code}`) ? this.t(`errors.codes.${error.code}`) : this.t('errors.generic');
  }

  formatNumber(value: number, maxFractionDigits = 0): string {
    return new Intl.NumberFormat(this.locale(), { maximumFractionDigits: maxFractionDigits }).format(value);
  }

  formatDate(value: string | Date | null | undefined, style: 'short' | 'medium' | 'long' = 'medium'): string {
    if (!value) return '';
    // Date-only strings ("2026-10-19") are local dates, not UTC midnight.
    const date = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00`) : new Date(value);
    const options: Intl.DateTimeFormatOptions =
      style === 'short' ? { day: 'numeric', month: 'short' }
      : style === 'long' ? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }
      : { day: 'numeric', month: 'short', year: 'numeric' };
    return new Intl.DateTimeFormat(this.locale(), options).format(date);
  }

  /** "3 days ago", "in 2 days" … */
  formatRelative(value: string | Date): string {
    const diffMs = new Date(value).getTime() - Date.now();
    const rtf = new Intl.RelativeTimeFormat(this.locale(), { numeric: 'auto' });
    const minutes = Math.round(diffMs / 60000);
    if (Math.abs(minutes) < 60) return rtf.format(minutes, 'minute');
    const hours = Math.round(minutes / 60);
    if (Math.abs(hours) < 24) return rtf.format(hours, 'hour');
    return rtf.format(Math.round(hours / 24), 'day');
  }

  /** 95 → "1 h 35 min" */
  formatDuration(minutes: number): string {
    if (minutes < 60) return this.t('common.minutes', { n: minutes });
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return m === 0 ? this.t('common.hours', { n: h }) : `${this.t('common.hours', { n: h })} ${this.t('common.minutes', { n: m })}`;
  }
}

/**
 * The language a page opens in. Mirrored in public/boot.js (before the app starts) and Services/PageLanguage.cs (the
 * server, which can't read localStorage):
 * 1. ?lang=ar|en in the address: a link's choice (YouTube descriptions use ?lang=ar or ?lang=en), saved like the toggle;
 * 2. the saved choice (devpath.lang);
 * 3. the language the server sent the page in (<html lang>): it reads the saved cookie and then the browser's
 *    Accept-Language, so the app never disagrees with the page it arrived in;
 * 4. Arabic. The EN / العربية toggle switches and saves.
 */
export function initialLang(search = typeof location === 'undefined' ? '' : location.search): Lang {
  const param = new URLSearchParams(search).get('lang')?.toLowerCase();
  if (param === 'ar' || param === 'en') {
    saveLang(param);
    return param;
  }
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'ar' || saved === 'en') return saved;
  } catch { /* storage unavailable */ }
  const served = typeof document === 'undefined' ? '' : document.documentElement.lang;
  return served === 'en' ? 'en' : 'ar';
}

function lookup(dict: unknown, key: string): unknown {
  return key.split('.').reduce<unknown>((node, part) => (node && typeof node === 'object' ? (node as Record<string, unknown>)[part] : undefined), dict);
}

const arabicPlural = new Intl.PluralRules('ar');
const englishPlural = new Intl.PluralRules('en');

/**
 * Fills {name} with params.name. A missing value leaves the placeholder as it is. A count with its noun carries the
 * noun's forms after the name, and comes out in the form the language wants for that number:
 *
 * - English, two forms {n|one|other}: "1 topic", "5 topics"; "{n|topic is|topics are}" for the verb too.
 * - Arabic, five forms {n|one|two|few|many|other}: one and two are written out without the number, the way Arabic
 *   says them ("موضوع واحد", "موضوعين"); few is 3 to 10 ("5 مواضيع"), many 11 to 99 ("14 موضوعًا"), other the rest
 *   ("100 موضوع", "0 موضوع"). An adjective goes inside each form so it agrees ("مرحلتين مكتملتين", "3 مراحل مكتملة").
 * - Arabic, three forms {n|form|few|many} (the older spelling, kept where a written-out one or two reads badly, such
 *   as "أنجزت 1 من …"): the number always shows, with few and many as above and form otherwise.
 */
export function interpolate(text: string, params: Params): string {
  return text.replace(/\{(\w+)((?:\|[^{}|]+){2,5})?\}/g, (match, name: string, spec?: string) => {
    const value = params[name];
    if (value === null || value === undefined) return match;
    if (spec === undefined) return String(value);
    const forms = spec.slice(1).split('|');
    const n = Number(value);
    if (forms.length === 2) return `${value} ${Number.isFinite(n) && englishPlural.select(n) === 'one' ? forms[0] : forms[1]}`;
    const rule = Number.isFinite(n) ? arabicPlural.select(n) : 'other';
    if (forms.length === 5) {
      const [one, two, few, many, other] = forms;
      if (rule === 'one') return one;
      if (rule === 'two') return two;
      return `${value} ${rule === 'few' ? few : rule === 'many' ? many : other}`;
    }
    if (forms.length === 3) {
      const [form, few, many] = forms;
      return `${value} ${rule === 'few' ? few : rule === 'many' ? many : form}`;
    }
    return match;
  });
}
