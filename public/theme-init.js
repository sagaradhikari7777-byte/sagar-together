// Apply the appearance before styles and the app load. "auto" (or nothing
// saved) follows the device. Startup must work when storage is unavailable.
(() => {
  const root = document.documentElement;
  // iOS picks the strip behind the clock from the page as a Home Screen app
  // opens, and keeps that colour until the page loads again. So the page is
  // painted in the saved theme from its very first moment, and theme-color is
  // written here rather than in the HTML, where it could only name one theme.
  window.paintTheme = dark => {
    const colour = dark ? '#000000' : '#f2f2f7';
    root.dataset.theme = dark ? 'dark' : 'light';
    root.style.backgroundColor = colour;
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) { meta = document.createElement('meta'); meta.name = 'theme-color'; }
    meta.content = colour;
    if (!meta.isConnected) document.head.append(meta);
  };
  // Solid surfaces instead of glass. Safari doesn't report every such setting, so the iPhone app passes them in.
  const wantsSolid = window.matchMedia?.('(prefers-reduced-transparency: reduce), (prefers-contrast: more)');
  let asked = !!window.TOGETHER_SOLID;
  const paintSolid = () => root.classList.toggle('is-solid', asked || !!wantsSolid?.matches);
  wantsSolid?.addEventListener?.('change', paintSolid);
  window.addEventListener?.('native-solid', event => { asked = event.detail; paintSolid(); });
  paintSolid();
  let theme = 'auto';
  try { theme = localStorage.getItem('together-theme') || 'auto'; } catch {}
  if (window.navigator?.standalone === true) root.classList.add('is-ios-app');
  window.paintTheme(theme === 'dark' || (theme !== 'light' && !!window.matchMedia?.('(prefers-color-scheme: dark)').matches));
})();
