# Spec: Dashboard

Part of the Accountable spec. The summary and index are in `docs/spec.md`.

How sales are going at a glance.

## Requirements

- **R38.** Summary figures: open pipeline value, expected revenue (sum of value times probability over open deals), revenue won this month, and deals won this month. Each shows the change against last month where it makes sense.
- **R39.** A line chart of revenue won per month over the last 12 months, up to and including the current month, with months that had no wins shown as zero.
- **R40.** A bar chart of deals won per month over the same 12 months.
- **R41.** A pipeline visual: one bar per open stage showing its total value and expected revenue, in the stage colors.
- **R42.** A sales funnel of value reaching each stage, with a Lost category beside it split by the stage each deal was lost from (Rule 5).
- **R43.** Recent activity: the 10 latest activities of any kind, including system entries, each linking to its contact or deal.
- **R44.** Follow-ups: open follow-ups that are overdue, due today or coming up in the next 7 days, overdue first, each with a "Done" button and a link to its record.
- **R45.** Every figure matches the data. Winning a deal or adding a follow-up shows on the dashboard the next time it's opened.

## Screen

**Dashboard.** Four rows:

1. **Top panel**, Midnight, full width, 22px corners. On the left, a greeting in Instrument Serif italic in white ("Good afternoon. Here's how sales are going in November.", the page's only use of the accent font), then the four figures (R38) in a two-by-two grid, in JetBrains Mono at 28px: open pipeline (with the count of open and late deals, late in Coral), expected revenue in Sea Green, revenue won this month and deals won this month, each with last month for comparison. On the right, the revenue line chart (R39) in Sea Green with a soft fill under the line, on faint Sea Mist grid lines, with a Revenue and Deals switch.
2. **Open pipeline by stage** (R41), full width. One bar split into the four open stages, each segment's width its share of the open value and labelled with that value. Under it, a card per stage with its count, total value, expected revenue and probability. The total and expected revenue sit at the top right.
3. **Sales funnel** (R42) next to **Deals won** (R40). The funnel is drawn as a funnel of five bands, New to Won in the stage colors, with each band's value and its share of New beside it. The Lost panel sits to its right: the total lost, then a row for each stage it was lost from, with a Slate bar for its share. Deals won is a bar chart in Sea Mist with the current month in Sea Green and each bar's count above it, and the 12-month total at the top right.
4. **Follow-ups** (R44) next to **Recent activity** (R43). Follow-ups are in three lanes, Overdue, Due today and Coming up, each headed with its count. Each follow-up is a small card, tinted pale Raspberry when overdue and pale Marigold when due today, with the task, the contact and record, the due date and a "Done" button. Recent activity is a timeline with a vertical line; notes, calls and emails have a white circle with their icon, and system entries a Midnight circle with a Sea Green arrow. Each entry links to its record.

## API

| Method and path | Purpose |
|---|---|
| `GET /api/dashboard` | All dashboard figures in one response |
