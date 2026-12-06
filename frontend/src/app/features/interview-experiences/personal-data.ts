/**
 * The same checks as the API (Services/InterviewExperienceService.cs, PersonalDataIn): an email address, a link or a
 * phone number in the text. Links are matched in lower case only, so code such as System.IO or ASP.NET passes.
 */
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const URL = /(?:[Hh][Tt][Tt][Pp][Ss]?:\/\/|[Ww][Ww][Ww]\.)|\b[a-z0-9-]{2,}\.(?:com|org|io|dev|app|me|info|biz|eg|sa|ae|kw|qa|ly|link)(?:\/|\b)/;
const DIGIT_RUN = /\+?[0-9٠-٩۰-۹][0-9٠-٩۰-۹\s\-.()]{6,}[0-9٠-٩۰-۹]/g;
const DIGIT = /[0-9٠-٩۰-۹]/g;

export type PersonalDataKind = 'email' | 'url' | 'phone';

export function personalDataIn(text: string | null | undefined): PersonalDataKind | null {
  if (!text?.trim()) return null;
  if (EMAIL.test(text)) return 'email';
  if (URL.test(text)) return 'url';
  for (const run of text.match(DIGIT_RUN) ?? []) {
    if ((run.match(DIGIT) ?? []).length >= 8) return 'phone';
  }
  return null;
}
