---
name: Together
description: Apple Wallet style. Black or soft grey canvas, one soft colour card, plain rounded cards, Inter throughout, blue accent, blue and orange couples.
colors:
  canvas: "#f2f2f7"
  surface: "#ffffff"
  label: "#1b1b1f"
  accent: "#007aff"
  dark-canvas: "#000000"
  dark-surface: "#1c1c1e"
  dark-accent: "#0a84ff"
typography:
  family: "Inter (self-hosted variable font) for everything"
  body: "16px / 1.45"
  input: "16px minimum"
rounded:
  card: "22px"
  sheet: "34px"
  pill: "999px"
---

# Together

Two couples, one household wallet. Since 2026-12-22 the look is **Apple Wallet style**: Sagar picked it from four tappable mockups (project files redesign-6/, `1-wallet.png`), replacing the Copilot style of 2026-12-21. Dark mode is true black with charcoal cards; light mode is iOS grey (`#f2f2f7`) with white cards. The only decoration is the soft green, white and pink colour card on Home (and the example on the welcome screen). Main buttons are white pills in dark and black pills in light; links, the active tab and the round + are blue. Inter is the only typeface. Amounts are one plain figure ("$408.45").

The tab bar is a floating glass pill with four tabs and a separate round blue + beside it. Content blurs and fades underneath.

Home, top to bottom: the **colour card** (current sheet, days left, total spent, how it compares with last time, and what each couple paid on it), a slim **balance card** (who owes whom, with Settle up), the draft banner, **Latest** (four expenses), Coming up bills and **Where it went** (the running line against the last sheet, then the top four categories as bars). Open sheets are listed only on the Sheets tab.

## Principles

1. **Colour is identity.** Blue is couple A and orange is couple B. They appear wherever people do: avatars, dots, split bars, the fair-share bar and the payer → receiver flow. Green means settled or money coming to you; amber means something waits; red is only for destructive actions.
2. **One hero per screen.** Home has the colour card; a sheet has its hero card; Settle has the amount. Everything else stays quiet.
3. **Numbers first.** Amounts use tabular figures and read as one plain figure. Screen readers get the plain amount.
4. **Native feel.** Bottom sheets with a grabber and drag-to-dismiss, a custom keypad for amounts, swipe actions on rows, 44pt targets, 16px inputs so iOS never zooms, and the iPhone edge-back gesture in the installed app.
5. **Deliberate money actions.** Recording a payment is a slide, not a tap. Destructive actions always confirm.
6. **Quick, then still.** Sheets rise a short way and fade in as one piece; the tab thumb and segmented controls use a spring curve. Only transform and opacity animate, and only the dashed payment flow loops. Everything stops under `prefers-reduced-motion`.

## Tokens (`public/styles/base.css`)

- **Canvas and surfaces:** `--bg`, `--surface`, `--surface-2`, `--sheet`, `--fill`, `--fill-2`, `--fill-strong`, `--separator`.
- **Text:** `--label`, `--label-2`, `--label-3`.
- **Meaning:** `--accent`/`--positive`, `--caution`, `--danger`, each with a `-soft` tint.
- **People:** `--a` and `--b` with `-soft` and `-ink`. `.couple-a` / `.couple-b` expose them as `--c`, `--c-soft` and `--c-ink` to children.
- **Categories:** `.tone-*` classes set `--t`, the solid colour of category circles and bars; icons on them are white Lucide lines, never emoji.
- **Settings icons:** `.row-icon-*` set `--ri`; solid circles with a white icon.
- **Glass:** `--glass`, `--glass-strong`, `--glass-edge`, `--glass-shadow` (navigation layer only).
- **Shape and motion:** `--r-control`, `--r-inner`, `--r-card`; `--spring` (a `linear()` spring) and `--ease`.

Dark mode redefines the same tokens under `:root[data-theme=dark]`; cards are flat in both modes.

## Type

