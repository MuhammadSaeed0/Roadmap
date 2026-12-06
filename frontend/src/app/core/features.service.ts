import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';

/** Optional pages the menus list only when they are switched on. */
export interface SiteFeatures {
  discussions: boolean;
  reviews: boolean;
  /** The learners' WhatsApp and Telegram groups (Community:Links on the server), shown while discussions are off. */
  communityLinks: readonly string[];
  /** The job-market gap report (/market-gap and its links): parked, off unless Features:MarketGap is on. */
  marketGap?: boolean;
}

const OFF: SiteFeatures = { discussions: false, reviews: false, communityLinks: [] };

/**
 * The menu switches from the "Features" section of the server's configuration (appsettings.json), written into
 * index.html by backend Services/SiteFeatures.cs. Missing (the Angular dev server, tests) or unreadable means off.
 * Only the menus follow these switches: the pages themselves stay reachable by their address.
 */
@Injectable({ providedIn: 'root' })
export class FeaturesService {
  readonly flags: SiteFeatures = read(inject(DOCUMENT));
}

function read(document: Document): SiteFeatures {
  try {
    const raw = JSON.parse(document.getElementById('site-features')?.textContent ?? 'null') as Partial<SiteFeatures> | null;
    const links = Array.isArray(raw?.communityLinks)
      ? raw.communityLinks.filter((l): l is string => typeof l === 'string' && l.startsWith('https://'))
      : [];
    return { discussions: raw?.discussions === true, reviews: raw?.reviews === true, communityLinks: links, marketGap: raw?.marketGap === true };
  } catch {
    return OFF;
  }
}
