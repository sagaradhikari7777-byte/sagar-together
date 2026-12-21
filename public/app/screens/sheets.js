import {html, useState} from '../../vendor/preact-htm.js';
import {useStore, getState, save, toast} from '../store.js';
import {present, push, back, closeSheet, replace} from '../nav.js';
import {Page, Icon, Amount, Pill, Empty, Sheet, Segmented, FairShareBar, CategoryGlyph, MerchantMark, Avatar, cx, useIncremental} from '../ui.js';
import {DayGroups, ActionsSheet, SheetMore, ComingUp, confirm} from '../common.js';
import {Ring} from './home.js';
import {PaymentsList} from './household.js';
import {group, otherCouple, coupleName, money, plural, rangeLabel, periodProgress, today, categoryLook, addDays, pad} from '../format.js';
import {orderedSheets, sheetSummary, sheetOverview, sheetPartPayments, sheetBreakdown, sheetsById, dayTotals, canDeleteSheet as canDeleteInSnapshot} from '../derive.js';
import {exportCSV, summaryText, shareText} from '../flows/export.js';
import {partTotal} from '../../settlement-overview.js';
import {openAddExpense} from '../flows/expense.js';

const sheetState = (data, sheet) => sheetSummary(data, sheet.id);
export const canDeleteSheet = (data, id) => canDeleteInSnapshot(data, id);

function statusOf(sheet, st) {
  if (sheet.archived) return {label: 'Closed', tone: 'quiet'};
  if (st.open.length) return {label: `${st.open.length} unsettled`, tone: 'caution'};
  return st.items.length ? {label: 'Settled', tone: 'positive'} : {label: 'No expenses', tone: 'quiet'};
}

export function Sheets() {
  const {data} = useStore('data');
  const ordered = orderedSheets(data);
  const open = ordered.filter(s => !s.archived), archived = ordered.filter(s => s.archived);
  return html`<${Page} title="Sheets" scrollKey="sheets"
    actions=${html`<button type="button" class="nav-button nav-button-label" data-action="new-sheet" onClick=${() => present('sheet-form', {})} aria-label="New sheet"><${Icon} name="plus"/><span aria-hidden="true">New</span></button>`}>
    <div class="tally" role="group" aria-label="Sheets">
      <span><b data-count="open">${open.length}</b> open</span><span><b data-count="archived">${archived.length}</b> closed</span>
    </div>
    ${open.length ? html`<div class="stack-lg">${open.map(s => html`<${SheetCard} key=${s.id} sheet=${s} data=${data}/>`)}</div>`
      : html`<div class="card card-pad"><${Empty} icon="folder" title="No open sheets" text="Settled sheets move to Closed. Start a new sheet for the next period.">
          <button type="button" class="btn btn-primary" onClick=${() => present('sheet-form', {})}><${Icon} name="plus"/> New sheet</button><//></div>`}
    <${ComingUp} data=${data}/>
    ${archived.length > 0 && html`<section class="section">
      <div class="section-head"><h2>Closed</h2></div>
      <div class="card list">${archived.map(s => {
        const st = sheetState(data, s);
        return html`<div class="srow-wrap" key=${s.id}><button type="button" class="srow" data-view-sheet=${s.id} onClick=${() => push('sheet', {id: s.id})}>
          <span class="srow-icon" aria-hidden="true"><${Icon} name="check"/></span>
          <span class="srow-text"><strong>${s.name}</strong><small>${rangeLabel(s)}</small></span>
          <span class="srow-end"><b>${money(st.total)}</b><small>${plural(st.items.length, 'expense')}</small></span>
        </button><${SheetMore} sheet=${s}/></div>`;
      })}</div>
    </section>`}
  <//>`;
}

