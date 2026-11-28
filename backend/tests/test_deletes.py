"""Deleting records (R19 to R21) and the delete-impact counts (R12)."""

from backend.db import contacts as contact_queries
from backend.db import deals as deal_queries
from backend.db import organizations as org_queries
from backend.services import deals as deal_service
from backend.services import deletes


def test_deleting_an_organization_keeps_and_unlinks_its_contacts_and_deals(make):
    org = make.org()
    other = make.org("Bluefin Freight")
    contact = make.contact(organization_id=org)
    deal = make.deal(org_id=org, contact_id=contact)
    other_deal = make.deal(org_id=other)
    assert make.run(org_queries.delete_impact, org) == {"contacts": 1, "deals": 1}

    make.run(deletes.delete_organization, org)

    assert make.get_org(org) is None
    assert make.get_contact(contact)["organization_id"] is None
    assert make.get_deal(deal)["organization_id"] is None
    assert make.get_deal(deal)["contact_id"] == contact
    assert make.get_deal(other_deal)["organization_id"] == other


def test_deleting_a_contact_keeps_and_unlinks_its_deals(make):
    contact = make.contact()
    deal = make.deal(contact_id=contact)
    make.run(deletes.delete_contact, contact)
    assert make.get_contact(contact) is None
    assert make.get_deal(deal)["contact_id"] is None


def test_deleting_a_contact_deletes_only_its_own_activities(make):
    contact = make.contact()
    other_contact = make.contact("Marcus Bell")
    deal = make.deal()
    only_contact = make.activity("Only the contact", contact_id=contact)
    shared = make.activity("Both", contact_id=contact, deal_id=deal)
    other = make.activity("Someone else", contact_id=other_contact)
    assert make.run(contact_queries.delete_impact, contact) == {
        "deals": 0,
        "activities_deleted": 1,
        "activities_kept": 1,
    }

    make.run(deletes.delete_contact, contact)

    remaining = {a["id"]: a for a in make.activities()}
    assert only_contact not in remaining
    assert remaining[shared]["contact_id"] is None
    assert remaining[shared]["deal_id"] == deal
    assert remaining[other]["contact_id"] == other_contact


def test_deleting_a_deal_deletes_only_its_own_activities(make):
    contact = make.contact()
    deal = make.deal(stage="proposal")
    make.run(deal_service.move_deal, deal, "negotiation", None, None)
    only_deal = make.activity("Only the deal", deal_id=deal)
    shared = make.activity("Both", contact_id=contact, deal_id=deal)
    # The note, plus the "Moved from" system entry, go with the deal.
    assert make.run(deal_queries.delete_impact, deal) == {
        "activities_deleted": 2,
        "activities_kept": 1,
    }

    make.run(deletes.delete_deal, deal)

    remaining = {a["id"]: a for a in make.activities()}
    assert make.get_deal(deal) is None
    assert only_deal not in remaining
    assert all(a["deal_id"] is None for a in remaining.values())
    assert remaining[shared]["contact_id"] == contact
    assert list(remaining) == [shared]


def test_deleting_a_contact_removes_its_status_entries(make):
    contact = make.contact()
    deal = make.deal(stage="negotiation", contact_id=contact)
    make.run(deal_service.move_deal, deal, "won", None, None)
    assert any(a["contact_id"] == contact for a in make.activities())
    make.run(deletes.delete_contact, contact)
    assert all(a["contact_id"] is None for a in make.activities())
