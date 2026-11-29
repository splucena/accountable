# Spec: Sample data

Part of the Accountable spec. The summary and index are in `docs/spec.md`.

What the app starts with.

## Requirements

- **R46.** About 25 organizations across at least 6 industries, 80 contacts at every status (some with no organization), 60 deals at every stage, and 200 activities.
- **R47.** Won and lost deals spread over the past 12 months so both charts have a shape; open deals expected to close over the next few months; at least 4 open deals running late.
- **R48.** Follow-ups spread so that some are overdue, some are due today, some are coming up and some are done. Dates are relative to the day the seed runs, so the data always looks current.
- **R49.** Names, companies and notes read like a real small business's book: plausible company names, industries and job titles, and no lorem ipsum.
- **R72.** Sample records and activities have no user: their `created_by` and `updated_by` are empty, and the app shows "Sample data" where it would show who added them (R56). Supabase starts with the sample data (R68); moving the data in a local SQLite file into it isn't part of the product.