function SheetCard({sheet, data}) {
  const st = sheetState(data, sheet), status = statusOf(sheet, st), progress = periodProgress(sheet);
  const mine = group(data.seat), o = sheetOverview(data, sheet.id, mine);
  const other = otherCouple(mine);
  const left = progress?.total ? (progress.left === 0 ? 'ends today' : plural(progress.left, 'day') + ' left') : progress ? `day ${progress.day}` : '';
  const settle = st.open.length > 0 || o.payments.length > 0;
  return html`<div class="card sheetcard-wrap"><button type="button" class="sheetcard" data-view-sheet=${sheet.id} data-swipe-sheet=${sheet.id} onClick=${() => push('sheet', {id: sheet.id})}>
    <span class="sheetcard-title">${sheet.pinned && html`<${Icon} name="pin" class="sheetcard-pin"/>`}<strong>${sheet.name}</strong></span>
    <span class="sheetcard-range">${rangeLabel(sheet)}${left && ` · ${left}`} · <span class=${'sheetcard-status is-' + status.tone}>${status.label.toLowerCase()}</span></span>
    ${progress?.total && html`<span class="meter" aria-hidden="true"><i style=${`--w:${Math.round(progress.pct * 100)}%`}></i></span>`}
    <span class="sheetcard-figures">
      <span><small>Spent</small><b>${money(st.total)}</b></span>
      ${o.payments.length ? html`<span><small>Part-paid</small><b>${money(partTotal(o.payments))}</b></span>`
        : st.unsettled !== st.total ? html`<span><small>Unsettled</small><b>${money(st.unsettled)}</b></span>`
        : html`<span><small>Expenses</small><b>${st.items.length}</b></span>`}
      <span><small>${o.net > 0 ? 'You owe' : o.net < 0 ? 'They owe you' : 'Balance'}</small><b class=${o.net > 0 ? 'is-owe' : ''}>${o.net ? money(Math.abs(o.net)) : 'Even'}</b></span>
    </span>
    ${o.net !== 0 && html`<span class="sheetcard-line">${o.net > 0 ? `${coupleName(data.names, mine)} pay ${coupleName(data.names, other)}` : `${coupleName(data.names, other)} pay ${coupleName(data.names, mine)}`}</span>`}
  </button><${SheetMore} sheet=${sheet}/>
  ${settle && html`<button type="button" class="btn btn-primary btn-block" data-action="settle-card" onClick=${() => present('settle', {sheetId: sheet.id})}>${o.net ? 'Settle up' : 'Close sheet'}</button>`}</div>`;
}

