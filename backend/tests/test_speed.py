"""With 1,000 organizations, 5,000 contacts and 2,000 deals, every call is under 300 ms (R5)."""

import random
import time
from datetime import datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import insert

from backend.db import engine as db_engine
from backend.db.schema import activities, contacts, deals, organizations
from backend.domain.stages import PROBABILITY, STAGES
from backend.main import create_app
from backend.tests.conftest import TODAY, auth_headers

LIMIT_MS = 300


@pytest.fixture(scope="module")
def big_client(tmp_path_factory):
    rng = random.Random(7)
    engine, _ = db_engine.open_database(tmp_path_factory.mktemp("speed") / "big.db")
    moment = datetime.combine(TODAY, datetime.min.time())
    with engine.begin() as conn:
        conn.execute(
            insert(organizations),
            [
                {
                    "id": i,
                    "name": f"Company {i:04d}",
                    "website": f"company{i}.com",
                    "industry": f"Industry {i % 12}",
                    "created_at": moment,
                    "updated_at": moment,
                }
                for i in range(1, 1001)
            ],
        )
        conn.execute(
            insert(contacts),
            [
                {
                    "id": i,
                    "name": f"Person {i:05d}",
                    "email": f"person{i}@company.com",
                    "phone": f"555-{i:05d}",
                    "job_title": "Manager",
                    "organization_id": rng.randint(1, 1000) if i % 10 else None,
                    "status": rng.choice(["lead", "qualified", "customer"]),
                    "created_at": moment,
                    "updated_at": moment,
                }
                for i in range(1, 5001)
            ],
        )
        deal_rows = []
        for i in range(1, 2001):
            stage = rng.choice(STAGES)
            close = TODAY + timedelta(days=rng.randint(-300, 120))
            deal_rows.append(
                {
                    "id": i,
                    "name": f"Deal {i:04d}",
                    "organization_id": rng.randint(1, 1000),
                    "contact_id": rng.randint(1, 5000),
                    "stage": stage,
                    "value_cents": rng.randint(1, 900) * 10000,
                    "probability": PROBABILITY[stage],
                    "close_date": close,
                    "position": i * 1000,
                    "furthest_stage": "won"
                    if stage == "won"
                    else "new"
                    if stage == "lost"
                    else stage,
                    "lost_from_stage": "new" if stage == "lost" else None,
                    "closed_at": datetime.combine(close, datetime.min.time())
                    if stage in ("won", "lost")
                    else None,
                    "created_at": moment - timedelta(days=rng.randint(0, 400)),
                    "updated_at": moment,
                }
            )
        conn.execute(insert(deals), deal_rows)
        conn.execute(
            insert(activities),
            [
                {
                    "type": "note",
                    "description": f"Note {i}",
                    "occurred_at": moment - timedelta(hours=i),
                    "contact_id": rng.randint(1, 5000),
                    "deal_id": rng.randint(1, 2000) if i % 2 else None,
                    "follow_up_date": TODAY + timedelta(days=rng.randint(-10, 20))
                    if i % 7 == 0
                    else None,
                    "follow_up_done": False,
                    "created_at": moment,
                    "updated_at": moment,
                }
                for i in range(1, 10001)
            ],
        )
    db_engine.set_engine(engine)
    with TestClient(create_app(test_mode=True), headers=auth_headers()) as client:
        yield client
    db_engine.set_engine(None)
    engine.dispose()


PATHS = [
    "/api/organizations",
    "/api/organizations?sort=contacts_count&order=desc",
    "/api/organizations?q=company 09&page=2",
    "/api/organizations/500",
    "/api/contacts",
    "/api/contacts?status=customer&sort=organization&page=40",
    "/api/contacts?q=person 01",
    "/api/contacts/2500",
    "/api/deals",
    "/api/deals?sort=value&order=desc&late=true",
    "/api/deals?q=company 01&sort=contact",
    "/api/deals/1000",
    "/api/pipeline",
    "/api/dashboard",
    "/api/lookup/contacts?q=person 4&organization_id=10",
    "/api/search?q=person",
    "/api/search?q=COMPANY 04",
    "/api/search?q=deal 1",
]


@pytest.mark.parametrize("path", PATHS)
def test_responds_in_under_300ms(big_client, path):
    assert big_client.get(path).status_code == 200  # warm up
    started = time.perf_counter()
    response = big_client.get(path)
    elapsed_ms = (time.perf_counter() - started) * 1000
    assert response.status_code == 200
    assert elapsed_ms < LIMIT_MS, f"{path} took {elapsed_ms:.0f} ms"


def test_pipeline_limits_closed_columns(big_client):
    data = big_client.get("/api/pipeline").json()
    for column in data["columns"]:
        if column["stage"] in ("won", "lost"):
            assert len(column["cards"]) == 50 and column["count"] > 50
