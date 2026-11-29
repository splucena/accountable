# Spec: Deals

Part of the Accountable spec. The summary and index are in `docs/spec.md`.

The potential sales.

## Requirements

- **R16. Deal:** name (required), organization (required), main contact (optional), stage (required), value in US dollars (required, 0 or more, default 0), probability of close (0 to 100%), expected or actual close date (required). Its page shows its details, links to its organization and main contact, and its timeline.
- **R17. Stage probabilities:** a deal takes its new stage's probability (Rule 1) when its stage changes. In the deal form, changing the stage fills in the new stage's probability straight away, and the user can then type a different one; whatever the form holds when it's saved is kept. A probability set by hand stays until the stage changes again. Dragging a card within its own column never changes its probability.
- **R18. Late deals:** a late deal (Rule 3) shows a Raspberry Deep "Late" badge in the Deals table, on its page and on its pipeline card.

## Data model

**deals**: `name` (required), `organization_id` (required by the forms; nullable in the table so deleting an organization can clear it), `contact_id` (nullable main contact), `stage` (`new`, `qualified`, `proposal`, `negotiation`, `won`, `lost`), `value_cents` (integer, 0 or more), `probability` (integer 0 to 100), `close_date` (date), `position` (integer, the card's place in its column), `furthest_stage` (the furthest stage reached, for the funnel; Lost never counts as a stage reached), `lost_from_stage` (nullable; the stage the deal was in when it last moved to Lost, cleared when it leaves Lost), `closed_at` (timestamp of the last move to Won or Lost, for R37).

## API

| Method and path | Purpose |
|---|---|
| `GET/POST /api/deals` | List with `stage` and `late` filters, or create |
| `GET/PUT/DELETE /api/deals/{id}` | Read with organization, contact and timeline; update; delete |
| `GET /api/deals/{id}/delete-impact` | Counts for the delete dialog |
