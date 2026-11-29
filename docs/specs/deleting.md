# Spec: Deleting

Part of the Accountable spec. The summary and index are in `docs/spec.md`.

What happens to linked records when one is deleted.

## Requirements

- **R19.** Deleting an organization keeps its contacts and deals and clears their organization.
- **R20.** Deleting a contact keeps the deals it was the main contact on and clears their main contact.
- **R21.** Deleting a contact or deal deletes the activities linked only to it. An activity linked to both keeps its link to the one that remains.
- **R22.** A deal with no organization (after its organization was deleted) shows "No organization" and asks for one the next time it's edited in the form.

## Design

**Deleting.** Done by the service layer in one transaction, not by database cascades, so the rules in R19 to R21 are explicit and tested: clear links, delete activities linked only to the deleted record, clear the deleted side on activities linked to both, then delete the record.
