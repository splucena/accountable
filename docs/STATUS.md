# Status

There is no application code yet, so there is nothing to run.

## Done

- **MVP intent clarified** (`docs/intent.md`, branch `mvp`). The intent now settles the questions it had left open:
  - **Deleting:** linked records are kept and unlinked. Activities that belong only to the deleted record are deleted with it.
  - **Activities:** each one links to a contact, a deal or both.
  - **Required links:** a deal must have an organization. A deal's main contact and a contact's organization are optional.
  - **Stage probabilities:** New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%.
  - **Pipeline:** Won and Lost are columns on the board too.
  - **Dashboard:** the charts cover the last 12 months.
  - **Follow-ups:** they have a date but no time, and "coming up" means the next 7 days.
  - **Won deals:** winning a deal makes its main contact a customer.
  - **Data and tables:** it should handle about 1,000 organizations, 5,000 contacts and 2,000 deals, with tables split into pages.
  - **New success criteria:** form checks, speed, and keyboard use.

## Next

- Write `docs/spec.md` and `docs/plan.md` from the intent, then build the MVP (Week 1 Day 3).
