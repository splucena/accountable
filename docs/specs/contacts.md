# Spec: Contacts

Part of the Accountable spec. The summary and index are in `docs/spec.md`.

The people we deal with, leads and customers included.

## Requirements

- **R14. Contact:** name (required), email, phone, job title, organization (optional, for someone like a freelancer), status (lead, qualified or customer; required, default lead). A lead is a contact with the lead status; there's no separate list of leads. Its page shows its details, a link to its organization, its deals as main contact, and its timeline.
- **R15. Contacts filter:** the Contacts table has a status filter (All, Lead, Qualified, Customer) that works with search, sorting and paging.

## Data model

**contacts**: `name` (required), `email`, `phone`, `job_title`, `organization_id` (nullable, set to null when the organization is deleted), `status` (`lead`, `qualified`, `customer`).

## API

| Method and path | Purpose |
|---|---|
| `GET/POST /api/contacts` | List with `status` filter, or create |
| `GET/PUT/DELETE /api/contacts/{id}` | Read with organization, deals and timeline; update; delete |
| `GET /api/contacts/{id}/delete-impact` | Counts for the delete dialog |
