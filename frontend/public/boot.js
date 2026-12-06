// Apply the language, direction and theme before Angular starts, so the page never flashes in the wrong direction
// or colour. Angular takes over from here (core/i18n/i18n.service.ts follows the same order).
// Language order: ?lang=ar|en in the address (a link's choice, saved like the EN/AR toggle), then the saved choice,
// then the language the server sent the page in (it read the devpath.lang cookie, then the browser's Accept-Language;
// backend Services/PageLanguage.cs), then Arabic. The saved choice is copied to the cookie so the server sees it too.
(function () {
  try {
    var lang = null;
    var param = (new URLSearchParams(window.location.search).get('lang') || '').toLowerCase();
    if (param === 'ar' || param === 'en') {
      lang = param;
      try { localStorage.setItem('devpath.lang', lang); } catch (e) { /* not saved: this page still opens in it */ }
      saveCookie(lang);
    }
    if (!lang) {
      var saved = null;
      try { saved = localStorage.getItem('devpath.lang'); } catch (e) { /* storage unavailable */ }
      if (saved === 'ar' || saved === 'en') { lang = saved; saveCookie(lang); }
    }
    var html = document.documentElement;
    if (!lang) lang = html.lang === 'en' ? 'en' : 'ar';
    html.lang = lang;
    html.dir = lang === 'ar' ? 'rtl' : 'ltr';
    var theme = 'system';
    try { theme = localStorage.getItem('devpath.theme') || 'system'; } catch (e) { /* storage unavailable */ }
    if (theme === 'system') theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    html.dataset.theme = theme;
  } catch (e) { /* defaults apply */ }

  function saveCookie(lang) {
    document.cookie = 'devpath.lang=' + lang + '; max-age=31536000; path=/; samesite=lax' + (location.protocol === 'https:' ? '; secure' : '');
  }
})();

// The app's code may come from a CDN (backend Services/CdnAssets.cs). If this browser can't load it from there (the CDN
// is down or blocked), ask the site for its own copies for a day and open the page again. Load errors don't bubble,
// so this listens in the capture phase; it is registered here, before the page names the stylesheet and main script.
// core/missing-code.ts does the same for a page's code that fails later.
(function () {
  function cdnOff() { return /(^|;\s*)devpath_cdn=off/.test(document.cookie); }
  window.addEventListener('error', function (event) {
    var el = event.target;
    if (!el || (el.tagName !== 'SCRIPT' && el.tagName !== 'LINK')) return;
    var url = el.src || el.href || '';
    if (!/^https:\/\//.test(url) || url.indexOf(location.origin + '/') === 0 || cdnOff()) return;
    document.cookie = 'devpath_cdn=off; max-age=86400; path=/; samesite=lax' + (location.protocol === 'https:' ? '; secure' : '');
    location.reload();
  }, true);
})();
