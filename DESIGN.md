---
name: Together
description: Copilot style. A clean, data-forward money dashboard: soft grey canvas, white cards, Inter throughout, a violet accent, blue and orange couples.
colors:
  canvas: "#f5f5f7"
  surface: "#ffffff"
  label: "#16161a"
  accent: "#6b5cff"
  couple-a: "#3b82f6"
  couple-b: "#f97316"
  dark-canvas: "#0d0d10"
  dark-surface: "#18181d"
  dark-accent: "#8b80ff"
typography:
  family: "Inter (self-hosted variable font) for everything"
  body: "16px / 1.45"
  input: "16px minimum"
rounded:
  control: "16px"
  inner: "18px"
  card: "24px"
  sheet: "34px"
  pill: "999px"
---

# Together

Two couples, one household wallet. Since 2026-12-21 the look is **Copilot style**: Sagar picked it from ten mockups (project files redesign-3/ and redesign-4/, his pick was `f5-copilot`), after Cozy home (2026-11-18) felt unchanged by polish. Light mode is a soft grey canvas (`#f5f5f7`) with white cards; dark mode is near-black (`#0d0d10`) with charcoal cards. Inter is the only typeface: bold and tightly spaced for titles and big amounts, regular for text. The accent and every primary button is violet; couple A is blue and couple B is orange. Amounts are one plain figure ("$408.45"), with no superscript dollar or small cents. The tab bar is a full-width translucent strip with a rounded-square violet + in the middle.

Home is a dashboard: a **spend card** (the current sheet's total, how it compares with the sheet before at the same point, and a running line of both, the earlier one dashed), a **balance card** (who owes whom, the amount, Settle up beside it, and a bar of what each couple paid), **category rings** (the top four categories, each ring filled to its share), then the draft banner, open sheets, Coming up bills and Recently.

## Principles

1. **Colour is identity.** Blue is couple A and orange is couple B. They appear wherever people do: avatars, dots, split bars, the fair-share bar, the payer → receiver flow, the aurora behind the app. Green means settled or money coming to you; amber means something waits; red is only for destructive actions.
2. **One hero per screen.** Home has the wallet card; a sheet has its hero card; Settle has the amount. Everything else stays quiet.
3. **Numbers first.** Amounts use tabular figures and read as one plain figure. Screen readers get the plain amount.
4. **Native feel.** Bottom sheets with a grabber and drag-to-dismiss, a custom keypad for amounts, swipe actions on rows, 44pt targets, 16px inputs so iOS never zooms, and the iPhone edge-back gesture in the installed app.
5. **Deliberate money actions.** Recording a payment is a slide, not a tap. Destructive actions always confirm.
6. **Quick, then still.** Sheets rise a short way and fade in as one piece; the tab thumb and segmented controls use a spring curve. Only transform and opacity animate, and only the wallet sheen and the dashed payment flow loop. Everything stops under `prefers-reduced-motion`.

## Tokens (`public/styles/base.css`)

- **Canvas and surfaces:** `--bg`, `--surface`, `--surface-2`, `--sheet`, `--fill`, `--fill-2`, `--fill-strong`, `--separator`.
- **Text:** `--label`, `--label-2`, `--label-3`.
- **Meaning:** `--accent`/`--positive`, `--caution`, `--danger`, each with a `-soft` tint.
- **People:** `--a` and `--b` with `-soft` and `-ink`. `.couple-a` / `.couple-b` expose them as `--c`, `--c-soft` and `--c-ink` to children.
- **Categories:** `.tone-*` classes set `--t`, used by emoji glyphs, ribbons and bars. The tones are softened, earthy versions of the iOS colours so they sit on cream and cocoa.
- **Settings icons:** `.row-icon-*` set `--ri`; tiles are a soft tint of it with the icon in the tone, never a bright solid square.
- **Glass:** `--glass`, `--glass-strong`, `--glass-edge`, `--glass-shadow` (navigation layer only).
- **Aurora:** `--aurora-a`, `--aurora-b`, `--aurora-c` tint the static background wash.
- **Shape and motion:** `--r-control`, `--r-inner`, `--r-card`; `--spring` (a `linear()` spring) and `--ease`.

Dark mode redefines the same tokens under `:root[data-theme=dark]`; cards swap shadows for hairlines.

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
- **Spend card / balance card / category rings:** Home's dashboard (`.spend`, `.balance`, `.rings` in screens.css; `spendCurve` in derive.js). The welcome screen's example keeps the `.wallet` card, now in violet.
- **FairShareBar:** what each couple paid, with a tick at couple A's fair share. The gap between bar and tick is the debt.
- **Flow:** payer couple → receiver couple with stacked initials.
- **SlideToConfirm:** drag the knob to record; keyboard and assistive tech activate it directly.
- **Keypad:** digits, decimal, ÷ × − + and delete (long-press clears). Amounts are exact cents via `amount-calculator.js`.
- **CategoryGlyph / MerchantMark:** emoji tiles tinted by category; gradient monograms hued from the merchant name.
- **Row / Group:** inset-grouped settings lists with softly tinted icon tiles; **ExpenseRow** shows who paid and your couple's effect (lent in green, owe in amber, Not shared, Settled) and swipes left for Edit / Delete; **DayGroups** is one card with day headings inside.
- **Segmented:** sliding thumb; **Pill**, **Avatar**, **CouplePair**, **Empty**.

## Screens

- **Home:** greeting and household name; spend card for the current sheet (opens it); balance card with Settle up; draft banner; category rings (See all opens the sheet's Insights); open sheets as rows ("Also open" when several); Coming up bills; Recently (open expenses only, or "All settled").
- **Activity:** search, Open (the default) / Settled / All, filters sheet, result total with couple share, results grouped by sheet then day, and a labelled Export button for a CSV of the results.
- **Sheets:** open sheet cards (progress meter, spent / unsettled / balance) and the Closed list. Sheet dates are as short as they can be ("11–24 Dec", the year only when it isn't this one). A sheet page has a compact hero card (total, status, ring, fair-share bar, one-line who pays), then Expenses / Insights / Payments; the Open / Settled filter appears only when a sheet holds both.
- **Household:** both couples' people, Edit names and Invite, then Money, Lists, Preferences (expense defaults, Appearance) and Access & data, and sign out.
- **Add (sheet):** the amount at the top (tap to enter it on the docked calculator keypad), then labelled sections with every option visible: Expense details (merchant and shortcuts, category, date, sheet), Payment & split (person and split buttons, live preview) and Extra details (description, receipt). One Save.
- **Settle (sheet):** choose a sheet when several have balances, review with flow and couple comparison, slide to record, success.

## Style ownership

Three stylesheets, loaded in order with one shared `?v=`:

1. `styles/base.css` — font, tokens, base elements, buttons, forms, small components, toast.
2. `styles/layers.css` — app shell, pages and top bar, tab bar, sheets, keypad, slide-to-confirm, loading.
3. `styles/screens.css` — cards and lists, wallet, period, activity, sheets, household, welcome, editor, pickers, settle, bills; responsive rules.

Change the rule that owns a style; don't add override files. Bump the shared `?v=` in `index.html` with every release.

Icons come from Lucide (ISC) in `public/icons.js`; add new ones there by name. The original interface is kept at `/classic/` with its own stylesheets.
