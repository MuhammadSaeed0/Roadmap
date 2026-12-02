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
