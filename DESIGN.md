# Spend Tracker — design system

## Direction

Receipt-ledger discipline. A monthly envelope plan answers one question before a purchase: what can I safely spend today? The visual world is paper and iron ink in Light, true black and chalk in AMOLED, with deep teal for the plan and vermilion for overruns. Hairline rules, tabular figures and a dashed tear line carry the system; no gradients on controls, no gamified jars, no neon finance cliché.

The direction came from the Impeccable concept-seed roll (`5c94252d44eec461e78734c7b1e999ed`, assigned index 6, candidate 6 of the grounded list) and is recorded in `.impeccable/surfaces/index-html.md`.

## Product surface

- Five working views plus settings: Overview, Transactions, Envelopes, Recurring, Reports, Settings.
- Primary action: Add expense. Every record is editable, deletable with undo, searchable and filterable.
- Safe-to-spend = `(month plan total − month spent − recurring scheduled for days remaining) ÷ days remaining`, floored at zero.
- Envelopes hold monthly budgets; editing them recalculates the figure immediately.
- Local data only: seeded synthetic demo records, CSV export/import, JSON backup, reset and clear.
- No accounts, bank connections, network calls or invented customer proof.

## Tokens

| Token | Light | AMOLED Black |
| --- | --- | --- |
| Background | `#f7f9f8` | `#000000` (true black) |
| Surface | `#ffffff` | `#090c0c` |
| Raised surface | `#eff3f1` / `#e7eeeb` | `#111818` / `#1a2322` |
| Ink | `#10201f` | `#eaf2f1` |
| Muted | `#5b6b68` | `#a4b8b5` |
| Line | `rgba(6,82,92,.16)` | `rgba(234,242,241,.16)` |
| Accent | `#06525c` | `#4fd1c5` |
| Accent on accent | `#ffffff` | `#00191a` |
| Danger | `#b23a2b` | `#ff816e` |
| Success | `#176b4b` | `#5be0a5` |
| Warning | `#8a6215` | `#f2c14e` |

Only two themes ship. The toggle updates `data-theme` and `meta[name="theme-color"]`, and the choice persists in `localStorage`.

## Type

- Display and UI: **Urbanist** 400/500/600, self-hosted WOFF2 in `assets/fonts` (fetched from Google Fonts). Headlines use `letter-spacing:-.035em`; body is 15px/1.55.
- Figures: **DM Mono** 400/500, self-hosted WOFF2 from Google Fonts. All money, dates, balances and stats use tabular figures.
- The safe-to-spend figure is 48–76px and never wraps.

## Components and behavior

- **Buttons.** One filled primary (`Add expense`), outlined secondary, quiet icon buttons, danger only for destructive confirmation. Hover styles are gated behind `(hover: hover) and (pointer: fine)`; `:active` gives press feedback on every input type.
- **Navigation.** Fixed icon-rail sidebar above 820px, drawer below it. The closed drawer is `inert` and `aria-hidden`, so tab order stays in the page.
- **Receipt strip.** Date groups, a dashed tear line at "Today", running balance in the right column. On phones, balance moves under the merchant and names wrap to two lines rather than truncating.
- **Envelopes.** Cards show spent/plan, a colored meter, status (`On plan`, `Watch pace`, `Over budget`) and direct actions to view records or add an expense in that envelope.
- **Transactions.** Search, envelope/type filters, five sort orders, running balance, 25-row pagination, edit/delete row actions, empty state.
- **Dialogs.** Native `<dialog>` with focus management, inline validation and plain-language confirmations. Destructive actions are confirmed and undoable where possible.
- **Toasts.** Polite live region, four-second auto-dismiss, undo action where relevant, drag-to-dismiss with `pan-y`.
- **Command palette.** `Ctrl/⌘ K` or the search button; commands plus recent records, arrow-key navigation and Enter to run.

## Motion

- Fast `140ms`, mid `220ms`, toast `400ms`; `cubic-bezier(.23,1,.32,1)` for entrances, `cubic-bezier(.77,0,.175,1)` only where a two-way transition needs it.
- Transform and opacity only for entrances. Bars animate width; buttons scale to `.97` on press.
- `prefers-reduced-motion` and an `data-instant` escape hatch remove movement for theme keyboard shortcuts.

## Responsive contract

| Width | Layout |
| --- | --- |
| 1440 | Full 248px sidebar, two-column overview, dense desktop table |
| 1024 | 72px icon rail; labels become accessible names on buttons |
| 820 | Drawer navigation, single-column overview, bottom action bar |
| 600 | 16px gutters; cards become mobile table rows; 16px inputs on coarse pointers |
| 390 (Android phone) | Toolbar compresses to icons without overflow; safe-area padding, `100dvh` drawer, `touch-action:manipulation`, no tap highlight |

## Verification

Checked in headless Chromium at 1440, 1024, 820, 600 and 390px across both themes and all six views:

- No horizontal overflow, no console/page errors, fonts loaded.
- Every visible button has an accessible name; no unintentionally clipped text.
- Full interaction pass: add, edit, delete + undo, filters, sort, pagination, budget edit, envelope creation, recurring add/pause/log, command palette, CSV export, clear, reset, theme persistence and mobile drawer navigation.
- Mobile-native checks applied: `viewport-fit=cover`, `interactive-widget=resizes-content`, safe-area insets on header/drawer/action bar, 16px inputs on coarse pointers, gated hover, `overscroll-behavior:none`, `touch-action`, and inert closed drawer.

Real-device proof is still required for sticky hover, keyboard behavior and touch feel; emulation cannot establish those.

## Provenance

- Typefaces: Urbanist and DM Mono, Google Fonts, downloaded into `assets/fonts` with `impeccable font-fetch`. No other raster or photographic asset ships.
- Favicon: inline SVG authored for this build.
- Demo records: deterministic synthetic generator in `app.js`; no real person or account is represented.
