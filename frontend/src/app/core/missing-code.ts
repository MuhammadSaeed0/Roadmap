import { NavigationError } from '@angular/router';

/** Browsers' messages when a page's code can't be downloaded (Chrome and Edge, Safari, Firefox). */
const MISSING_CODE = /dynamically imported module|Importing a module script failed|error loading dynamically imported module/i;
const LAST_RELOAD = 'devpath.missingCodeReload';

/** True when a navigation failed because the page's code couldn't be downloaded. */
export function isMissingCode(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? '');
  return MISSING_CODE.test(message);
}

/**
 * Router navigation-error handler (app.config.ts): when a page's code can't be downloaded (the CDN is unreachable, or
 * the site changed under an open tab), open that page again, once a minute at most. When the code came from the CDN,
 * the site is asked for its own copies for a day first (cookie devpath_cdn, backend Services/CdnAssets.cs).
 */
export function reloadOnMissingCode(event: NavigationError, win: Window = window): void {
  if (!isMissingCode(event.error)) return;
  try {
    const last = Number(win.sessionStorage.getItem(LAST_RELOAD) ?? 0);
    if (Date.now() - last < 60_000) return;
    win.sessionStorage.setItem(LAST_RELOAD, String(Date.now()));
  } catch {
    return; // without sessionStorage a reload could repeat; the router's error stays visible instead
  }
  const main = win.document.querySelector<HTMLScriptElement>('script[type="module"][src]');
  if (main && new URL(main.src, win.location.href).origin !== win.location.origin) {
    win.document.cookie = `devpath_cdn=off; max-age=86400; path=/; samesite=lax${win.location.protocol === 'https:' ? '; secure' : ''}`;
  }
  win.location.assign(event.url);
}
