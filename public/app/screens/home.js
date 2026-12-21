import {html} from '../../vendor/preact-htm.js';
import {useStore, savedDraft} from '../store.js';
import {present, push, go} from '../nav.js';
import {Page, Amount, Icon, CouplePair, Empty, cx} from '../ui.js';
import {ExpenseRow, ThemeToggle, SheetMore, ComingUp} from '../common.js';
import {group, otherCouple, coupleName, greeting, money, plural, today, periodProgress, rangeLabel, categoryLook, shortDate, firstName} from '../format.js';
import {householdOverview, currentSheet as current, recentExpenses, sheetSummary, sheetOverview, sheetCategories, insightFor, spendCurve, dailySpend} from '../derive.js';
import {partTotal} from '../../settlement-overview.js';
import {openAddExpense} from '../flows/expense.js';
import {draftAmount} from '../amount-entry.js';

export const currentSheet = data => current(data) || undefined;

export function Home() {
  const {data, demo} = useStore('data', 'demo', 'drafts');
  const mine = group(data.seat), other = otherCouple(mine);
  const yours = householdOverview(data, mine), coupleA = householdOverview(data, 'a');
  const sheet = currentSheet(data), draft = savedDraft();
  const recent = recentExpenses(data, 4);
  return html`<${Page} title=${data.name || 'Together'} eyebrow=${`${greeting()}, ${firstName(data.names[data.seat])}`} scrollKey="home"
    actions=${html`<button type="button" class="nav-button" onClick=${() => go('activity')} aria-label="Search expenses"><${Icon} name="search"/></button><${ThemeToggle}/>`}>
    ${sheet ? html`<${SheetPass} data=${data} sheet=${sheet} mine=${mine}/>` : html`<div class="card card-pad">
      <${Empty} icon="folder" title="No open sheet" text="Start a sheet for this fortnight to begin tracking together.">
        <button type="button" class="btn btn-primary" onClick=${() => present('sheet-form', {})}>New sheet</button>
      <//></div>`}
    <div class="home-tiles">
      <${BalanceTile} data=${data} yours=${yours} other=${other}/>
      ${sheet && html`<${DailyTile} data=${data} sheet=${sheet}/>`}
    </div>
    ${draft && html`<button type="button" class="card draft" onClick=${() => openAddExpense()}>
      <span class="draft-icon" aria-hidden="true"><${Icon} name="edit"/></span>
      <span class="draft-text"><strong>Finish your expense</strong><small>${draft.values.merchant || 'Draft saved on this device'}${draftAmount(draft.values) ? ' · ' + draftAmount(draft.values) : ''}</small></span>
      <span class="btn btn-small btn-secondary">Resume</span>
    </button>`}
    <section class="section">
      <div class="section-head"><h2>Latest</h2>${data.expenses.length > 0 && html`<button type="button" class="link" onClick=${() => go('activity')}>See all</button>`}</div>
      ${recent.length ? html`<div class="card list">${recent.map(e => html`<${ExpenseRow} key=${e.id} expense=${e} showDay/>`)}</div>`
        : data.expenses.length ? html`<div class="card card-pad"><${Empty} icon="check" title=${sheet ? 'Nothing new yet' : 'All settled'} text=${sheet ? `${sheet.name} is open with nothing unsettled. Add an expense to get started.` : 'Nothing open right now. Settled expenses and closed sheets are still in Activity and Sheets.'}>
            <button type="button" class="btn btn-primary" onClick=${() => openAddExpense()}><${Icon} name="plus"/> Add an expense</button><//></div>`
        : html`<div class="card card-pad"><${Empty} icon="receipt" title="Nothing yet" text="Your household’s expenses will appear here as soon as someone adds one.">
            <button type="button" class="btn btn-primary" onClick=${() => openAddExpense()}><${Icon} name="plus"/> Add an expense</button><//></div>`}
    </section>
    <${ComingUp} data=${data}/>
    <${PaidCard} yours=${yours} coupleA=${coupleA} mine=${mine} other=${other}/>
    ${sheet && html`<${Spending} data=${data} sheet=${sheet}/>`}
    ${sheet && html`<${OpenSheets} data=${data} title=${yours.sheets.length > 1 ? 'Also open' : 'Open sheet'} rows=${yours.sheets.filter(r => yours.sheets.length === 1 || r.sheet.id !== sheet.id)} mine=${mine}/>`}
    ${demo && html`<p class="fineprint">Sample household · changes stay on this screen.</p>`}
  <//>`;
}

