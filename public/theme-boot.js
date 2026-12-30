/* Apply the saved Day/Night choice before first paint so the splash matches the app theme.
 * Extracted from index.html so the CSP script-src needs no 'unsafe-inline' (L-11). */
(function () {
  try {
    var c = localStorage.getItem('kiip-uz.theme.v2');
    var dark = c === 'dark' || (c !== 'light' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
  } catch (e) {}
})();
