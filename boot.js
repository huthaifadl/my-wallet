// Applies the saved look (theme and language) before the first paint.
// The settings themselves live in IndexedDB, which can only be read later; this is just a hint
// written by the app (no financial data is ever stored here).
try {
  var hint = JSON.parse(localStorage.getItem('pf-look') || '{}');
  var root = document.documentElement;
  if (hint.theme === 'dark' || hint.theme === 'light') root.dataset.theme = hint.theme;
  if (hint.lang === 'ar' || hint.lang === 'en') {
    root.lang = hint.lang;
    root.dir = hint.lang === 'ar' ? 'rtl' : 'ltr';
  }
  if (hint.theme === 'dark') {
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', '#11151b');
  }
} catch (e) {
  /* storage can be blocked: the app then starts with its defaults */
}
