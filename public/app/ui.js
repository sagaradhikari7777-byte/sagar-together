// Interface kit. Components stay small and stateless where possible; the
// visual language lives in /styles.
import {html, h, Component, useEffect, useLayoutEffect, useRef, useState, createContext, useContext} from '../vendor/preact-htm.js';
import {shapes} from '../icons.js';
import {moneyParts, money, initials, members, coupleName, group, categoryLook, merchantColour} from './format.js';
import {back} from './nav.js';
import {syncTopButtons} from './native.js';

export const cx = (...parts) => parts.filter(Boolean).join(' ');

/** Whether the person asked for less motion; scripted motion checks this, CSS has its own rule. */
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Skips re-rendering a component when its parent re-renders with the same
 * props. The component still re-renders for its own state, store keys and context.
 */
export function memo(Inner) {
  class Memo extends Component {
    shouldComponentUpdate(next) {
      for (const key in next) if (next[key] !== this.props[key]) return true;
      for (const key in this.props) if (!(key in next)) return true;
      return false;
    }
    render(props) { return h(Inner, props); }
  }
  return Memo;
}

/**
 * Renders a long list a page at a time: the first page right away, the next
 * as the reader scrolls near the end (or taps Show more). `resetKey` starts
 * over, e.g. when a search changes.
 */
export function useIncremental(total, {first = 30, step = 40, resetKey = ''} = {}) {
  const view = useRef({key: resetKey, count: first}), [, grow] = useState(0);
  if (view.current.key !== resetKey) view.current = {key: resetKey, count: first};
  const count = Math.min(view.current.count, total), sentinel = useRef();
  const more = () => { view.current.count += step; grow(n => n + 1); };
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !window.IntersectionObserver) return;
    const io = new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting)) more(); }, {root: el.closest('.page-scroll, .sheet-body'), rootMargin: '0px 0px 700px 0px'});
    io.observe(el);
    return () => io.disconnect();
  }, [count, total, resetKey]);
  const footer = count < total
    ? html`<button type="button" class="more" ref=${sentinel} onClick=${more}>Show ${Math.min(step, total - count)} more</button>`
    : null;
  return [count, footer];
}

export const Icon = ({name, class: className = ''}) =>
  html`<svg class=${cx('icon', className)} viewBox="0 0 24 24" aria-hidden="true" data-icon=${name} dangerouslySetInnerHTML=${{__html: shapes[name] || shapes.other}}></svg>`;

/** Money with a quiet currency symbol and cents. */
export const Amount = ({cents, class: className = '', sign = false, spoken = cents}) => {
  const {whole, dec} = moneyParts(cents), {text} = moneyParts(spoken);
  return html`<span class=${cx('amount', className)}><span class="sr-only">${text}</span><span aria-hidden="true">${sign && cents < 0 ? '−' : ''}<span class="amount-cur">$</span>${whole}<span class="amount-dec">.${dec}</span></span></span>`;
};

