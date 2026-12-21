import {html, useState, useEffect, useRef} from '../../vendor/preact-htm.js';
import {useStore, getState} from '../store.js';
import {present, back, push} from '../nav.js';
import {Page, Icon, Segmented, Empty, Sheet, cx, useIncremental} from '../ui.js';
import {DayGroups, ExpenseRow, SheetMore} from '../common.js';
import {group, coupleName, money, plural, rangeLabel} from '../format.js';
import {journal, categoryChoices, orderedSheets} from '../derive.js';
import {exportCSV} from '../flows/export.js';
import {openAddExpense} from '../flows/expense.js';
import {openPartPayments, partTotal} from '../../settlement-overview.js';

export const emptyFilters = () => ({payer: '', creator: '', receipt: '', category: '', sheet: '', from: '', to: '', sort: 'newest'});
// Activity keeps its search while you move between tabs.
// Activity opens on Open: unsettled expenses first, the full history one tap away.
const memory = {query: '', status: 'open', filters: emptyFilters(), focus: false};
export function focusActivitySearch() { memory.focus = true; }

export function Activity() {
  const {data} = useStore('data');
  const [query, setQuery] = useState(memory.query), [status, setStatus] = useState(memory.status), [filters, setFilters] = useState(memory.filters);
  const search = useRef();
  useEffect(() => { Object.assign(memory, {query, status, filters}); }, [query, status, filters]);
  useEffect(() => { if (memory.focus) { memory.focus = false; search.current?.focus(); } }, []);
  const options = {...filters, query, status};
  const {shown, summary} = journal(data, options, group(data.seat));
  const [count, more] = useIncremental(shown.length, {resetKey: JSON.stringify(options)});
  const visible = shown.slice(0, count);
  const active = ['payer', 'creator', 'receipt', 'category', 'sheet', 'from', 'to'].filter(k => filters[k]).length + (filters.sort !== 'newest' ? 1 : 0);
  const byAmount = ['largest', 'smallest'].includes(filters.sort);
  const clear = () => { setQuery(''); setStatus('open'); setFilters(emptyFilters()); };
  // Part payments aren't expenses, but they change what the open expenses still cost, so Open and All mention them.
  const parts = status === 'settled' ? [] : openPartPayments(data.settlements, new Set(data.sheets.filter(s => !s.archived && (!filters.sheet || s.id === filters.sheet)).map(s => s.id)));
  const openSheets = orderedSheets(data).filter(s => !s.archived);
  const nothingOpen = !shown.length && status === 'open' && !query.trim() && !active && data.expenses.length > 0;
  return html`<${Page} title="Activity" scrollKey="activity"
    actions=${html`<button type="button" onClick=${() => exportCSV(shown)} disabled=${!shown.length} class="nav-button nav-button-label" aria-label="Export shown expenses as CSV" data-action="export-results"><${Icon} name="download"/><span aria-hidden="true">Export</span></button>`}>
    <div class="searchbar">
      <label class="search"><${Icon} name="search"/><input id="search" ref=${search} type="search" placeholder="Merchant, person or amount" aria-label="Search expenses" value=${query} onInput=${e => setQuery(e.currentTarget.value)} autocomplete="off"/>
        ${query && html`<button type="button" class="search-clear" onClick=${() => { setQuery(''); search.current?.focus(); }} aria-label="Clear search"><${Icon} name="x-circle"/></button>`}</label>
    </div>
    <div class="toolbar">
      <${Segmented} label="Status" value=${status} onChange=${setStatus} options=${[{value: 'open', label: 'Open'}, {value: 'settled', label: 'Settled'}, {value: 'all', label: 'All'}]}/>
      <button type="button" class=${cx('chip-button', active && 'is-active')} data-action="filters" onClick=${() => present('filters', {filters, onApply: setFilters})}><${Icon} name="sliders"/>Filters${active ? ` · ${active}` : ''}</button>
    </div>
    ${shown.length > 0 && html`<div class="result-line"><span>${plural(shown.length, 'expense')} · <b>${money(summary.total)}</b></span><span>Your couple’s share <b>${money(summary.share)}</b></span></div>`}
    ${parts.length > 0 && html`<div class="result-line result-parts"><span>${plural(parts.length, 'part payment')} on open sheets · <b>${money(partTotal(parts))}</b> already off the balance</span><button type="button" class="link" data-action="part-payments" onClick=${() => present('payments')}>History</button></div>`}
    ${nothingOpen ? html`<div class="card card-pad">${openSheets.length
        // An open sheet with nothing on it yet is still open: say so, and offer to add to it.
        ? html`<${Empty} icon="folder" title=${openSheets.length === 1 ? `${openSheets[0].name} is open` : `${openSheets.length} sheets are open`} text="Nothing has been added yet. Earlier expenses are under Settled.">
            <button type="button" class="btn btn-primary" data-action="add-open" onClick=${() => openAddExpense(openSheets.length === 1 ? {sheet: openSheets[0].id} : undefined)}><${Icon} name="plus"/> Add an expense</button>
            <button type="button" class="btn btn-secondary" data-action="show-settled" onClick=${() => setStatus('settled')}>Show settled expenses</button><//>`
        : html`<${Empty} icon="check" title="Nothing open" text="Every expense is settled and every sheet is closed. Earlier expenses are under Settled.">
            <button type="button" class="btn btn-secondary" data-action="show-settled" onClick=${() => setStatus('settled')}>Show settled expenses</button><//>`}</div>`
      : shown.length === 0 ? html`<div class="card card-pad"><${Empty} icon=${data.expenses.length ? 'search' : 'receipt'} title=${data.expenses.length ? 'No matches' : 'No expenses yet'} text=${data.expenses.length ? 'Try a different search or clear your filters.' : 'Add an expense and it will show up here.'}>
        ${data.expenses.length > 0 && status !== 'all' && html`<button type="button" class="btn btn-primary" data-action="search-all" onClick=${() => setStatus('all')}>Search all expenses</button>`}
        ${data.expenses.length > 0 && html`<button type="button" class="btn btn-secondary" data-action="reset-filters" onClick=${clear}>Clear search and filters</button>`}<//></div>`
      : html`<${SheetGroups} data=${data} shown=${shown} visible=${visible} byAmount=${byAmount}/>`}
    ${more}
  <//>`;
}

