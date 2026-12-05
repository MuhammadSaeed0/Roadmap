/**
 * Who runs DevPath: the About page, the footer and the privacy policy and terms read these.
 *
 * PLACEHOLDERS: fill these before publishing. An empty value is simply left out of the pages (no broken link, no
 * empty photo frame), so the pages work as they are, just with less in them.
 */
export interface SiteOwner { nameAr: string; nameEn: string; photo: string; youtubeUrl: string; email: string; whatsapp: string; }

export const SITE_OWNER: Readonly<SiteOwner> = {
  /** Your name as it should appear on the About page, in Arabic and in English. */
  nameAr: '',
  nameEn: '',
  /** Your photo: put a square JPEG or WebP (at least 400 × 400) in frontend/public/about/ and write its path here, e.g. '/about/owner.jpg'. */
  photo: '',
  /** Your YouTube channel's full address, e.g. 'https://www.youtube.com/@yourchannel'. */
  youtubeUrl: '',
  /** The address learners write to (questions, account deletion, privacy requests). */
  email: '',
  /** The WhatsApp number learners message, in international form with no + or leading zero (Egypt: 20 then the number without its 0). */
  whatsapp: '201120939262',
};

/** The chat link for a WhatsApp number in international form (wa.me), or '' when there is none. */
export function whatsappUrl(number: string): string {
  const digits = number.replace(/\D/g, '');
  return digits ? `https://wa.me/${digits}` : '';
}

/** The number as people dial it at home: an Egyptian number written with its 0 (201120939262 → 01120939262). */
export function whatsappLocal(number: string): string {
  const digits = number.replace(/\D/g, '');
  return digits.startsWith('20') ? '0' + digits.slice(2) : digits;
}

/** The date the privacy policy and terms were last changed (shown on both pages). */
export const LEGAL_UPDATED = '2026-12-05';