/** The current sheet as a colour card: its name, time left and what's been spent. Tapping opens it. */
function SheetPass({data, sheet, mine}) {
  const {total} = sheetSummary(data, sheet.id), progress = periodProgress(sheet), delta = insightFor(data, sheet.id, today())?.delta;
  const left = progress?.total ? (progress.left === 0 ? 'Ends today' : plural(progress.left, 'day') + ' left') : progress ? `Day ${progress.day}` : '';
  const compare = delta == null || !total ? '' : delta === 0 ? ', same as last time' : `, ${Math.abs(delta)}% ${delta < 0 ? 'less' : 'more'} than last time`;
  const trend = delta ? `, ${delta < 0 ? 'down' : 'up'} ${Math.abs(delta)}%` : '';
  return html`<button type="button" class="card pass" data-view-sheet=${sheet.id} onClick=${() => push('sheet', {id: sheet.id})} aria-label=${`Open ${sheet.name}. Spent together ${money(total)}${compare}. ${left}`}>
    <span class="pass-head"><strong>${sheet.name}</strong><span>${left}</span></span>
    <span class="pass-foot"><span><small>Spent together${trend}</small><${Amount} cents=${total} class="amount-lg"/></span><${CouplePair} names=${data.names} couple=${mine}/></span>
  </button>`;
}

/** Who owes whom across every open sheet, with Settle up under the amount. */
function BalanceTile({data, yours, other}) {
  const net = yours.net, open = yours.rows.length, gap = Math.abs(net), them = coupleName(data.names, other);
  const settle = open > 0 || yours.payments.length > 0;
  const label = net > 0 ? 'You owe' : net < 0 ? 'They owe you' : open ? 'You’re even' : 'All square';
  const spoken = net > 0 ? `You owe ${them}` : net < 0 ? `${them} owe you` : label;
  return html`<section class="card tile" aria-labelledby="balance-label">
    <h2 id="balance-label" class="tile-label"><span class="sr-only">${spoken}</span><span aria-hidden="true">${label}</span></h2>
    <${Amount} cents=${gap} class=${cx('tile-amount', gap >= 1000000 && 'is-long')}/>
    ${settle ? html`<button type="button" class="btn btn-primary tile-cta" data-action="open-settle" onClick=${() => present('settle', {})}>Settle up</button>`
      : html`<button type="button" class="btn btn-primary tile-cta" onClick=${() => openAddExpense()}>Add expense</button>`}
  </section>`;
}

/** What was spent each day of the sheet, today brightest. Tapping opens the sheet's Insights. */
function DailyTile({data, sheet}) {
  const day = today(), daily = dailySpend(data, sheet.id, day);
  if (!daily) return '';
  const now = daily.days.find(d => d.date === day)?.cents || 0;
  return html`<button type="button" class="card tile" onClick=${() => push('sheet', {id: sheet.id, tab: 'insights'})} aria-label=${`Daily spending, ${money(now)} today. Open insights`}>
    <span class="tile-label">Daily spending</span>
    <span class=${cx('day-bars', daily.days.length > 16 && 'is-dense')} aria-hidden="true">${daily.days.map(d => html`<i class=${cx(d.cents > 0 && 'has-spend', d.date === day && 'is-today')} style=${`--h:${d.cents ? Math.max(8, d.cents / daily.top * 100).toFixed(1) : 5}%`}></i>`)}</span>
    <span class="tile-axis"><span>${shortDate(daily.start)}</span><span>${shortDate(daily.end)}</span></span>
  </button>`;
}

/** What each couple has paid on open sheets, as a two-part bar. */
function PaidCard({yours, coupleA, mine, other}) {
  const net = yours.net, open = yours.rows.length, parts = yours.payments.length;
  const total = coupleA.total || 0, minePaid = mine === 'a' ? coupleA.paid : total - coupleA.paid;
  // Part payments count as paid, as on the sheet, so the figures add up to the amount still owed.
  const youPaid = minePaid + Math.max(yours.partPaid, 0), theyPaid = total - minePaid + Math.max(-yours.partPaid, 0);
  const paid = youPaid + theyPaid, share = youPaid + net;
  if (!(paid > 0)) return '';
  const pct = cents => Math.max(0, Math.min(100, cents / paid * 100)).toFixed(2) + '%';
  const note = [plural(open, 'unsettled expense'), yours.sheets.length > 1 && plural(yours.sheets.length, 'open sheet'), parts && money(partTotal(yours.payments)) + ' part-paid'].filter(Boolean).join(' · ');
  return html`<section class="section">
    <div class="section-head"><h2>Who paid</h2></div>
    <div class="card balance">
      <div class="balance-bar" role="img" aria-label=${`You paid ${money(youPaid)}, they paid ${money(theyPaid)}. Your fair share is ${money(share)}.`}>
        <i class=${'couple-' + mine} style=${`--w:${pct(youPaid)}`}></i><i class=${'couple-' + other} style="flex:1"></i>
      </div>
      <div class="balance-legend">
        <span class=${'couple-' + mine}><i class="dot"></i>You paid <b>${money(youPaid)}</b></span>
        <span class=${'couple-' + other}><i class="dot"></i>They paid <b>${money(theyPaid)}</b></span>
      </div>
      <p class="balance-meta">${note}</p>
    </div>
  </section>`;
}

