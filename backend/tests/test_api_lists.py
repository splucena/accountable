"""Search, sort, paging and filters on the three tables (R8 to R10, R15)."""

from datetime import timedelta

import pytest

from backend.tests.conftest import TODAY


def names(response):
    assert response.status_code == 200
    return [item["name"] for item in response.json()["items"]]


@pytest.fixture
def book(make):
    halvorsen = make.org(
        "Halvorsen Logistics", website="halvorsen.com", industry="Logistics"
    )
    lumen = make.org("Lumen Health", website="lumenhealth.com", industry="Healthcare")
    bright = make.org(
        "Brightwater Dental", website="brightwater.com", industry="Healthcare"
    )
    priya = make.contact(
        "Priya Raman",
        "lead",
        email="priya@halvorsen.com",
        phone="555-0101",
        job_title="Fleet Manager",
        organization_id=halvorsen,
    )
    sam = make.contact(
        "Sam Whitfield",
        "customer",
        email="sam@lumenhealth.com",
        phone="555-0102",
        job_title="Practice Manager",
        organization_id=lumen,
    )
    elena = make.contact(
        "Elena Ortiz",
        "qualified",
        email="elena@freelance.com",
        phone="555-0199",
        job_title="Consultant",
    )
    make.deal(
        "Route planning",
        "negotiation",
        39_500,
        org_id=halvorsen,
        contact_id=priya,
        close_date=TODAY - timedelta(days=3),
    )
    make.deal(
        "Telehealth pilot",
        "lost",
        26_000,
        org_id=lumen,
        contact_id=sam,
        close_date=TODAY - timedelta(days=30),
    )
    make.deal(
        "Dental imaging",
        "proposal",
        14_000,
        org_id=bright,
        close_date=TODAY + timedelta(days=10),
    )
    return locals()


def test_organizations_search_by_name_website_and_industry(client, book):
    assert names(client.get("/api/organizations?q=halv")) == ["Halvorsen Logistics"]
    assert names(client.get("/api/organizations?q=LUMENHEALTH.com")) == ["Lumen Health"]
    assert names(client.get("/api/organizations?q=health")) == [
        "Brightwater Dental",
        "Lumen Health",
    ]
    assert names(client.get("/api/organizations?q=nothing like it")) == []


def test_search_treats_wildcards_as_text(client, book):
    assert names(client.get("/api/organizations?q=%25")) == []
    assert names(client.get("/api/organizations?q=_")) == []


def test_contacts_search_by_name_email_phone_title_and_organization(client, book):
    assert names(client.get("/api/contacts?q=priya")) == ["Priya Raman"]
    assert names(client.get("/api/contacts?q=freelance.com")) == ["Elena Ortiz"]
    assert names(client.get("/api/contacts?q=0199")) == ["Elena Ortiz"]
    assert names(client.get("/api/contacts?q=practice")) == ["Sam Whitfield"]
    assert names(client.get("/api/contacts?q=logistics")) == ["Priya Raman"]


def test_deals_search_by_name_organization_and_contact(client, book):
    assert names(client.get("/api/deals?q=imaging")) == ["Dental imaging"]
    assert names(client.get("/api/deals?q=lumen")) == ["Telehealth pilot"]
    assert names(client.get("/api/deals?q=raman")) == ["Route planning"]


@pytest.mark.parametrize(
    "sort, ascending",
    [
        ("name", ["Brightwater Dental", "Halvorsen Logistics", "Lumen Health"]),
        (
            "industry",
            ["Lumen Health", "Brightwater Dental", "Halvorsen Logistics"],
        ),  # tie: order added
        ("website", ["Brightwater Dental", "Halvorsen Logistics", "Lumen Health"]),
        (
            "contacts_count",
            ["Brightwater Dental", "Halvorsen Logistics", "Lumen Health"],
        ),
        # One deal each: ties fall back to the order they were added.
        ("deals_count", ["Halvorsen Logistics", "Lumen Health", "Brightwater Dental"]),
    ],
)
def test_organizations_sort_both_ways(client, book, sort, ascending):
    assert names(client.get(f"/api/organizations?sort={sort}")) == ascending
    assert names(client.get(f"/api/organizations?sort={sort}&order=desc")) == list(
        reversed(ascending)
    )