// ───────── Sheet page ─────────
export function SheetPage({id, tab: startTab}) {
  const {data} = useStore('data');
  const sheet = sheetsById(data).get(id);
  const [tab, setTab] = useState(startTab || 'expenses'), [status, setStatus] = useState(sheet?.archived ? 'settled' : 'open');
  const st = sheet ? sheetState(data, sheet) : null;
  // Open and Settled only split the list when a sheet holds both; otherwise every expense shows.
  const mixed = !!st && st.open.length > 0 && st.settled.length > 0, view = mixed ? status : 'all';
  const listed = !st ? [] : view === 'all' ? st.items : view === 'open' ? st.open : st.settled;
  const [count, more] = useIncremental(tab === 'expenses' ? listed.length : 0, {first: 25, resetKey: view});
  if (!sheet) return html`<${Page} title="Sheet" back><div class="card card-pad"><${Empty} icon="trash" title="This sheet no longer exists"/></div><//>`;
  const stat = statusOf(sheet, st), progress = periodProgress(sheet);
  const coupleA = sheetOverview(data, id, 'a'), mine = group(data.seat), yours = sheetOverview(data, id, mine);
  const other = otherCouple(mine), [from, to] = yours.net < 0 ? [other, mine] : [mine, other];
  const payments = data.settlements.filter(r => r.sheet === id), parts = sheetPartPayments(data, id);
  const partPaid = partTotal(parts);
  return html`<${Page} title=${sheet.name} eyebrow=${rangeLabel(sheet)} back scrollKey=${'sheet-' + id}
    actions=${html`<button type="button" class="nav-button" onClick=${() => present('sheet-actions', {id})} aria-label=${'Actions for ' + sheet.name}><${Icon} name="dots"/></button>`}>
    <section class="card hero-card">
      <div class="hero-row">
        <div><${Amount} cents=${st.total} class="amount-lg"/><p class="muted">Spent · <span class=${'hero-status is-' + stat.tone}>${st.open.length && st.unsettled !== st.total ? money(st.unsettled) + ' unsettled' : stat.label.toLowerCase()}</span></p></div>
        ${!sheet.archived && html`<${Ring} progress=${progress}/>`}
      </div>
      ${st.total > 0 && html`<${FairShareBar} names=${data.names} overview=${coupleA}/>`}
      ${yours.net !== 0 ? html`<p class="hero-owe"><b>${coupleName(data.names, from)}</b> pay <b>${money(Math.abs(yours.net))}</b> to ${coupleName(data.names, to)}</p>`
        : st.open.length ? html`<p class="hero-even">${parts.length ? 'Part payments have covered the balance.' : 'These expenses balance out.'}</p>` : ''}
      ${parts.length > 0 && html`<p class="hero-part" data-part-paid=${partPaid}>${money(partPaid)} already paid in ${plural(parts.length, 'part payment')}</p>`}
      <div class="hero-actions">
        ${!sheet.archived && html`<button type="button" class="btn btn-secondary" data-action="add" onClick=${() => openAddExpense({sheet: id})}><${Icon} name="plus"/> Add expense</button>`}
        ${(st.open.length > 0 || parts.length > 0) && html`<button type="button" class="btn btn-primary" data-action="settle" onClick=${() => present('settle', {sheetId: id})}>${yours.net ? 'Settle up' : 'Close sheet'}</button>`}
        ${sheet.archived && html`<button type="button" class="btn btn-secondary" onClick=${() => sheetAction('archive', id)}><${Icon} name="undo"/> Reopen sheet</button>`}
      </div>
    </section>
    <${Segmented} label="Sheet view" value=${tab} onChange=${setTab} class="segmented-wide" options=${[{value: 'expenses', label: 'Expenses'}, {value: 'insights', label: 'Insights'}, {value: 'payments', label: `Payments${payments.length ? ' · ' + payments.length : ''}`}]}/>
    ${tab === 'expenses' && html`
      ${mixed && html`<div class="toolbar"><${Segmented} label="Expense status" value=${status} onChange=${setStatus} options=${[{value: 'open', label: `Open · ${st.open.length}`}, {value: 'settled', label: `Settled · ${st.items.length - st.open.length}`}, {value: 'all', label: 'All'}]}/></div>`}
      ${listed.length ? html`<${DayGroups} expenses=${listed.slice(0, count)} totals=${dayTotals(listed)}/>${more}` : html`<div class="card card-pad"><${Empty} icon=${st.items.length ? 'check' : 'receipt'} title=${st.items.length ? (view === 'open' ? 'Nothing unsettled' : 'Nothing settled yet') : 'This sheet is empty'} text=${st.items.length ? '' : 'Expenses you add to this sheet will appear here.'}/></div>`}`}
    ${tab === 'insights' && html`<${Insights} data=${data} id=${id} items=${st.items} yours=${yours} partPaid=${partPaid} parts=${parts.length}/>`}
    ${tab === 'payments' && html`<${PaymentsList} records=${payments}/>`}
  <//>`;
}

