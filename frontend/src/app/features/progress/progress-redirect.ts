import { inject } from '@angular/core';
import { Params, Router, UrlTree } from '@angular/router';

/**
 * /progress was its own page; it is the Reviews & Sessions tab of the Developer Level page now (approved by the owner
 * on 2026-12-01). Old links and bookmarks keep what they opened:
 *   /progress?tab=overview         -> /skills?tab=progress (the old Overview tab moved there earlier)
 *   /progress?tab=review&mode=quick -> /skills?tab=reviews&view=review&mode=quick
 */
export function progressRedirect(query: Params): UrlTree {
  const router = inject(Router);
  const tab = query['tab'];
  if (tab === 'overview') return router.createUrlTree(['/skills'], { queryParams: { tab: 'progress' } });
  const view = tab === 'review' || tab === 'sessions' ? tab : null;
  return router.createUrlTree(['/skills'], { queryParams: { tab: 'reviews', view, mode: query['mode'] === 'quick' ? 'quick' : null } });
}