/**
 * Results grouped by sheet, newest sheet first (pinned on top), each headed by
 * its name, dates and the total of its matching expenses. Within a sheet,
 * expenses stay grouped by day, or in one list when sorted by amount.
 */
function SheetGroups({data, shown, visible, byAmount}) {
  const totals = new Map(), counts = new Map(), parts = new Map();
  for (const e of shown) { totals.set(e.sheet, (totals.get(e.sheet) || 0) + e.cents); counts.set(e.sheet, (counts.get(e.sheet) || 0) + 1); }
  for (const e of visible) { if (!parts.has(e.sheet)) parts.set(e.sheet, []); parts.get(e.sheet).push(e); }
  const days = dayTotalsBySheet(shown);
  const order = orderedSheets(data).filter(s => parts.has(s.id));
  // Expenses whose sheet no longer exists still show, last.
  const orphans = [...parts.keys()].filter(id => !order.some(s => s.id === id));
  return html`<div class="stack-lg">${[...order, ...orphans.map(id => ({id, name: 'No sheet'}))].map(s => html`<section class="sheet-group" key=${s.id} data-sheet-group=${s.id}>
    <div class="sheet-group-bar">
      <button type="button" class="sheet-group-head" onClick=${() => s.start && push('sheet', {id: s.id})} aria-label=${`Open ${s.name}`}>
        <span class="sheet-group-title"><strong>${s.name}</strong><small>${[s.start && rangeLabel(s), s.archived ? 'Closed' : s.start && 'Open', plural(counts.get(s.id), 'expense')].filter(Boolean).join(' · ')}</small></span>
        <b>${money(totals.get(s.id))}</b>
      </button>${s.start && html`<${SheetMore} sheet=${s}/>`}
    </div>
    ${byAmount ? html`<div class="card list">${parts.get(s.id).map(e => html`<${ExpenseRow} key=${e.id} expense=${e}/>`)}</div>`
      : html`<${DayGroups} expenses=${parts.get(s.id)} totals=${days.get(s.id)}/>`}
  </section>`)}</div>`;
}
const dayTotalsBySheet = list => {
  const map = new Map();
  for (const e of list) { let t = map.get(e.sheet); if (!t) map.set(e.sheet, t = new Map()); t.set(e.date, (t.get(e.date) || 0) + e.cents); }
  return map;
};

