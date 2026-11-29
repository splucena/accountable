"""The top bar's search finds each kind by part of a name (R59, R60)."""

import pytest

from backend.db import engine as db_engine
from backend.db import search as search_queries
from backend.tests.conftest import auth_headers


def find(client, q: str) -> dict:
    response = client.get("/api/search", params={"q": q})
    assert response.status_code == 200
    return response.json()


def names(result: dict, kind: str) -> list[str]:
    return [item["name"] for item in result[kind]]


@pytest.fixture
def book(make):
    org = make.org("Northwind Traders")
    make.org("Southwind Holdings")
    make.contact("Anna North", organization_id=org)
    make.contact("Jean Smith")
    make.deal("North Sea survey", org_id=org)
    return org


def test_finds_each_kind_by_part_of_a_name(client, book):
    result = find(client, "north")
    assert names(result, "organizations") == ["Northwind Traders"]
    assert names(result, "contacts") == ["Anna North"]
    assert names(result, "deals") == ["North Sea survey"]


def test_in_any_case(client, book):
    assert find(client, "NORTH") == find(client, "north") == find(client, "NoRtH")
    assert names(find(client, "WIND"), "organizations") == [
        "Northwind Traders",
        "Southwind Holdings",
    ]


def test_accents_count_as_letters(client, make):
    make.contact("JOSÉ Alvarez")
    make.contact("Zoë Ångström")
    assert names(find(client, "josé"), "contacts") == ["JOSÉ Alvarez"]
    assert names(find(client, "JOSÉ"), "contacts") == ["JOSÉ Alvarez"]
    assert names(find(client, "ÅNGSTRÖM"), "contacts") == ["Zoë Ångström"]
    assert names(find(client, "jose"), "contacts") == []


def test_percent_and_underscore_are_plain_characters(client, make):
    make.org("100% Organic")
    make.org("Under_score Ltd")
    make.org("Plain Name")
    assert names(find(client, "%"), "organizations") == ["100% Organic"]
    assert names(find(client, "_"), "organizations") == ["Under_score Ltd"]
    assert names(find(client, "100%"), "organizations") == ["100% Organic"]
    assert find(client, "\\")["organizations"] == []


def test_spaces_at_either_end_are_ignored(client, book):
    assert find(client, "  north  ") == find(client, "north")
    assert names(find(client, " wind T"), "organizations") == ["Northwind Traders"]


def test_only_names_count(client, make):
    make.contact(
        "Sam Jones",
        email="findme@example.com",
        phone="555-0100",
        job_title="Findme lead",
    )
    make.org("Quiet Co", website="findme.com", industry="Findme", notes="findme")
    assert find(client, "findme") == {"organizations": [], "contacts": [], "deals": []}


def test_names_that_start_with_the_text_come_first_then_alphabetical(client, make):
    for name in ("Zeta Acme", "Acme Zulu", "Beta Acme", "Acme Alpha", "acme lower"):
        make.org(name)
    assert names(find(client, "acme"), "organizations") == [
        "Acme Alpha",
        "acme lower",
        "Acme Zulu",
        "Beta Acme",
        "Zeta Acme",
    ]


def test_at_most_five_of_each_kind(client, make):
    org = make.org("Bulk Org 00")
    for index in range(1, 9):
        make.org(f"Bulk Org {index:02d}")
        make.contact(f"Bulk Person {index:02d}")
        make.deal(f"Bulk Deal {index:02d}", org_id=org)
    result = find(client, "bulk")
    assert names(result, "organizations") == [f"Bulk Org {i:02d}" for i in range(5)]
    assert len(result["contacts"]) == len(result["deals"]) == 5


def test_empty_kinds_come_back_empty(client, book):
    result = find(client, "survey")
    assert result["organizations"] == [] and result["contacts"] == []
    assert names(result, "deals") == ["North Sea survey"]


def test_a_blank_text_returns_nothing(client, book):
    empty = {"organizations": [], "contacts": [], "deals": []}
    assert find(client, "") == empty
    assert find(client, "   ") == empty
    assert client.get("/api/search").json() == empty


def test_contacts_and_deals_carry_their_organizations_name(client, book, make):
    result = find(client, "north")
    assert result["contacts"][0]["organization_name"] == "Northwind Traders"
    assert result["deals"][0]["organization_name"] == "Northwind Traders"
    assert set(result["organizations"][0]) == {"id", "name"}
    loose = find(client, "jean")
    assert loose["contacts"][0]["organization_name"] is None


def test_the_same_name_can_be_told_apart_by_organization(client, make):
    first, second = make.org("Alpha Ltd"), make.org("Beta Ltd")
    make.contact("Pat Lee", organization_id=first)
    make.contact("Pat Lee", organization_id=second)
    assert sorted(
        c["organization_name"] for c in find(client, "pat lee")["contacts"]
    ) == [
        "Alpha Ltd",
        "Beta Ltd",
    ]


def test_needs_a_token(client, book):
    anonymous = client.__class__(client.app)
    assert anonymous.get("/api/search?q=north").status_code == 401
    assert (
        client.get(
            "/api/search?q=north", headers=auth_headers("someone@else.com")
        ).status_code
        == 200
    )


def test_the_query_is_the_same_on_postgres(engine):
    """The SQL for Postgres folds with lower(), as SQLite's registered function does (R59)."""
    from sqlalchemy.dialects import postgresql

    from backend.db.functions import unicode_lower
    from backend.db.schema import organizations

    postgres = str(
        unicode_lower(organizations.c.name).compile(dialect=postgresql.dialect())
    )
    sqlite = str(
        unicode_lower(organizations.c.name).compile(
            dialect=db_engine.get_engine().dialect
        )
    )
    assert postgres.startswith("lower(")
    assert sqlite.startswith("accountable_lower(")
    assert search_queries.LIMIT == 5
