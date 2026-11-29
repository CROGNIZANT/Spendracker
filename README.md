# Spend Tracker

A working, local-first monthly spending app with envelopes and a safe-to-spend figure. Static HTML/CSS/JS — no build step, no server dependency, no accounts.

## Run

Open `index.html` in a browser, or serve the folder:

```sh
python3 -m http.server 8765
# visit http://127.0.0.1:8765
```

## Android

`spendracker.apk` is a signed offline WebView build of the same app. Install it on Android 6.0+ and all data stays on the device. Rebuild with `bash android/build.sh`; see `android/README.md`.

## What works

- Overview with safe-to-spend, daily pace chart, month stats, envelopes and receipt-style recent spending.
- Transactions: search, filter, sort, running balance, pagination, add/edit/delete with undo.
- Envelopes: editable monthly budgets, add/remove custom envelopes, status and drill-down to records.
- Recurring items: add/edit/pause/log/post due; scheduled amounts are held out of safe-to-spend.
- Reports: six-month trend, category and merchant breakdown, plain-language month comparison.
- Settings: Light and AMOLED Black themes, CSV export/import, JSON backup, reset/clear, shortcuts.
- Keyboard: `N` add, `/` search, `1`–`6` views, `[`/`]` month, `T` theme, `?` shortcuts, `⌘K` palette.

All first-open data is synthetic demo data stored in this browser's `localStorage`. See `PRODUCT.md` for product truth and `DESIGN.md` for the design system and verification record.