export function FiltersSheet({filters, onApply}) {
  const {data} = getState();
  const [f, setF] = useState(filters), [error, setError] = useState('');
  const set = (key, value) => setF({...f, [key]: value});
  const categories = categoryChoices(data);
  const mine = group(data.seat);
  // Couples first, so a whole side of the household is one pick; then each person.
  const people = html`<optgroup label="Couples">${['a', 'b'].map(c => html`<option value=${c}>${c === mine ? 'Your couple · ' : ''}${coupleName(data.names, c)}</option>`)}</optgroup>
    <optgroup label="People">${data.names.map((n, i) => html`<option value=${i}>${i === data.seat ? 'You · ' : ''}${n}</option>`)}</optgroup>`;
  const apply = () => {
    if (f.from && f.to && f.from > f.to) return setError('Choose an end date on or after the start.');
    onApply(f); back();
  };
  return html`<${Sheet} title="Filters" size="large" left=${html`<button type="button" class="nav-text" id="clear-filters" onClick=${() => { onApply(emptyFilters()); back(); }}>Clear</button>`}
    footer=${html`<button type="button" class="btn btn-primary btn-block" onClick=${apply}>Show expenses</button>`}>
    <form id="filter-form" class="form" onSubmit=${e => { e.preventDefault(); apply(); }}>
      <div class="field-pair">
        <label class="field"><span>Paid by</span><select name="payer" value=${f.payer} onChange=${e => set('payer', e.currentTarget.value)}><option value="">Everyone</option>${people}</select></label>
        <label class="field"><span>Added by</span><select name="creator" value=${f.creator} onChange=${e => set('creator', e.currentTarget.value)}><option value="">Everyone</option>${people}</select></label>
      </div>
      <div class="field-pair">
        <label class="field"><span>Category</span><select name="category" value=${f.category} onChange=${e => set('category', e.currentTarget.value)}><option value="">All categories</option>${categories.map(c => html`<option value=${c}>${c}</option>`)}</select></label>
        <label class="field"><span>Receipt</span><select name="receipt" value=${f.receipt} onChange=${e => set('receipt', e.currentTarget.value)}><option value="">Any</option><option value="with">With receipt</option><option value="without">Missing receipt</option></select></label>
      </div>
      <label class="field"><span>Sheet</span><select name="sheet" value=${f.sheet} onChange=${e => set('sheet', e.currentTarget.value)}><option value="">All sheets</option>${data.sheets.map(s => html`<option value=${s.id}>${s.name}${s.archived ? ' · Closed' : ''}</option>`)}</select></label>
      <div class="field-pair">
        <label class="field"><span>From</span><input type="date" name="from" value=${f.from} onInput=${e => set('from', e.currentTarget.value)}/></label>
        <label class="field"><span>To</span><input type="date" name="to" value=${f.to} onInput=${e => set('to', e.currentTarget.value)}/></label>
      </div>
      <label class="field"><span>Sort</span><select name="sort" value=${f.sort} onChange=${e => set('sort', e.currentTarget.value)}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="largest">Highest amount</option><option value="smallest">Lowest amount</option></select></label>
      ${error && html`<p class="form-error" role="alert">${error}</p>`}
    </form>
  <//>`;
}
