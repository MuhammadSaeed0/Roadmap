// Loaded first in every preview: forwards console output and uncaught errors to the editor's console panel.
'use strict';
(function () {
  const CHANNEL = 'devpath-preview';
  const send = (level, args) => {
    const text = Array.prototype.map.call(args, (a) => {
      if (typeof a === 'string') return a;
      if (a instanceof Error) return a.name + ': ' + a.message;
      try { return JSON.stringify(a); } catch (e) { return String(a); }
    }).join(' ');
    parent.postMessage({ channel: CHANNEL, type: 'console', level: level, text: text.slice(0, 5000) }, '*');
  };
  ['log', 'info', 'warn', 'error', 'debug'].forEach((level) => {
    const original = console[level].bind(console);
    console[level] = function () { send(level, arguments); original.apply(null, arguments); };
  });
  addEventListener('error', (e) => send('error', [e.error || e.message]));
  addEventListener('unhandledrejection', (e) => send('error', [e.reason]));
  self.__devpathPreview = { send: send, channel: CHANNEL };

  // A link must not take the preview to this site's own pages (the app would load inside the frame, without the
  // learner's session, and report "The API is offline"). A link to another HTML file of the workspace opens that
  // file here (web.js); "#section" links and links the page's own code handles (an Angular routerLink, a click
  // handler that calls preventDefault) work as before; anything else stays put and the editor says why.
  addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || !(e.target instanceof Element)) return;
    const a = e.target.closest('a[href]');
    if (!a) return;
    const ref = (a.getAttribute('href') || '').trim();
    if (ref === '' || ref.startsWith('#') || /^javascript:/i.test(ref)) return;
    e.preventDefault();
    const pages = self.__devpathPages;
    const page = pages && !/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(ref) ? pages.find(ref) : null;
    if (page) { pages.show(page); scrollTo(0, 0); return; }
    parent.postMessage({ channel: CHANNEL, type: 'link', href: ref }, '*');
  });
  // The same for a form without its own submit handler: it would reload the preview or leave it.
  addEventListener('submit', (e) => {
    if (e.defaultPrevented) return;
    e.preventDefault();
    parent.postMessage({ channel: CHANNEL, type: 'form' }, '*');
  });
})();
