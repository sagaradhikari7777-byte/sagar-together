import {html} from '../../vendor/preact-htm.js';
import {useStore, savedDraft} from '../store.js';
import {present, push, go} from '../nav.js';
import {Page, Amount, Icon, CategoryGlyph, Empty, cx} from '../ui.js';
import {ExpenseRow, ThemeToggle, SheetMore} from '../common.js';
import {group, otherCouple, coupleName, greeting, money, plural, today, periodProgress, rangeLabel, categoryLook, shortDate, firstName} from '../format.js';
import {householdOverview, currentSheet as current, recentExpenses, upcomingBills, sheetSummary, sheetOverview, sheetCategories, insightFor, spendCurve} from '../derive.js';
import {partTotal} from '../../settlement-overview.js';
import {openAddExpense} from '../flows/expense.js';
import {draftAmount} from '../amount-entry.js';

export const currentSheet = data => current(data) || undefined;

export function Home() {
  const {data, demo} = useStore('data', 'demo', 'drafts');
  const mine = group(data.seat), other = otherCouple(mine), day = today();
  const yours = householdOverview(data, mine), coupleA = householdOverview(data, 'a');
  const sheet = currentSheet(data), draft = savedDraft();
  const recent = recentExpenses(data, 5);
  const bills = upcomingBills(data, day);
  return html`<${Page} title=${data.name || 'Together'} eyebrow=${`${greeting()}, ${firstName(data.names[data.seat])}`} scrollKey="home"
    actions=${html`<${ThemeToggle}/><button type="button" class="nav-button" onClick=${() => go('activity')} aria-label="Search expenses"><${Icon} name="search"/></button>`}>
    ${sheet && html`<${SpendCard} data=${data} sheet=${sheet}/>`}
    <${BalanceCard} data=${data} yours=${yours} coupleA=${coupleA} mine=${mine} other=${other}/>
    ${draft && html`<button type="button" class="card draft" onClick=${() => openAddExpense()}>
      <span class="draft-emoji" aria-hidden="true">✍️</span>
      <span class="draft-text"><strong>Finish your expense</strong><small>${draft.values.merchant || 'Draft saved on this device'}${draftAmount(draft.values) ? ' · ' + draftAmount(draft.values) : ''}</small></span>
      <span class="btn btn-small btn-secondary">Resume</span>
    </button>`}
    ${sheet ? html`<${CategoryRings} data=${data} sheet=${sheet}/>` : html`<div class="card card-pad">
      <${Empty} emoji="🗂️" title="No open sheet" text="Start a sheet for this fortnight to begin tracking together.">
        <button type="button" class="btn btn-primary" onClick=${() => present('sheet-form', {})}>New sheet</button>
      <//></div>`}
    ${sheet && html`<${OpenSheets} data=${data} title=${yours.sheets.length > 1 ? 'Also open' : 'Open sheet'} rows=${yours.sheets.filter(r => yours.sheets.length === 1 || r.sheet.id !== sheet.id)} mine=${mine}/>`}
    ${bills.length > 0 && html`<section class="section">
      <div class="section-head"><h2>Coming up</h2><button type="button" class="link" onClick=${() => present('bills')}>All bills</button></div>
      <div class="card list">${bills.slice(0, 3).map(b => html`<button type="button" class="srow bill-row" data-bill-record=${b.id} onClick=${() => present('bill-record', {id: b.id})}>
        <${CategoryGlyph} name=${b.category} size="sm"/>
        <span class="bill-row-text"><strong>${b.merchant}</strong><span class=${cx('bill-due', b.nextDue < today() && 'is-overdue')}>${b.nextDue < today() ? 'Overdue' : b.nextDue === today() ? 'Due today' : 'Due ' + shortDate(b.nextDue)}</span></span>
        <${Amount} cents=${b.cents} class="bill-row-amount"/>
      </button>`)}</div>
    </section>`}
    <section class="section">
      <div class="section-head"><h2>Recently</h2>${data.expenses.length > 0 && html`<button type="button" class="link" onClick=${() => go('activity')}>See all</button>`}</div>
      ${recent.length ? html`<div class="card list">${recent.map(e => html`<${ExpenseRow} key=${e.id} expense=${e}/>`)}</div>`
        : data.expenses.length ? html`<div class="card card-pad"><${Empty} emoji="✅" title=${sheet ? 'Nothing new yet' : 'All settled'} text=${sheet ? `${sheet.name} is open with nothing unsettled. Add an expense to get started.` : 'Nothing open right now. Settled expenses and closed sheets are still in Activity and Sheets.'}>
            <button type="button" class="btn btn-primary" onClick=${() => openAddExpense()}><${Icon} name="plus"/> Add an expense</button><//></div>`
        : html`<div class="card card-pad"><${Empty} emoji="🧾" title="Nothing yet" text="Your household’s expenses will appear here as soon as someone adds one.">
            <button type="button" class="btn btn-primary" onClick=${() => openAddExpense()}><${Icon} name="plus"/> Add an expense</button><//></div>`}
    </section>
    ${demo && html`<p class="fineprint">Sample household · changes stay on this screen.</p>`}
  <//>`;
}

/**
 * The balance card: who owes whom across every open sheet, the amount, and
 * Settle up beside it; underneath, what each couple has paid as a two-part bar.
 */