function Insights({data, id, items, yours, partPaid, parts}) {
  const [mode, setMode] = useState('category');
  if (!items.length) return html`<div class="card card-pad"><${Empty} icon="chart" title="No spending yet" text="Insights appear once this sheet has expenses."/></div>`;
  // Part payments are money moving between couples, not spending, so they sit above the breakdown.
  const progress = parts > 0 && html`<section class="card card-pad settle-progress" aria-label="Settling progress">
    <div class="settle-progress-head"><span><small>Paid so far</small><b>${money(partPaid)}</b></span><span><small>Still to settle</small><b>${money(Math.abs(yours.net))}</b></span></div>
    <div class="meter" aria-hidden="true"><i style=${`--w:${Math.round(partPaid / (partPaid + Math.abs(yours.net) || 1) * 100)}%`}></i></div>
    <p class="muted">${plural(parts, 'part payment')} recorded. Spending below is unchanged by payments.</p>
  </section>`;
  const total = items.reduce((n, e) => n + e.cents, 0);
  const key = mode === 'category' ? 'category' : mode === 'merchant' ? 'merchant' : 'payer';
  let rows = sheetBreakdown(data, id, key);
  if (rows.length > 6) rows = [...rows.slice(0, 5), {name: 'Everything else', cents: rows.slice(5).reduce((n, r) => n + r.cents, 0), count: rows.slice(5).reduce((n, r) => n + r.count, 0), rest: true}];
  const max = Math.max(...rows.map(r => r.cents), 1);
  return html`${progress}<section class="card card-pad insights" aria-label="Spending breakdown">
    <${Segmented} label="Group by" value=${mode} onChange=${setMode} options=${[{value: 'category', label: 'Categories'}, {value: 'merchant', label: 'Merchants'}, {value: 'payer', label: 'People'}]}/>
    <div class="bars">${rows.map(r => {
      const label = mode === 'payer' && !r.rest ? data.names[r.name] : r.name;
      const lead = mode === 'payer' && !r.rest ? html`<${Avatar} name=${data.names[r.name]} seat=${r.name} size="sm"/>` : mode === 'category' ? html`<${CategoryGlyph} name=${r.name} size="sm"/>` : html`<${MerchantMark} name=${r.name} size="sm"/>`;
      const tone = mode === 'category' ? 'tone-' + categoryLook(r.name).tone : mode === 'payer' && !r.rest ? 'couple-' + group(r.name) : 'tone-slate';
      return html`<div class="bar-row">
        <div class="bar-head">${lead}<span class="bar-name">${label}<small>${plural(r.count, 'expense')}</small></span><span class="bar-value"><b>${money(r.cents)}</b><small>${Math.round(r.cents / total * 100)}%</small></span></div>
        <div class="bar-track"><i class=${tone} style=${`--w:${Math.max(4, r.cents / max * 100)}%`}></i></div>
      </div>`;
    })}</div>
  </section>`;
}

export async function sheetAction(action, id) {
  try { await save({action, id}); toast(action === 'pin' ? 'Pin updated' : getState().data.sheets.find(s => s.id === id)?.archived ? 'Sheet closed' : 'Sheet reopened'); return true; }
  catch (e) { toast(e.message); return false; }
}

