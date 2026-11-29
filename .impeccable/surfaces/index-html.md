---
version: 1
slug: "index-html"
primary_target: "index.html"
related_targets: []
---

scope: index.html
mode: Operate
audience: A person tracking personal monthly spending who wants to know what is safe to spend today.
job: Log expenses, keep category envelopes on plan, and review the month.
action: Add an expense.
constraints: Light and AMOLED Black only. Local seeded demo data. No network, accounts, or invented proof.

## Direction contract

THESIS: A monthly envelope plan that answers one question before a purchase: what can I safely spend today? It refuses the sparkline dashboard, the gamified savings jar, and the neon finance cliché.

OWN-WORLD: Receipt-ledger discipline. Warm paper and iron ink in Light; true black and chalk-white in AMOLED. Deep teal marks the plan and its active state; vermilion marks an overrun. Tabular figures, hairline rules, and a dashed tear line carry the system with all ornament removed.

STORY: The visitor sees the safe-to-spend figure first, then the envelope that produced it, then the transactions that justify it. Editing a budget changes the figure immediately. Every number is traceable to a record the visitor can open.

FIRST VIEWPORT: Fixed left navigation with clear work areas; top bar with month switcher, search, theme switch and the single filled Add expense action. The main grid opens with the large safe-to-spend figure and its daily-pace bars, beside a compact month summary; envelopes and the receipt-like recent-transactions strip fill the lower half.

FORM: Receipt ledger, candidate 6 of the grounded list. seed:8fae9e576b9ce41e. Code-led build: working screens, not pictures. Raised by three declined challengers: one-device-pixel ruling and struck-through spent state (reference setting), whole-cell grids that deep-link into filtered records (catalog), and accent flood for selection (metro tiles).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.
