import { NavigationError } from '@angular/router';
import { isMissingCode, reloadOnMissingCode } from './missing-code';

function fakeWindow(mainSrc: string) {
  const storage = new Map<string, string>();
  const doc = document.implementation.createHTMLDocument('t');
  const script = doc.createElement('script');
  script.type = 'module';
  script.src = mainSrc;
  doc.body.appendChild(script);
  let cookie = '';
  Object.defineProperty(doc, 'cookie', { get: () => cookie, set: (v: string) => (cookie = v) });
  const assign = vi.fn();
  const win = {
    document: doc,
    location: { href: 'https://site.example/roadmap', origin: 'https://site.example', protocol: 'https:', assign },
    sessionStorage: { getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => storage.set(k, v) },
  } as unknown as Window;
  return { win, assign, cookie: () => cookie };
}

const failed = (message: string) => new NavigationError(1, '/videos', new TypeError(message));

describe('missing code', () => {
  it('recognises the browsers\' messages and nothing else', () => {
    expect(isMissingCode(new TypeError('Failed to fetch dynamically imported module: https://x/chunk-a.js'))).toBe(true);
    expect(isMissingCode(new TypeError('Importing a module script failed.'))).toBe(true);
    expect(isMissingCode(new Error('error loading dynamically imported module'))).toBe(true);
    expect(isMissingCode(new Error('Cannot match any routes'))).toBe(false);
  });

  it('opens the page again once, and asks for the site\'s own copies when the code came from the CDN', () => {
    const { win, assign, cookie } = fakeWindow('https://abc.devpath-cdn.pages.dev/main-A.js');
    reloadOnMissingCode(failed('Failed to fetch dynamically imported module'), win);
    expect(assign).toHaveBeenCalledWith('/videos');
    expect(cookie()).toContain('devpath_cdn=off');

    reloadOnMissingCode(failed('Failed to fetch dynamically imported module'), win);
    expect(assign).toHaveBeenCalledTimes(1);
  });

  it('keeps the CDN when the code came from the site itself', () => {
    const { win, assign, cookie } = fakeWindow('https://site.example/main-A.js');
    reloadOnMissingCode(failed('Importing a module script failed.'), win);
    expect(assign).toHaveBeenCalledOnce();
    expect(cookie()).toBe('');
  });

  it('leaves other navigation errors alone', () => {
    const { win, assign } = fakeWindow('https://site.example/main-A.js');
    reloadOnMissingCode(failed('Cannot match any routes'), win);
    expect(assign).not.toHaveBeenCalled();
  });
});