@pytest.mark.parametrize(
    "sort, ascending",
    [
        ("name", ["Elena Ortiz", "Priya Raman", "Sam Whitfield"]),
        ("organization", ["Elena Ortiz", "Priya Raman", "Sam Whitfield"]),
        ("job_title", ["Elena Ortiz", "Priya Raman", "Sam Whitfield"]),
        ("email", ["Elena Ortiz", "Priya Raman", "Sam Whitfield"]),
        ("phone", ["Priya Raman", "Sam Whitfield", "Elena Ortiz"]),
        ("status", ["Priya Raman", "Elena Ortiz", "Sam Whitfield"]),
    ],
)
def test_contacts_sort_both_ways(client, book, sort, ascending):
    assert names(client.get(f"/api/contacts?sort={sort}")) == ascending
    assert names(client.get(f"/api/contacts?sort={sort}&order=desc")) == list(
        reversed(ascending)
    )


@pytest.mark.parametrize(
    "sort, ascending",
    [
        ("name", ["Dental imaging", "Route planning", "Telehealth pilot"]),
        ("organization", ["Dental imaging", "Route planning", "Telehealth pilot"]),
        ("contact", ["Dental imaging", "Route planning", "Telehealth pilot"]),
        ("stage", ["Dental imaging", "Route planning", "Telehealth pilot"]),
        ("value", ["Dental imaging", "Telehealth pilot", "Route planning"]),
        ("probability", ["Telehealth pilot", "Dental imaging", "Route planning"]),
        ("close_date", ["Telehealth pilot", "Route planning", "Dental imaging"]),
    ],
)
def test_deals_sort_both_ways(client, book, sort, ascending):
    assert names(client.get(f"/api/deals?sort={sort}")) == ascending
    assert names(client.get(f"/api/deals?sort={sort}&order=desc")) == list(
        reversed(ascending)
    )


def test_contacts_status_filter_works_with_search_and_sort(client, book, make):
    make.contact("Priya Shah", "customer")
    assert names(client.get("/api/contacts?status=lead")) == ["Priya Raman"]
    assert names(client.get("/api/contacts?status=customer&sort=name&order=desc")) == [
        "Sam Whitfield",
        "Priya Shah",
    ]
    assert names(client.get("/api/contacts?status=customer&q=priya")) == ["Priya Shah"]
    assert len(names(client.get("/api/contacts?status="))) == 4


def test_deals_stage_and_late_filters(client, book):
    assert names(client.get("/api/deals?stage=lost")) == ["Telehealth pilot"]
    late = client.get("/api/deals?late=true").json()["items"]
    assert [d["name"] for d in late] == ["Route planning"]
    assert late[0]["is_late"] is True
    assert "Route planning" not in names(client.get("/api/deals?late=false"))


def test_paging_and_totals(client, make):
    org = make.org("Paging Co")
    for i in range(60):
        make.contact(f"Contact {i:02d}", organization_id=org)
    first = client.get("/api/contacts?sort=name").json()
    assert first["total"] == 60 and first["page"] == 1 and first["page_size"] == 25
    assert len(first["items"]) == 25 and first["items"][0]["name"] == "Contact 00"
    third = client.get("/api/contacts?sort=name&page=3").json()
    assert [c["name"] for c in third["items"]] == [
        f"Contact {i}" for i in range(50, 60)
    ]
    beyond = client.get("/api/contacts?page=4").json()
    assert beyond["items"] == [] and beyond["total"] == 60
    searched = client.get("/api/contacts?q=Contact 1").json()
    assert searched["total"] == 10
