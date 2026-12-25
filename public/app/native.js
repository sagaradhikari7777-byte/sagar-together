// The iPhone app draws the round buttons at the top of a page itself, in the
// system's glass (ios/Together/GlassTopButtons.swift). The page describes the
// buttons it has laid out, hides its own while the app shows them, and presses
// the matching one on a tap, so every button keeps a single definition.
import {getState, subscribe} from './store.js';

/** SF Symbols for the icons used in page headers. A header with any other icon keeps the web buttons. */
const symbols = {back: 'chevron.left', search: 'magnifyingglass', sun: 'sun.max', moon: 'moon', dots: 'ellipsis', plus: 'plus', download: 'square.and.arrow.down'};

const buttons = () => [...document.querySelectorAll('.page.is-top .topbar .nav-button')];
const icon = button => button.querySelector('.icon')?.dataset.icon;
const idOf = button => button.dataset.action || icon(button);

export function describeButton(button) {
  return {id: idOf(button), side: button.closest('.topbar-actions') ? 'right' : 'left', symbol: symbols[icon(button)] || '',
    label: button.getAttribute('aria-label') || '', text: button.textContent.trim(), enabled: !button.disabled};
}

let queued = false, sent = '';
/** Call after anything that may change a page's header. Waits for the frame, and sends only real changes. */
export function syncTopButtons() {
  if (!window.TOGETHER_TOP_BUTTONS || queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    const {nav, toast} = getState(), found = buttons(), described = found.map(describeButton);
    // Sheets and messages appear over the header, so the page's own buttons stand in beneath them.
    const shown = !!document.querySelector('.page.is-top') && !nav.sheets.length && !toast && described.every(b => b.symbol);
    // A page without buttons gives no position, so the ones leaving fade where they are.
    const state = shown ? {shown, top: found[0]?.offsetTop, buttons: described} : {shown};
    const next = JSON.stringify(state);
    if (next === sent) return;
    sent = next;
    document.documentElement.classList.toggle('has-native-buttons', shown);
    window.TOGETHER_TOP_BUTTONS(state);
  });
}

export function installTopButtons() {
  if (!window.TOGETHER_TOP_BUTTONS) return () => {};
  const press = ({detail}) => { if (!getState().nav.sheets.length) buttons().find(b => idOf(b) === detail)?.click(); };
  addEventListener('native-press', press);
  const stop = subscribe(syncTopButtons);
  syncTopButtons();
  return () => { removeEventListener('native-press', press); stop(); syncTopButtons(); };
}
