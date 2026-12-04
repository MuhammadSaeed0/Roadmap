// Apply the language, direction and theme before Angular starts, so the page never flashes in the wrong direction
// or colour. Angular takes over from here (core/i18n/i18n.service.ts follows the same order).
// Language order: ?lang=ar|en in the address (a link's choice, saved like the EN/AR toggle), then the saved choice,
// then the browser's languages (the first of Arabic or English it lists), then Arabic.
(function () {
  try {
    var lang = null;
    var param = (new URLSearchParams(window.location.search).get('lang') || '').toLowerCase();
    if (param === 'ar' || param === 'en') {
      lang = param;
      try { localStorage.setItem('devpath.lang', lang); } catch (e) { /* not saved: this page still opens in it */ }
    }
    if (!lang) {
      var saved = null;
      try { saved = localStorage.getItem('devpath.lang'); } catch (e) { /* storage unavailable */ }
      if (saved === 'ar' || saved === 'en') lang = saved;
    }
    if (!lang) {
      var langs = [].concat(navigator.languages || [], navigator.language || []);
      for (var i = 0; i < langs.length && !lang; i++) {
        var tag = String(langs[i]).toLowerCase();
        if (tag === 'ar' || tag.indexOf('ar-') === 0) lang = 'ar';
        else if (tag === 'en' || tag.indexOf('en-') === 0) lang = 'en';
      }
    }
    if (!lang) lang = 'ar';
    var html = document.documentElement;
    html.lang = lang;
    html.dir = lang === 'ar' ? 'rtl' : 'ltr';
    var theme = 'system';
    try { theme = localStorage.getItem('devpath.theme') || 'system'; } catch (e) { /* storage unavailable */ }
    if (theme === 'system') theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    html.dataset.theme = theme;
  } catch (e) { /* defaults apply */ }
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