/** Where the money went: the running total against the last sheet, then the top categories. */
function Spending({data, sheet}) {
  const curve = spendCurve(data, sheet.id, today());
  const ranked = sheetCategories(data, sheet.id), total = ranked.reduce((n, [, c]) => n + c, 0);
  if (!total) return '';
  return html`<section class="section" aria-label="Spending by category">
    <div class="section-head"><h2>Where it went</h2><button type="button" class="link" onClick=${() => push('sheet', {id: sheet.id, tab: 'insights'})}>See all</button></div>
    ${curve?.before && html`<div class="card spend">
      <span class="spend-key"><span><i class="is-now"></i>This sheet</span><span><i></i>Last sheet</span></span>
      <${SpendLine} curve=${curve}/>
      <span class="spend-axis"><span>${shortDate(sheet.start)}</span><span>${sheet.end ? shortDate(sheet.end) : 'Today'}</span></span>
    </div>`}
    <div class="card cats">${ranked.slice(0, 4).map(([name, cents]) => {
      const look = categoryLook(name);
      return html`<div class=${cx('cat', 'tone-' + look.tone)} key=${name}>
        <span class="cat-head"><${Icon} name=${look.icon}/><span>${name}</span><b>${money(cents)}</b></span>
        <span class="cat-bar"><i style=${`--w:${(cents / total * 100).toFixed(1)}%`}></i></span>
      </div>`;
    })}</div>
  </section>`;
}

/** This sheet's running spend as a line, with the sheet before dashed behind it. */
function SpendLine({curve}) {
  const w = 320, h = 84, pad = 6, {length, shown, now, before} = curve;
  const top = Math.max(1, now[now.length - 1] || 0, ...(before || [0]));
  const x = i => (length > 1 ? i / (length - 1) : 0) * (w - 2 * pad) + pad;
  const y = cents => h - pad - cents / top * (h - 2 * pad);
  const path = list => list.map((c, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(c).toFixed(1)}`).join(' ');
  const end = [x(shown - 1), y(now[shown - 1] || 0)];
  return html`<svg class="spend-line" viewBox=${`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
    ${before && html`<path class="spend-before" d=${path(before)}/>`}
    <path class="spend-fill" d=${`${path(now)} L${end[0].toFixed(1)} ${h} L${x(0).toFixed(1)} ${h} Z`}/>
    <path class="spend-now" d=${path(now)}/>
    <circle class="spend-dot" cx=${end[0].toFixed(1)} cy=${end[1].toFixed(1)} r="4.5"/>
  </svg>`;
}

/**
 * Open sheets as rows: with one open sheet, that sheet; with several, every one
 * besides the current sheet's card. A sheet reopened from the archive shows here
 * like any open sheet, even when all its expenses are already settled.
 */
function OpenSheets({data, title, rows, mine}) {
  if (!rows.length) return '';
  return html`<section class="section" data-open-sheets>
    <div class="section-head"><h2>${title}</h2><button type="button" class="link" onClick=${() => go('sheets')}>All sheets</button></div>
    <div class="card list">${rows.map(({sheet: s}) => {
      const {total, open} = sheetSummary(data, s.id), net = sheetOverview(data, s.id, mine).net;
      const state = open.length ? `${open.length} unsettled` : total ? 'All settled' : 'No expenses yet';
      return html`<div class="srow-wrap" key=${s.id}><button type="button" class="srow" data-view-sheet=${s.id} onClick=${() => push('sheet', {id: s.id})}>
        <span class="srow-icon" aria-hidden="true"><${Icon} name=${s.pinned ? 'pin' : 'folder'}/></span>
        <span class="srow-text"><strong>${s.name}</strong><small>${rangeLabel(s)} · ${state}</small></span>
        <span class="srow-end"><b class=${net > 0 ? 'is-owe' : net < 0 ? 'is-owed' : ''}>${net ? money(Math.abs(net)) : money(total)}</b><small>${net > 0 ? 'you owe' : net < 0 ? 'owed to you' : 'spent'}</small></span>
      </button><${SheetMore} sheet=${s}/></div>`;
    })}</div>
  </section>`;
}

/** Days elapsed in the sheet, as a ring. Open-ended sheets show the day count. */
export function Ring({progress}) {
  if (!progress) return '';
  const r = 22, c = 2 * Math.PI * r, pct = progress.pct ?? 0;
  return html`<span class="ring" role="img" aria-label=${progress.total ? `Day ${progress.day} of ${progress.total}` : `Day ${progress.day}`}>
    <svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r=${r} class="ring-track"/>${progress.total && html`<circle cx="26" cy="26" r=${r} class="ring-fill" style=${`stroke-dasharray:${c};stroke-dashoffset:${c * (1 - pct)}`}/>`}</svg>
    <span class="ring-text"><b>${progress.total ? progress.left : progress.day}</b><small>${progress.total ? 'left' : progress.day === 1 ? 'day' : 'days'}</small></span>
  </span>`;
}
