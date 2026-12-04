/**
 * Who runs DevPath: the About page, the footer and the privacy policy and terms read these.
 *
 * PLACEHOLDERS: fill these before publishing. An empty value is simply left out of the pages (no broken link, no
 * empty photo frame), so the pages work as they are, just with less in them.
 */
export interface SiteOwner { nameAr: string; nameEn: string; photo: string; youtubeUrl: string; email: string; }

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
};

/** The date the privacy policy and terms were last changed (shown on both pages). */
export const LEGAL_UPDATED = '2026-12-04';
