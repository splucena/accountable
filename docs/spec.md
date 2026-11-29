# Spec: Accountable

This spec describes Accountable as it stands today: what it does, the rules it follows, and how it is built. It is the description of the whole product. A change that adds to or alters the product updates this spec on its branch, so the spec always matches `main` once the change is merged.

Requirements are numbered (R1 to R49) so plans, tests and reviews can refer to them. New requirements take the next free number; a requirement that's removed keeps its number, marked as removed, so references never point at the wrong thing.

## The problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## The product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for one person, running on their own computer: a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

It has five sections:

- **Dashboard**, the landing page: how sales are going at a glance (R38 to R45).
- **Organizations**: the companies we do business with, each with its contacts and deals.
- **Contacts**: the people we deal with, leads and customers included, with a filter by status. Each has its organization and a timeline of everything that has happened with them.
- **Deals**: the potential sales, with each one's stage, value and close date, details and timeline. Late deals stand out.
- **Pipeline**: the deals as cards on a board, one column per stage (R32 to R37).

### Users and scale

- One salesperson, using Accountable on their own computer every day.
- No other systems are involved.
- It handles one salesperson's book of business comfortably: up to about 1,000 organizations, 5,000 contacts and 2,000 deals.

### Not in the product

Sign-in, user accounts or several users; making it available beyond the computer it runs on; a dark mode or a layout for phones; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data.

## Index

The detail lives in one file per area in `docs/specs/`. Read this summary first, then only the area files a change touches.

| File | What it covers | Requirements |
|---|---|---|
| `docs/specs/rules.md` | The seven rules the requirements rely on | Rules 1 to 7 |
| `docs/specs/general.md` | Running the app, offline use, saving, speed, layout, console | R1 to R7 |
| `docs/specs/tables.md` | Search, sorting, paging, add, edit and delete on the three tables | R8 to R12 |
| `docs/specs/organizations.md` | Organization records | R13 |
| `docs/specs/contacts.md` | Contact records and the status filter | R14, R15 |
| `docs/specs/deals.md` | Deal records, stage probabilities, late deals | R16 to R18 |
| `docs/specs/deleting.md` | What happens to linked records on delete | R19 to R22 |
| `docs/specs/forms.md` | Form checks, keyboard use, searchable selects, dialogs | R23 to R25 |
| `docs/specs/activities.md` | Notes, calls, emails, system entries, follow-ups | R26 to R31 |
| `docs/specs/pipeline.md` | The board | R32 to R37 |
| `docs/specs/dashboard.md` | The dashboard | R38 to R45 |
| `docs/specs/sample-data.md` | The sample data | R46 to R49 |
| `docs/specs/architecture.md` | Architecture, libraries, settings, commands, API conventions, data model shared by every table | |
| `docs/specs/look-and-feel.md` | The look, the shell, record pages, the brand | |
| `docs/specs/testing.md` | Tests, coverage, checks | |

Each area file also holds that area's data model, API and screen design. Requirement numbers are unchanged, and a requirement is found in the one file the table shows. Anything an area shares with the others is in `architecture.md`, `rules.md` or `look-and-feel.md`.
