---
name: Together
description: Cozy home. A warm, friendly household notebook: cream paper and a soft serif in light, warm cocoa in dark. Each couple has its own colour.
colors:
  canvas: "#fbf6ee"
  surface: "#ffffff"
  surface-2: "#f3e8d8"
  label: "#2b211b"
  accent: "#c35f36"
  couple-a: "#4f7a63"
  couple-b: "#c35f36"
  dark-canvas: "#16110e"
  dark-surface: "#221b16"
  dark-accent: "#e8875a"
typography:
  family: "Nunito for text, Fraunces for titles and big amounts (both self-hosted variable fonts)"
  body: "16px / 1.45"
  input: "16px minimum"
rounded:
  control: "14px"
  inner: "16px"
  card: "24px"
  wallet: "30px"
  sheet: "34px"
  pill: "999px"
---

# Together

Two couples, one household wallet. Since 2026-11-18 the look is **Cozy home** (Sagar picked it from four options on 2026-11-18, after rejecting the 2026-11-12 Calm ledger/Night look). Light mode is cream paper (`#fbf6ee`) with white cards and warm brown ink; dark mode is warm cocoa (`#16110e`). Titles, section headings and big amounts use the Fraunces serif; everything else uses Nunito, mostly at bold weights. Couple A is sage, couple B is terracotta, and terracotta is also the primary action colour. Buttons are pills, cards are rounded (24px, the Home balance card 30px), and the tab bar floats as a rounded pill with a round + in the middle. New expense asks plain questions ("What was it?", "Who paid?", "How do we split it?", "Anything else?").

## Principles

1. **Colour is identity.** Sage is couple A and terracotta is couple B. They appear wherever people do: avatars, dots, split bars, the fair-share bar, the payer → receiver flow, the aurora behind the app. Green means settled or money coming to you; amber means something waits; red is only for destructive actions.
2. **One hero per screen.** Home has the wallet card; a sheet has its hero card; Settle has the amount. Everything else stays quiet.
3. **Numbers first.** Amounts use tabular figures and are set in parts (small currency symbol, bold dollars, lighter cents). Screen readers get the plain amount.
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

Nunito (text) and Fraunces (titles, section headings, big amounts), variable fonts served from `/fonts` (OFL). Headings use `text-wrap: balance` and sentences `text-wrap: pretty`, so no line ends on one lonely word.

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
- **Balance card:** Home's hero (`.ledger`), a warm `--surface-2` card with no gradient. It has a tag naming the open sheet and days left (it opens the sheet), "You owe Nabin & Sujata", the amount in Fraunces, a two-part bar of what each couple paid in couple colours, a "spent together" line, and a full-width Settle up. Coming-up bills are plain rows. The welcome screen's example keeps the `.wallet` card, now in sage.
- **FairShareBar:** what each couple paid, with a tick at couple A's fair share. The gap between bar and tick is the debt.
- **Flow:** payer couple → receiver couple with stacked initials.
- **SlideToConfirm:** drag the knob to record; keyboard and assistive tech activate it directly.
- **Keypad:** digits, decimal, ÷ × − + and delete (long-press clears). Amounts are exact cents via `amount-calculator.js`.
- **CategoryGlyph / MerchantMark:** emoji tiles tinted by category; gradient monograms hued from the merchant name.
- **Row / Group:** inset-grouped settings lists with softly tinted icon tiles; **ExpenseRow** shows who paid and your couple's effect (lent in green, owe in amber, Not shared, Settled) and swipes left for Edit / Delete; **DayGroups** is one card with day headings inside.
- **Segmented:** sliding thumb; **Pill**, **Avatar**, **CouplePair**, **Empty**.

## Screens

- **Home:** greeting and household name; wallet card with Settle up (with one open sheet, its foot links to that sheet with spend and days left; the sheet card with a days-left ring and category ribbon appears only when several sheets are open); draft banner; "Coming up" bills rail; recent activity (open expenses only, or "All settled").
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
