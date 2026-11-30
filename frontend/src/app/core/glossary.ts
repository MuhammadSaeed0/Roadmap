import { Injectable, inject, signal } from '@angular/core';
import { ApiService } from './api.service';
import { GlossaryTerm } from './models';

/** A piece of lesson text: plain, inline code, or a glossary term on its first use in the lesson. */
export interface TermSpan { text: string; code: boolean; term?: GlossaryTerm; }

/** At most this many terms are marked per lesson, so the text stays easy to read. */
export const MAX_TERMS_PER_LESSON = 6;

/** The glossary, loaded once on first use and shared by every lesson. */
@Injectable({ providedIn: 'root' })
export class GlossaryService {
  private readonly api = inject(ApiService);
  private loading: Promise<void> | null = null;
  readonly terms = signal<GlossaryTerm[]>([]);

  load(): Promise<void> {
    this.loading ??= Promise.resolve()
      .then(() => this.api.glossary())
      .then(list => this.terms.set(list))
      .catch(() => { this.loading = null; }); // no glossary: lessons simply show plain text
    return this.loading;
  }
}

/** Arabic diacritics (harakat, shadda, sukun, dagger alef) and tatweel: ignored when matching terms. */
const ARABIC_MARKS = /[ً-ٰٟـ]/;

/** The text without Arabic marks, and for each kept character its index in the original text. */
function stripMarks(text: string): { text: string; index: number[] } {
  let out = '';
  const index: number[] = [];
  for (let i = 0; i < text.length; i++) {
    if (ARABIC_MARKS.test(text[i])) continue;
    out += text[i];
    index.push(i);
  }
  index.push(text.length);
  return { text: out, index };
}

/** The Arabic name of a term as it appears in lesson text: "الحل (Solution)" → "الحل", without diacritics. */
function arabicKey(t: GlossaryTerm): string | null {
  const name = stripMarks((t.arabic ?? '').replace(/\([^)]*\)/g, '')).text.trim();
  // Names without Arabic letters are the English term again; very short ones would match inside other words.
  return /[؀-ۿ]/.test(name) && name.length >= 3 ? name : null;
}

export interface TermMatcher {
  regex: RegExp;
  /** Every spelling (lower-case English, mark-free Arabic) → its term. */
  byKey: Map<string, GlossaryTerm>;
}

/**
 * One regular expression for all terms, longest first so "clustered index" wins over "index". Terms are found by
 * their English name and, for Arabic lessons, by their Arabic name, also after the prefixes و ف ب ل ك ("والمتغير",
 * "بالمتغير", "للمتغير") and whatever diacritics the text uses.
 */
export function termMatcher(terms: readonly GlossaryTerm[]): TermMatcher | null {
  // Terms with a qualifier, such as "repository (Git)", only appear in the glossary itself.
  const usable = terms.filter(t => !t.term.includes('('));
  if (usable.length === 0) return null;
  const byKey = new Map(usable.map(t => [t.term.toLowerCase(), t]));
  const english = [...byKey.keys()];
  const arabic: string[] = [];
  for (const t of usable) {
    const key = arabicKey(t);
    if (!key || byKey.has(key)) continue;
    byKey.set(key, t);
    arabic.push(key);
    // ل + ال drops the alef: "الدالة" is written "للدالة".
    if (key.startsWith('ال') && key.length > 3) {
      const lam = 'لل' + key.slice(2);
      if (!byKey.has(lam)) { byKey.set(lam, t); arabic.push(lam); }
    }
  }
  const alternatives = (keys: string[]) => keys.sort((a, b) => b.length - a.length).map(k => k.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')).join('|');
  const ar = arabic.length ? `|(?<pre>[وفبك]{0,2}|[وف]?[بكل])?(?<ar>${alternatives(arabic)})` : '';
  return {
    regex: new RegExp(`(?<![\\p{L}\\p{N}_])(?:(?<en>${alternatives(english)})${ar})(?![\\p{L}\\p{N}_])`, 'giu'),
    byKey,
  };
}

/**
 * Marks the first use of each glossary term in a lesson. `used` carries over between the lesson's paragraphs,
 * so a term is marked once per lesson, whichever language names it; code spans are never touched.
 */
export function markTerms(spans: readonly { text: string; code: boolean }[], matcher: TermMatcher | null, used: Set<string>): TermSpan[] {
  if (!matcher) return spans.map(s => ({ ...s }));
  const out: TermSpan[] = [];
  for (const span of spans) {
    if (span.code || used.size >= MAX_TERMS_PER_LESSON) { out.push({ ...span }); continue; }
    // Match on the text without diacritics, then cut the original text at the same characters.
    const plain = stripMarks(span.text);
    let last = 0;
    matcher.regex.lastIndex = 0;
    for (const m of plain.text.matchAll(matcher.regex)) {
      const word = m.groups?.['en'] ?? m.groups?.['ar'];
      if (!word) continue;
      const term = matcher.byKey.get(word.toLowerCase());
      const id = term?.term.toLowerCase();
      if (!term || !id || used.has(id) || used.size >= MAX_TERMS_PER_LESSON) continue;
      const startPlain = m.index + (m.groups?.['en'] ? 0 : (m.groups?.['pre'] ?? '').length);
      const start = plain.index[startPlain];
      const end = plain.index[startPlain + word.length];
      if (start < last) continue;
      used.add(id);
      if (start > last) out.push({ text: span.text.slice(last, start), code: false });
      out.push({ text: span.text.slice(start, end), code: false, term });
      last = end;
    }
    if (last < span.text.length) out.push({ text: span.text.slice(last), code: false });
  }
  return out;
}
