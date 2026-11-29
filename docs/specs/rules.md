# Spec: Rules

Part of the Accountable spec. The summary and index are in `docs/spec.md`.

The rules the requirements rely on.

## Rules

These rules apply across the product, and the requirements below rely on them.

1. **Stages and probabilities.** A deal is in one of six stages: New, Qualified, Proposal and Negotiation (the open stages), then Won and Lost (the closed stages). Each stage has a usual probability of close: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%.
2. **Close date when a deal is won or lost.** Moving a deal to Won or Lost sets its close date to today, and the user can edit it afterwards. Moving it back to an open stage leaves the date alone. Revenue won is counted in the month of the close date.
3. **Late deals.** A deal is late when it is in an open stage and its close date is before today. Won and Lost deals are never late.
4. **What "today" means.** The backend uses the local date of the computer it runs on (on Render, that is UTC) for due, overdue, late and the current month, from one place (`backend/clock.py`). The frontend never works these out itself, so the two never disagree.
5. **Sales funnel.** Each deal records the furthest open stage it reached and, if lost, the stage it was lost from. The funnel shows, for New, Qualified, Proposal, Negotiation and Won, the total value of the deals created in the last 12 months that reached at least that stage. A separate Lost category beside it shows the value lost, split by the stage it was lost from ("Lost at Proposal", "Lost at Negotiation" and so on).
6. **Entries the app writes by itself.** Stage changes ("Moved from Proposal to Negotiation") and status changes ("Status changed from Lead to Customer") are stored as activities of a fifth kind, `system`, that the user can't edit or delete and that never carry a follow-up. They are deleted with the deal or contact they belong to.
7. **Money.** Values are in US dollars, stored as whole cents, so totals never pick up rounding errors.

## Names

Names may repeat, since two people can share a name.
