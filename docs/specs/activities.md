# Spec: Activities and follow-ups

Part of the Accountable spec. The summary and index are in `docs/spec.md`.

Notes, calls, emails, system entries and follow-ups.

## Requirements

- **R26.** From a contact or deal page, "Log activity" opens a form: type (note, call or email), description, date and time (default now), and an optional follow-up date (a date, with no time). Type, description and date and time are required, and an activity is linked to at least one of a contact and a deal. On a deal, the form also offers an optional contact: the deal's main contact is chosen first, the other contacts at the deal's organization are listed next, and anyone else can be found by search.
- **R27.** Timelines show every activity linked to the record, newest first, by date and time. An activity linked to both a contact and a deal appears in both timelines.
- **R28.** Note, call and email activities can be edited and deleted from the timeline. System entries can't (Rule 6).
- **R29.** A follow-up is open until marked done. Compared with today: due today on its date, overdue from the day after, coming up if due in the next 7 days. Open follow-ups show on the dashboard and can be marked done there and in the timeline.
- **R30.** When a deal's stage changes, by dragging or in the form, including to Won or Lost, a system entry "Moved from {old} to {new}" is added to its timeline and appears in the dashboard's recent activity.
- **R31.** When a deal moves to Won and its main contact isn't a customer, the contact becomes a customer and a system entry "Status changed from {old} to Customer, after {deal} was won" is added to the contact's timeline. Nothing changes back if the deal later leaves Won.

## Data model

**activities**: `type` (`note`, `call`, `email`, `system`), `description` (required), `occurred_at` (date and time), `contact_id` and `deal_id` (nullable, at least one set), `follow_up_date` (date, nullable), `follow_up_done` (boolean, default false).

## API

| Method and path | Purpose |
|---|---|
| `POST /api/activities`, `PUT/DELETE /api/activities/{id}` | Log, edit, delete (system entries refused with 403) |
| `POST /api/activities/{id}/done` | Mark a follow-up done or not done |
