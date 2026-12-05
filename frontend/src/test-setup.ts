// Runs before every spec file. Tests that switch language save the choice in localStorage, and spec files can share
// one browser environment, so every test starts in English, the language the specs are written in (a real first
// visit opens in Arabic: specs about that remove this saved choice first).
beforeEach(() => {
  try { localStorage.setItem('devpath.lang', 'en'); } catch { /* no storage: nothing to reset */ }
});