export function SheetActions({sheetKey, id}) {
  const {data} = getState(), s = data.sheets.find(x => x.id === id);
  if (!s) return '';
  const st = sheetState(data, s), deletable = canDeleteSheet(data, id);
  const done = fn => async () => { if (await fn()) closeSheet(sheetKey); };
  // Settling a sheet closes it, so a sheet with open expenses closes through Settle up.
  const unsettled = st.open.length > 0 || sheetPartPayments(data, id).length > 0;
  const onPage = getState().nav.pages.at(-1)?.type === 'sheet' && getState().nav.pages.at(-1)?.props.id === id;
  return html`<${ActionsSheet} title=${s.name} subtitle=${rangeLabel(s)}
    footnote=${!deletable ? 'This sheet has someone else’s expenses or a settlement on it, so it can’t be deleted. Close it instead.' : ''}
    actions=${[
      !onPage && {label: 'Open sheet', icon: 'chevron', id: 'option-open', run: () => { closeSheet(sheetKey); push('sheet', {id}); }},
      {label: 'Edit sheet', icon: 'edit', id: 'option-edit', run: () => replace('sheet-form', {id})},
      {label: s.pinned ? 'Unpin sheet' : 'Pin to Home', icon: 'pin', id: 'option-pin', run: done(() => sheetAction('pin', id))},
      s.archived ? {label: 'Reopen sheet', icon: 'undo', id: 'option-archive', run: done(() => sheetAction('archive', id))}
        : unsettled ? {label: 'Settle up and close', icon: 'archive', id: 'option-settle-close', run: () => replace('settle', {sheetId: id})}
        : {label: 'Close sheet', icon: 'archive', id: 'option-archive', run: done(() => sheetAction('archive', id))},
      {label: 'Share summary', icon: 'share', run: () => shareText(summaryText(st.items, s.name)).catch(() => {})},
      {label: 'Export as CSV', icon: 'download', disabled: !st.items.length, run: () => exportCSV(st.items)},
      {label: 'Delete sheet', icon: 'trash', destructive: true, id: 'option-delete', disabled: !deletable, run: () => confirm({
        title: 'Delete sheet?', message: `Delete “${s.name}” and its ${plural(st.items.length, 'expense')}? This can’t be undone.`, confirm: 'Delete sheet', destructive: true,
        run: async () => { await save({action: 'sheet-delete', id}); closeSheet(sheetKey); if (getState().nav.pages.some(p => p.type === 'sheet' && p.props.id === id)) back(); toast('Sheet deleted'); },
      })},
    ]}/>`;
}

export function SheetForm({sheetKey, id}) {
  const {data} = getState(), editing = data.sheets.find(s => s.id === id);
  const suggestStart = today();
  const [name, setName] = useState(editing?.name || ''), [start, setStart] = useState(editing?.start || suggestStart), [end, setEnd] = useState(editing?.end || '');
  const [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const submit = async event => {
    event.preventDefault();
    if (!name.trim()) return setError('Give the sheet a name.');
    if (end && end < start) return setError('End date must follow start date.');
    setBusy(true);
    try {
      await save(editing ? {action: 'sheet-edit', id, name: name.trim(), start, end} : {action: 'sheet', name: name.trim(), start, end});
      closeSheet(sheetKey); toast(editing ? 'Sheet updated' : 'Sheet created');
    } catch (e) { setError(e.message); setBusy(false); }
  };
  const quick = days => setEnd(addDays(start, days - 1));
  const monthEnd = () => { const [y, m] = start.split('-').map(Number); setEnd(`${y}-${pad(m)}-${pad(new Date(y, m, 0).getDate())}`); };
  return html`<${Sheet} title=${editing ? 'Edit sheet' : 'New sheet'}>
    <form id="new-sheet-form" class="form" onSubmit=${submit}>
      <label class="field"><span>Name</span><input name="title" value=${name} onInput=${e => setName(e.currentTarget.value)} placeholder="e.g. October 2nd fortnight" maxlength="60" autocomplete="off" autocapitalize="words" required/></label>
      <div class="field-pair">
        <label class="field"><span>Starts</span><input type="date" name="start" value=${start} onInput=${e => setStart(e.currentTarget.value)} required/></label>
        <label class="field"><span>Ends · optional</span><input type="date" name="end" value=${end} onInput=${e => setEnd(e.currentTarget.value)}/></label>
      </div>
      <div class="chips"><span class="chips-label">Length</span><button type="button" class="chip" onClick=${() => quick(7)}>1 week</button><button type="button" class="chip" onClick=${() => quick(14)}>Fortnight</button><button type="button" class="chip" onClick=${monthEnd}>To month end</button><button type="button" class="chip" onClick=${() => setEnd('')}>Open-ended</button></div>
      ${error && html`<p class="form-error" role="alert">${error}</p>`}
      <button type="submit" class="btn btn-primary btn-block" disabled=${busy}>${editing ? 'Save changes' : 'Create sheet'}</button>
    </form>
  <//>`;
}