/** An amount that counts to its new value when it changes. Screen readers always get the final figure. */
export function RollingAmount({cents, ...props}) {
  const [shown, setShown] = useState(cents), at = useRef(cents);
  useEffect(() => {
    const from = at.current;
    if (from === cents) return;
    const show = value => { at.current = value; setShown(value); };
    if (calm() || document.hidden) return show(cents);
    let frame, start;
    const step = now => {
      start ??= now;
      const p = Math.min(1, (now - start) / 650);
      show(p === 1 ? cents : Math.round(from + (cents - from) * (1 - (1 - p) ** 4)));
      if (p < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [cents]);
  return html`<${Amount} ...${props} cents=${shown} spoken=${cents}/>`;
}

/** Moves an element into place from where its twin was on the screen before. */
export function flyFrom(el, rect) {
  if (!el?.animate || !rect || calm()) return;
  const to = el.getBoundingClientRect(), clip = el.closest('.sheet-body')?.getBoundingClientRect();
  if (!to.width || (clip && rect.top < clip.top)) return;
  const x = rect.left + rect.width / 2 - to.left - to.width / 2, y = rect.top + rect.height / 2 - to.top - to.height / 2;
  el.animate([{transform: `translate(${x}px, ${y}px) scale(${rect.width / to.width})`}, {transform: 'none'}], {duration: 500, easing: 'cubic-bezier(.32, .72, 0, 1)'});
}

export const Avatar = ({name, seat, size = 'md'}) =>
  html`<span class=${cx('avatar', 'avatar-' + size, 'couple-' + group(seat))} aria-hidden="true">${initials(name)}</span>`;

export const CouplePair = ({names, couple, size = 'md'}) =>
  html`<span class=${cx('pair', 'pair-' + size, 'couple-' + couple)} aria-hidden="true">${members(names, couple).map(n => html`<i>${initials(n)}</i>`)}</span>`;

export const Dot = ({seat, couple}) => html`<i class=${cx('dot', 'couple-' + (couple || group(seat)))} aria-hidden="true"></i>`;

export const CategoryGlyph = ({name, size = 'md'}) => {
  const {icon, tone} = categoryLook(name);
  return html`<span class=${cx('glyph', 'glyph-' + size, 'tone-' + tone)} aria-hidden="true"><${Icon} name=${icon}/></span>`;
};

export const MerchantMark = ({name, size = 'md'}) =>
  html`<span class=${cx('mark', 'mark-' + size)} style=${`--m:${merchantColour(name)}`} aria-hidden="true">${initials(name).slice(0, 1)}</span>`;

export const Pill = ({tone = '', children}) => html`<span class=${cx('pill', tone && 'pill-' + tone)}>${children}</span>`;

export const Empty = ({icon = 'sparkles', title, text, children}) =>
  html`<div class="empty"><span class="empty-icon" aria-hidden="true"><${Icon} name=${icon}/></span><strong>${title}</strong>${text && html`<p>${text}</p>`}${children}</div>`;

// ───────── Lists ─────────
export const Group = ({title, footer, children, class: className = ''}) =>
  html`<section class=${cx('group', className)}>${title && html`<h3 class="group-title">${title}</h3>`}<div class="group-body">${children}</div>${footer && html`<p class="group-footer">${footer}</p>`}</section>`;

export const Row = ({icon, lead, title, subtitle, value, chevron = true, onClick, tone = '', disabled, children}) => {
  const body = html`${lead || (icon && html`<span class=${cx('row-icon', tone && 'row-icon-' + tone)}><${Icon} name=${icon}/></span>`)}<span class="row-text"><span class="row-title">${title}</span>${subtitle && html`<span class="row-subtitle">${subtitle}</span>`}</span>${value !== undefined && html`<span class="row-value">${value}</span>`}${children}${onClick && chevron && html`<${Icon} name="chevron" class="row-chevron"/>`}`;
  return onClick
    ? html`<button type="button" class=${cx('row', tone && 'row-' + tone)} onClick=${onClick} disabled=${disabled}>${body}</button>`
    : html`<div class="row">${body}</div>`;
};

export function Segmented({options, value, onChange, label, class: className = ''}) {
  const index = Math.max(0, options.findIndex(o => o.value === value));
  return html`<div class=${cx('segmented', className)} role="radiogroup" aria-label=${label} style=${`--count:${options.length};--index:${index}`}>
    <span class="segmented-thumb" aria-hidden="true"></span>
    ${options.map(o => html`<button type="button" role="radio" aria-checked=${o.value === value} class=${o.value === value ? 'is-active' : ''} onClick=${() => onChange(o.value)}>${o.label}</button>`)}
  </div>`;
}

export const Switch = ({checked, onChange, label}) =>
  html`<label class="switch-row"><span>${label}</span><input type="checkbox" role="switch" checked=${checked} onChange=${e => onChange(e.currentTarget.checked)}/></label>`;

// ───────── Pages ─────────
/** A screen with a large title that collapses into a glass bar on scroll. On the tabs the title shares its row with the actions. */
/** Whether the surrounding tab is the one on screen. Tabs stay mounted while hidden. */
export const TabActive = createContext(true);
export function Page({title, eyebrow, back: showBack, actions, children, class: className = '', scrollKey}) {
  const scroller = useRef(), bar = useRef(), active = useContext(TabActive);
  useEffect(syncTopButtons);
  // A hidden tab keeps its place; restore it in case the browser dropped it while hidden.
  useLayoutEffect(() => {
    const el = scroller.current, top = scrollMemory.get(scrollKey);
    if (active && scrollKey && top !== undefined && Math.abs(el.scrollTop - top) > 1) el.scrollTop = top;
  }, [active]);
  useEffect(() => {
    const el = scroller.current;
    if (scrollKey && scrollMemory.has(scrollKey)) el.scrollTop = scrollMemory.get(scrollKey);
    let scrolled = null;
    const onScroll = () => {
      const now = el.scrollTop > 44;
      if (now !== scrolled) bar.current?.classList.toggle('is-scrolled', scrolled = now);
      if (scrollKey) scrollMemory.set(scrollKey, el.scrollTop);
    };
    if (active) onScroll();
    el.addEventListener('scroll', onScroll, {passive: true});
    return () => el.removeEventListener('scroll', onScroll);
  }, [scrollKey]);
  return html`<div class=${cx('page-scroll', !showBack && 'page-inline', className)} ref=${scroller}>
    <header class="topbar" ref=${bar}>
      <div class="topbar-side">${showBack && html`<button type="button" class="nav-button" onClick=${() => back()} aria-label="Back"><${Icon} name="back"/></button>`}</div>
      <strong class="topbar-title" aria-hidden="true">${title}</strong>
      <div class="topbar-side topbar-actions">${actions}</div>
    </header>
    <div class="page-head">${eyebrow && html`<p class="page-eyebrow">${eyebrow}</p>`}<h1 class="page-title">${title}</h1></div>
    <div class="page-body">${children}</div>
  </div>`;
}
const scrollMemory = new Map();

// ───────── Sheets ─────────
/**
 * A native modal dialog styled as an iOS sheet: grabber, drag to dismiss,
 * Escape and backdrop close through navigation so guards can intercept.
 */
/** Set by the sheet host: whether this layer is animating out. */
export const SheetContext = createContext({closing: false});
export function Sheet({title, size = 'auto', class: className = '', left, right, onClose, children, footer, closing, labelId}) {
  const dialog = useRef(), panel = useRef(), heading = useRef(), body = useRef();
  closing = closing || useContext(SheetContext).closing;
  const close = () => (onClose || back)();
  const leaving = useRef(closing); leaving.current = closing;
  // Open in the same frame the sheet is first drawn, so it appears whole;
  // move focus a frame later so the focus change never delays that frame.
  useLayoutEffect(() => {
    const d = dialog.current;
    let mounted = true;
    if (!d.open) d.showModal();
    if (!d.querySelector('[autofocus]')) requestAnimationFrame(() => { if (mounted && d.open) heading.current?.focus({preventScroll: true}); });
    const onCancel = event => { event.preventDefault(); close(); };
    // Browsers may close a dialog themselves (a repeated Escape or back gesture
    // skips "cancel"). Treat that as a close request; if a guard keeps the sheet, show it again.
    const onClosed = () => {
      if (leaving.current) return;
      close();
      requestAnimationFrame(() => { if (mounted && !leaving.current && !d.open) d.showModal(); });
    };
    d.addEventListener('cancel', onCancel);
    d.addEventListener('close', onClosed);
    return () => { mounted = false; d.removeEventListener('cancel', onCancel); d.removeEventListener('close', onClosed); };
  }, []);
  const drag = useRef(null), dim = useRef(null);
  const grab = y => {
    drag.current = {y, dy: 0, height: panel.current.offsetHeight, trail: [[y, performance.now()]]};
    panel.current.classList.add('is-dragging');
    // The backdrop lightens with the drag: a paused fade, moved along by the finger.
    try {
      dim.current?.cancel();
      dim.current = dialog.current.animate({opacity: [1, 0]}, {duration: 1000, fill: 'both', pseudoElement: '::backdrop'});
      dim.current.pause();
    } catch { dim.current = null; }
  };
  const pull = y => {
    if (!drag.current) return;
    const d = drag.current, now = performance.now();
    d.dy = Math.max(0, y - d.y);
    d.trail = [...d.trail.filter(([, t]) => now - t < 45), [y, now]];
    panel.current.style.transform = `translateY(${d.dy}px)`;
    if (dim.current) dim.current.currentTime = Math.min(999, d.dy / d.height * 1000);
  };
  const settle = () => {
    if (!panel.current) return;
    panel.current.classList.remove('is-flung');
    panel.current.style.transform = '';
    const fade = dim.current; dim.current = null;
    if (!fade) return;
    if (!(fade.currentTime > 0)) return fade.cancel();
    fade.onfinish = () => fade.cancel();
    fade.updatePlaybackRate(-4); fade.play();
  };
  const release = cancelled => {
    if (!drag.current) return;
    const {dy, height, trail} = drag.current, now = performance.now();
    // Speed over the last moments, so a flick counts and a pause before letting go doesn't.
    const [y0, t0] = trail[0], [y1, t1] = trail[trail.length - 1];
    const speed = now - t1 > 80 || t1 - t0 < 8 ? 0 : (y1 - y0) / (t1 - t0);
    drag.current = null;
    panel.current.classList.remove('is-dragging');
    if (cancelled === true || !(speed > .5 && dy > 24 || dy > 140 && speed > -.2)) return settle();
    // Leave from where the finger let go, at its speed; spring back if a guard keeps the sheet open.
    const ms = Math.round(Math.max(150, Math.min(280, (height - dy) / Math.max(speed, 1.2))));
    panel.current.style.setProperty('--fling', ms + 'ms');
    panel.current.classList.add('is-flung');
    if (dim.current) { dim.current.updatePlaybackRate((1000 - dim.current.currentTime) / ms); dim.current.play(); }
    close();
    setTimeout(() => { if (!leaving.current) settle(); }, 150);
  };
  const onPointerDown = event => {
    if (event.button !== 0 || event.target.closest('button,input,select,textarea,a')) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    grab(event.clientY);
  };
  const onPointerMove = event => pull(event.clientY);
  const latest = useRef(); latest.current = {grab, pull, release};
  // Pulling down on content that is already at its top moves the whole sheet, as on iPhone.
  // The first movement decides, so scrolling and sideways swipes are left alone.
  useEffect(() => {
    const el = body.current;
    let start = null, pulling = false;
    const onStart = event => {
      const touch = event.touches[0];
      start = event.touches.length === 1 && el.scrollTop <= 0 && !event.target.closest('input,select,textarea,.slide,.linkbox') ? {x: touch.clientX, y: touch.clientY} : null;
    };
    const onMove = event => {
      if (!start) return;
      const {clientX: x, clientY: y} = event.touches[0];
      if (!pulling) {
        const dy = y - start.y;
        if (!dy && x === start.x) return;
        if (dy <= 0 || dy <= Math.abs(x - start.x) || !event.cancelable) { start = null; return; }
        pulling = true;
        latest.current.grab(start.y);
      }
      event.preventDefault();
      latest.current.pull(y);
    };
    const onEnd = event => { if (pulling) latest.current.release(event.type === 'touchcancel'); start = null; pulling = false; };
    el.addEventListener('touchstart', onStart, {passive: true});
    el.addEventListener('touchmove', onMove, {passive: false});
    el.addEventListener('touchend', onEnd);
    el.addEventListener('touchcancel', onEnd);
    return () => { el.removeEventListener('touchstart', onStart); el.removeEventListener('touchmove', onMove); el.removeEventListener('touchend', onEnd); el.removeEventListener('touchcancel', onEnd); };
  }, []);
  const id = useRef(labelId || 'sheet-title-' + Math.random().toString(36).slice(2, 8)).current;
  // Every sheet keeps a visible way out: top right, or top left when that holds an action.
  const closeButton = html`<button type="button" class="nav-button" onClick=${close} aria-label="Close"><${Icon} name="close"/></button>`;
  return html`<dialog ref=${dialog} class=${cx('sheet', 'sheet-' + size, className, closing && 'is-closing')} aria-labelledby=${id} onClick=${event => { if (event.target === dialog.current) close(); }}>
    <div class="sheet-panel" ref=${panel}>
      <header class="sheet-head" onPointerDown=${onPointerDown} onPointerMove=${onPointerMove} onPointerUp=${release} onPointerCancel=${() => release(true)}>
        <span class="sheet-grabber" aria-hidden="true"></span>
        <div class="sheet-bar">
          <div class="sheet-side">${left === undefined && right ? closeButton : left}</div>
          <h2 id=${id} tabindex="-1" ref=${heading}>${title}</h2>
          <div class="sheet-side sheet-side-end">${right === undefined ? closeButton : right}</div>
        </div>
      </header>
      <div class="sheet-body" ref=${body}>${children}</div>
      ${footer && html`<footer class="sheet-foot">${footer}</footer>`}
    </div>
  </dialog>`;
}

export const SheetBack = () => html`<button type="button" class="nav-button" onClick=${() => back()} aria-label="Back"><${Icon} name="back"/></button>`;

// ───────── Money visuals ─────────
/**
 * Who paid against what was fair. The bar is each couple's share of what was
 * paid; the tick marks couple A's fair share. The gap between them is the debt.
 */
export function FairShareBar({names, overview}) {
  // Labels add part payments to what each couple paid; the bar nets them, so its gap to the tick is what's still owed.
  const total = overview.total || 0, part = overview.partPaid || 0;
  const aPaid = overview.paid + Math.max(part, 0), aShare = overview.share, bPaid = total - overview.paid + Math.max(-part, 0);
  const aNet = Math.min(Math.max(overview.paid + part, 0), total);
  const paidPct = total ? aNet / total * 100 : 50, sharePct = total ? aShare / total * 100 : 50;
  return html`<div class="fair">
    <div class="fair-bar" role="img" aria-label=${`${coupleName(names, 'a')} paid ${money(aPaid)}, ${coupleName(names, 'b')} paid ${money(bPaid)}`}>
      <i class="fair-a" style=${`--w:${paidPct}%`}></i><i class="fair-b" style=${`--w:${100 - paidPct}%`}></i>
      ${total > 0 && html`<span class="fair-tick" style=${`--x:${sharePct}%`} title="Fair share"></span>`}
    </div>
    <div class="fair-legend">
      <span><${CouplePair} names=${names} couple="a" size="xs"/><span><b>${money(aPaid)}</b> paid</span></span>
      <span><span><b>${money(bPaid)}</b> paid</span><${CouplePair} names=${names} couple="b" size="xs"/></span>
    </div>
  </div>`;
}

/** Payer → receiver with both couples' avatars. */
export const Flow = ({names, from, to, settled}) =>
  html`<div class=${cx('flow', settled && 'is-settled')} aria-hidden="true">
    <span class="flow-end"><${CouplePair} names=${names} couple=${from}/><small>${coupleName(names, from)}</small></span>
    <span class="flow-line"><i></i><${Icon} name=${settled ? 'check' : 'arrow'}/></span>
    <span class="flow-end"><${CouplePair} names=${names} couple=${to}/><small>${coupleName(names, to)}</small></span>
  </div>`;

/** Requires a deliberate drag. Keyboard and assistive activation confirm directly. */
export function SlideToConfirm({label, onConfirm, disabled}) {
  const track = useRef(), knob = useRef(), [done, setDone] = useState(false);
  const drag = useRef(null);
  const max = () => track.current.clientWidth - knob.current.clientWidth - 8;
  const set = x => knob.current.style.setProperty('--x', x + 'px');
  const finish = () => { setDone(true); set(max()); onConfirm(); };
  const reset = () => { setDone(false); knob.current?.classList.remove('is-dragging'); set(0); };
  useEffect(() => { if (!disabled && done) reset(); }, [disabled]);
  return html`<div class=${cx('slide', done && 'is-done', disabled && 'is-disabled')} ref=${track}>
    <span class="slide-label">${label}</span>
    <button type="button" class="slide-knob" ref=${knob} disabled=${disabled || done} aria-label=${label}
      onClick=${event => { if (event.detail === 0) finish(); }}
      onPointerDown=${event => { drag.current = event.clientX; event.currentTarget.setPointerCapture(event.pointerId); event.currentTarget.classList.add('is-dragging'); }}
      onPointerMove=${event => { if (drag.current === null) return; set(Math.max(0, Math.min(max(), event.clientX - drag.current))); }}
      onPointerUp=${event => { if (drag.current === null) return; const x = event.clientX - drag.current; drag.current = null; event.currentTarget.classList.remove('is-dragging'); if (x >= max() * .86) finish(); else set(0); }}
      onPointerCancel=${() => { drag.current = null; reset(); }}>
      <${Icon} name=${done ? 'check' : 'arrow'}/>
    </button>
  </div>`;
}

// ───────── Keypad ─────────
const keys = ['1', '2', '3', '÷', '4', '5', '6', '×', '7', '8', '9', '−', '.', '0', '⌫', '+'];
const keyLabels = {'÷': 'Divide', '×': 'Multiply', '−': 'Subtract', '+': 'Add', '⌫': 'Delete', '.': 'Decimal point'};
export function Keypad({onKey}) {
  const hold = useRef();
  return html`<div class="keypad" role="group" aria-label="Amount keypad">
    ${keys.map(k => html`<button type="button" class=${cx('key', /[÷×−+]/.test(k) && 'key-op', k === '⌫' && 'key-del')} aria-label=${keyLabels[k] || k}
      onClick=${() => onKey(k)}
      onPointerDown=${k === '⌫' ? () => { hold.current = setTimeout(() => onKey('clear'), 550); } : undefined}
      onPointerUp=${k === '⌫' ? () => clearTimeout(hold.current) : undefined}
      onPointerLeave=${k === '⌫' ? () => clearTimeout(hold.current) : undefined}>${k === '⌫' ? html`<${Icon} name="backspace"/>` : k}</button>`)}
  </div>`;
}
