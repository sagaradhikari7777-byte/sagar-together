// Apply the appearance before styles and the app load. "auto" (or nothing
// saved) follows the device. Startup must work when storage is unavailable.
(() => {
  let theme = 'auto';
  try { theme = localStorage.getItem('together-theme') || 'auto'; } catch {}
  const dark = theme === 'dark' || (theme !== 'light' && window.matchMedia?.('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#000000' : '#f2f2f7');
  // On a Home Screen app iOS paints the status bar from the device setting and
  // ignores theme-color. When the app is dark, draw the page under the status
  // bar instead so the top stays dark even if the phone is in light mode.
  document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')?.setAttribute('content', dark ? 'black-translucent' : 'default');
})();
