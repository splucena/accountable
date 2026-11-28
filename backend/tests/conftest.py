"""Each test gets a fresh temporary database and a fixed "today"."""

from datetime import date, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from backend import clock
from backend.db import activities, contacts, organizations
from backend.db import deals as deal_queries
from backend.db import engine as db_engine
from backend.db.schema import activities as activities_table
from backend.main import create_app
from backend.services import deals as deal_service

TODAY = date(2026, 11, 18)


@pytest.fixture(autouse=True)
def fixed_today():
    clock.set_today(TODAY)
    yield TODAY
    clock.set_today(None)


@pytest.fixture
def engine(tmp_path):
    engine, _ = db_engine.open_database(tmp_path / "test.db")
    db_engine.set_engine(engine)
    yield engine
    db_engine.set_engine(None)
    engine.dispose()


@pytest.fixture
def client(engine):
    with TestClient(create_app(test_mode=True)) as test_client:
        yield test_client


class Factory:
    """Small helpers that each write one record in their own transaction."""

    def __init__(self, engine):
        self.engine = engine

    def org(self, name="Halvorsen Logistics", **values) -> int:
        with self.engine.begin() as conn:
            return organizations.insert_organization(conn, {"name": name, **values})

    def contact(self, name="Priya Raman", status="lead", **values) -> int:
        with self.engine.begin() as conn:
            return contacts.insert_contact(
                conn, {"name": name, "status": status, **values}
            )

    def deal(
        self,
        name="Fleet tracking pilot",
        stage="new",
        value=10_000,
        org_id=None,
        **values,
    ) -> int:
        if org_id is None:
            org_id = self.org()
        with self.engine.begin() as conn:
            return deal_service.create_deal(
                conn,
                {
                    "name": name,
                    "stage": stage,
                    "value_cents": value * 100,
                    "organization_id": org_id,
                    "close_date": values.pop("close_date", TODAY + timedelta(days=30)),
                    **values,
                },
            )

    def activity(
        self, description="Called about pricing", kind="call", **values
    ) -> int:
        with self.engine.begin() as conn:
            return activities.insert_activity(
                conn,
                {
                    "type": kind,
                    "description": description,
                    "occurred_at": values.pop(
                        "occurred_at", datetime(2026, 11, 17, 10, 0)
                    ),
                    **values,
                },
            )

    def get_deal(self, deal_id: int) -> dict | None:
        with self.engine.connect() as conn:
            return deal_queries.get_deal(conn, deal_id)

    def get_contact(self, contact_id: int) -> dict | None:
        with self.engine.connect() as conn:
            return contacts.get_contact(conn, contact_id)

    def get_org(self, org_id: int) -> dict | None:
        with self.engine.connect() as conn:
            return organizations.get_organization(conn, org_id)

    def activities(self) -> list[dict]:
        with self.engine.connect() as conn:
            rows = conn.execute(
                select(activities_table).order_by(activities_table.c.id)
            ).mappings()
            return [dict(r) for r in rows]

    def timeline(self, *, contact_id=None, deal_id=None) -> list[dict]:
        with self.engine.connect() as conn:
            return activities.timeline(conn, contact_id=contact_id, deal_id=deal_id)

    def run(self, fn, *args, **kwargs):
        with self.engine.begin() as conn:
            return fn(conn, *args, **kwargs)


@pytest.fixture
def make(engine) -> Factory:
    return Factory(engine)
