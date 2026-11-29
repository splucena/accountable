# Spec: Organizations

Part of the Accountable spec. The summary and index are in `docs/spec.md`.

The companies we do business with.

## Requirements

- **R13. Organization:** name (required), website, industry, notes. Its page shows its details, its contacts and its deals.

## Data model

**organizations**: `name` (text, required), `website`, `industry`, `notes` (text, optional).

## API

| Method and path | Purpose |
|---|---|
| `GET/POST /api/organizations` | List (search, sort, page) or create |
| `GET/PUT/DELETE /api/organizations/{id}` | Read with its contacts and deals, update, delete |
| `GET /api/organizations/{id}/delete-impact` | Counts for the delete dialog |
