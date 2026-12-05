import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';

/** Optional pages the menus list only when they are switched on. */
export interface SiteFeatures {
  discussions: boolean;
  reviews: boolean;
  /** The learners' Telegram or WhatsApp group (Community:GroupUrl on the server), shown while discussions are off. */
  communityUrl: string | null;
}

const OFF: SiteFeatures = { discussions: false, reviews: false, communityUrl: null };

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
    const url = typeof raw?.communityUrl === 'string' && raw.communityUrl.startsWith('https://') ? raw.communityUrl : null;
    return { discussions: raw?.discussions === true, reviews: raw?.reviews === true, communityUrl: url };
  } catch {
    return OFF;
  }
}