Inter, a variable font served from `/fonts` (OFL); `--serif` is kept as the name of the title/amount stack but now points to Inter. Headings use `text-wrap: balance` and sentences `text-wrap: pretty`, so no line ends on one lonely word.

| Role | Size | Weight |
| --- | --- | --- |
| Hero amount (wallet, settle) | 56–64px | 700 |
| Large title | 34px | 750 |
| Card amount | 32–44px | 700 |
| Section heading | 20px | 700 |
| Body | 16px | 400–600 |
| Meta | 13px, `--label-2` | 400 |
| Eyebrow | 11–12px, uppercase, +0.07em | 650 |

## Components (`public/app/ui.js`)

- **Page:** large title that collapses into a glass top bar on scroll. The four tabs stay mounted, so each keeps its scroll and state.
- **Sheet:** a native `<dialog>` presented as a bottom sheet (a centred card on wide screens), opened before its first paint so it appears whole. Every sheet has a visible close; Escape, backdrop and drag close it through navigation so unsaved work can intercept.
- **Colour card / balance card / category bars:** Home (`.pass`, `.balance`, `.cats` in screens.css; `spendCurve` in derive.js). The welcome screen's example (`.wallet`) shares the colour card's background.
- **FairShareBar:** what each couple paid, with a tick at couple A's fair share. The gap between bar and tick is the debt.
- **Flow:** payer couple → receiver couple with stacked initials.
- **SlideToConfirm:** drag the knob to record; keyboard and assistive tech activate it directly.
- **Keypad:** digits, decimal, ÷ × − + and delete (long-press clears). Amounts are exact cents via `amount-calculator.js`.
- **CategoryGlyph / MerchantMark:** a white line icon on a solid category circle; one initial on a circle in the shop's own colour (known shops) or a steady colour from its name.
- **Row / Group:** inset-grouped settings lists with solid icon circles; **ExpenseRow** shows who paid and your couple's effect (lent in green, owe in amber, Not shared, Settled) and swipes left for Edit / Delete; **DayGroups** is one card with day headings inside.
- **Segmented:** sliding thumb; **Pill**, **Avatar**, **CouplePair**, **Empty**.

## Screens

- **Home:** as described above. The colour card opens the sheet, See all under Latest opens a plain list of every transaction, most recently added first, See all under Where it went opens the sheet's Insights.
- **Activity:** search, Open (the default) / Settled / All, filters sheet, result total with couple share, results grouped by sheet then day, and a labelled Export button for a CSV of the results.
- **Sheets:** open sheet cards (progress meter, spent / unsettled / balance) and the Closed list. Sheet dates are as short as they can be ("11–24 Dec", the year only when it isn't this one). A sheet page has a compact hero card (total, status, ring, fair-share bar, one-line who pays), then Expenses / Insights / Payments; the Open / Settled filter appears only when a sheet holds both.
- **Household:** both couples' people, Edit names and Invite, then Money, Lists, Preferences (expense defaults, Appearance) and Access & data, and sign out.
- **Add (sheet):** the amount at the top (the docked calculator keypad is up on a new expense), who will owe what, merchant shortcuts, the merchant card (category, date and receipt underneath), four person circles, 50 / 50 / All ours / All theirs, the live split, then description and sheet. One Save.
- **Settle (sheet):** choose a sheet when several have balances, review with flow and a Paid / Fair share table, slide to record, success.

## Style ownership

Three stylesheets, loaded in order with one shared `?v=`:

1. `styles/base.css` — font, tokens, base elements, buttons, forms, small components, toast.
2. `styles/layers.css` — app shell, pages and top bar, tab bar, sheets, keypad, slide-to-confirm, loading.
3. `styles/screens.css` — cards and lists, Home, period, activity, sheets, household, welcome, editor, pickers, settle, bills; responsive rules.

Change the rule that owns a style; don't add override files. Bump the shared `?v=` in `index.html` with every release.

Icons come from Lucide (ISC) in `public/icons.js`; add new ones there by name. The original interface is kept at `/classic/` with its own stylesheets.
