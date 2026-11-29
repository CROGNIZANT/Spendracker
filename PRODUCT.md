# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Plain static HTML/CSS/JS, no build step (confirmed by the user).

## Users

People tracking their own day-to-day personal spending. Primary situation: checking where this month's money went, keeping category envelopes under control, and knowing how much is safe to spend today (confirmed by the user).

Not confirmed: shared accounts, multi-currency needs, or business bookkeeping.

## Product Purpose

A spend tracker that turns logged expenses into a working monthly plan. Success means a person can log an expense in seconds, see the current month clearly, and know whether a purchase fits the plan before making it (confirmed mechanism from the user).

## Positioning

Monthly category envelopes plus a **safe-to-spend** figure: the amount left for today after the plan's remaining days are accounted for. This is the product's own mechanism and the thing a generic expense list cannot claim (confirmed by the user).

## Operating Context

Used in a browser, often daily in short sessions and monthly in longer reviews. Data must be visible without a server. The user chose local browser storage with realistic sample data preloaded so every screen is immediately full and testable (confirmed).

## Capabilities and Constraints

Confirmed from the user's answers:

- Working app first, not a marketing site.
- Local browser persistence with a seeded demo dataset.
- Exactly two themes must ship: Light and AMOLED Black. No third theme.
- Every button, control, and state must be built and working.

Inferred from the brief; mark as decisions, not user-confirmed facts:

- Product name: Spend Tracker, a descriptive label rather than a coined brand. Ten coined-name candidates were searched and rejected for existing trade-name conflicts; see `names.json`. No unique brand name is claimed.
- Feature set: dashboard with month navigation, safe-to-spend, category envelopes, add/edit/delete transactions, search and filters, recurring items, budgets editor, CSV export/import, settings, keyboard shortcuts, and empty/error states.
- Currency: USD. Sample data is synthetic demonstration data, labelled in the app's data controls but never presented as real user data or a commercial claim.
- No accounts, sync, network calls, or external services in this version.

## Brand Commitments

Theme names and their intent: Light and AMOLED Black (confirmed). No other visual commitment from the user.

## Evidence on Hand

No customer data, brand assets, photographs, testimonials, or pricing supplied. All demonstration numbers are synthetic and must be labelled as such wherever a visitor could mistake them for real records.

## Product Principles

- Show the plan's state before asking for input.
- Every number must be traceable to a transaction or an explicit budget.
- Logging is the primary action and must stay fast and reachable.
- Themes are functional states, not decoration; both must be equally complete.
- No invented proof, prices, or user claims.

## Accessibility & Inclusion

Not specified by the user. The build follows WCAG AA contrast, keyboard operation, visible focus, reduced-motion behavior, and 44px touch targets as engineering requirements.
