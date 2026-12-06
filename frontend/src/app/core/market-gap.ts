import { I18nService } from './i18n/i18n.service';
import { JobCountry, JobRoleType } from './models';

/** The countries and job types of the market-gap filters, in the order they are offered. */
export const JOB_COUNTRIES: readonly JobCountry[] = ['EG', 'SA', 'AE', 'KW', 'QA', 'Other'];
export const JOB_ROLES: readonly JobRoleType[] = ['Backend', 'Fullstack', 'Support', 'Other'];

/**
 * A skill's demand as one label, the same on /market-gap, the career tab and /jobs: the whole percentage and, beside
 * it, how many ads that is ("13% · 4 إعلانات"), so a share of a handful of ads never reads bigger than it is.
 */
export function shareLabel(i18n: I18nService, skill: { share: number; adCount: number }): string {
  return i18n.t('marketGap.share', { share: Math.round(skill.share), n: skill.adCount });
}

/** Reads ?country= and ?roleType= from a link, case-insensitively; anything else means "all". */
export function parseCountry(value: string | null | undefined): JobCountry | null {
  return JOB_COUNTRIES.find(c => c.toLowerCase() === value?.toLowerCase()) ?? null;
}
export function parseRole(value: string | null | undefined): JobRoleType | null {
  return JOB_ROLES.find(r => r.toLowerCase() === value?.toLowerCase()) ?? null;
}