function BalanceCard({data, yours, coupleA, mine, other}) {
  const net = yours.net, open = yours.rows.length, parts = yours.payments.length;
  const status = net > 0 ? 'owe' : net < 0 ? 'owed' : 'even';
  const total = coupleA.total || 0, minePaid = mine === 'a' ? coupleA.paid : total - coupleA.paid;
  const them = coupleName(data.names, other);
  const label = net > 0 ? `You owe ${them}` : net < 0 ? `${them} owe you` : open ? 'Your couples are even' : 'All square';
  // Part payments count as paid, as on the sheet, so the figures add up to the amount still owed.
  const youPaid = minePaid + Math.max(yours.partPaid, 0), theyPaid = total - minePaid + Math.max(-yours.partPaid, 0);
  const paid = youPaid + theyPaid, share = youPaid + net, gap = Math.abs(net);
  const pct = cents => (paid > 0 ? Math.max(0, Math.min(100, cents / paid * 100)) : 0).toFixed(2) + '%';
  const note = open ? [plural(open, 'unsettled expense'), yours.sheets.length > 1 && plural(yours.sheets.length, 'open sheet'), parts && money(partTotal(yours.payments)) + ' part-paid'].filter(Boolean).join(' · ') : 'Nothing waiting to be settled';
  const settle = open > 0 || parts > 0;
  return html`<section class=${cx('card', 'balance', 'is-' + status)} aria-labelledby="wallet-label">
    <div class="balance-row">
      <div class="balance-text"><p id="wallet-label" class="balance-label">${label}</p>${(gap > 0 || settle) && html`<${Amount} cents=${gap} class="amount-lg"/>`}</div>
      ${settle && html`<button type="button" class="btn btn-primary balance-cta" data-action="open-settle" onClick=${() => present('settle', {})}>Settle up</button>`}
    </div>
    ${paid > 0 && html`<div class="balance-bar" role="img" aria-label=${`You paid ${money(youPaid)}, they paid ${money(theyPaid)}. Your fair share is ${money(share)}.`}>
        <i class=${'couple-' + mine} style=${`--w:${pct(youPaid)}`}></i><i class=${'couple-' + other} style="flex:1"></i>
      </div>
      <div class="balance-legend">
        <span class=${'couple-' + mine}><i class="dot"></i>You paid <b>${money(youPaid)}</b></span>
        <span class=${'couple-' + other}><i class="dot"></i>They paid <b>${money(theyPaid)}</b></span>
      </div>`}
    <p class="balance-meta">${note}</p>
  </section>`;
}

/**
 * The current sheet at a glance: what's been spent, how that compares with the
 * sheet before at the same point, and a running line of both. Tapping opens the sheet.
 */
function SpendCard({data, sheet}) {
  const day = today(), {total} = sheetSummary(data, sheet.id), curve = spendCurve(data, sheet.id, day);
  const progress = periodProgress(sheet), insight = insightFor(data, sheet.id, day);
  const left = progress?.total ? (progress.left === 0 ? 'Ends today' : plural(progress.left, 'day') + ' left') : progress ? `Day ${progress.day}` : '';
  const delta = insight?.delta;
  const compare = delta == null || !total ? '' : delta === 0 ? 'same as last time' : `${Math.abs(delta)}% ${delta < 0 ? 'under' : 'over'} last time`;
  return html`<button type="button" class="card spend" data-view-sheet=${sheet.id} onClick=${() => push('sheet', {id: sheet.id})} aria-label=${`Open ${sheet.name}`}>
    <span class="spend-head"><span>${sheet.name}</span><span>${left}</span></span>
    <span class="spend-total"><${Amount} cents=${total} class="amount-lg"/>${compare && html`<small class=${delta > 0 ? 'is-over' : 'is-under'}>${compare}</small>`}</span>
    ${curve && html`<${SpendLine} curve=${curve}/>`}
    <span class="spend-axis"><span>${shortDate(sheet.start)}</span>${curve?.before && html`<span class="spend-key"><i></i>Last sheet</span>`}<span>${sheet.end ? shortDate(sheet.end) : 'Today'}</span></span>
  </button>`;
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

/** The current sheet's top categories as rings: each ring fills to its share of the sheet. */
function CategoryRings({data, sheet}) {
  const ranked = sheetCategories(data, sheet.id), total = ranked.reduce((n, [, c]) => n + c, 0);
  if (!total) return '';
  return html`<section class="card rings" aria-label="Spending by category">
    <div class="rings-head"><span>By category</span><button type="button" class="link" onClick=${() => push('sheet', {id: sheet.id, tab: 'insights'})}>See all</button></div>
    <div class="rings-row">${ranked.slice(0, 4).map(([name, cents]) => {
      const look = categoryLook(name), share = cents / total;
      return html`<span class=${cx('ring-cat', 'tone-' + look.tone)} key=${name} style=${`--p:${(share * 100).toFixed(1)}%`} aria-label=${`${name}: ${money(cents)}, ${Math.round(share * 100)}%`}>
        <span class="ring-dial"><span aria-hidden="true">${look.emoji}</span></span>
        <b>${money(cents).replace(/\.\d\d$/, '')}</b><small>${name}</small>
      </span>`;
    })}</div>
  </section>`;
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
        <span class="srow-icon" aria-hidden="true">${s.pinned ? '📌' : '🗂️'}</span>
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
    <span class="ring-text"><b>${progress.total ? progress.left : progress.day}</b><small>${progress.total ? (progress.left === 1 ? 'day left' : 'days left') : progress.day === 1 ? 'day' : 'days'}</small></span>
  </span>`;
}
