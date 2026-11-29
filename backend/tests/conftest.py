"""Each test gets a fresh temporary database, a fixed "today" and a signed-in client.

A test that takes a second or more fails, and so does one that opens a network
connection, so the unit tests never wait on Supabase or the internet.
"""

import socket
import time
from datetime import date, datetime, timedelta

import jwt
import jwt.algorithms
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient
from sqlalchemy import select

from backend import clock
from backend.auth import SigningKeys, make_test_token
from backend.db import activities, contacts, organizations
from backend.db import deals as deal_queries
from backend.db import engine as db_engine
from backend.db.schema import activities as activities_table
from backend.main import create_app
from backend.services import deals as deal_service

TODAY = date(2026, 11, 18)
TESTER = "tester@example.com"
TIME_LIMIT = 1.0


@pytest.fixture(autouse=True)
def fixed_today():
    clock.set_today(TODAY)
    yield TODAY
    clock.set_today(None)


@pytest.fixture(autouse=True)
def under_a_second():
    started = time.perf_counter()
    yield
    took = time.perf_counter() - started
    assert took < TIME_LIMIT, (
        f"A unit test must take under a second; this took {took:.2f}s"
    )


@pytest.fixture(autouse=True)
def no_network(monkeypatch):
    real_connect = socket.socket.connect

    def refuse(self, address, *args, **kwargs):
        # The event loop connects to itself on Windows; anything else leaves the machine.
        host = address[0] if isinstance(address, tuple) else address
        if host not in ("127.0.0.1", "::1", "localhost"):
            raise AssertionError(f"A unit test made a network call to {address}")
        return real_connect(self, address, *args, **kwargs)

    monkeypatch.setattr(socket.socket, "connect", refuse)


def auth_headers(email: str = TESTER) -> dict[str, str]:
    """The header a signed-in test client sends (R57)."""
    return {"Authorization": f"Bearer {make_test_token(email)}"}


class TokenMaker:
    """A signing key made once per session, and tokens signed with it (R53)."""

    KEY_ID = "test-key-1"

    def __init__(self) -> None:
        self.private_key = rsa.generate_private_key(
            public_exponent=65537, key_size=2048
        )

    def jwks(self, key_id: str | None = None) -> dict:
        entry = jwt.algorithms.RSAAlgorithm.to_jwk(
            self.private_key.public_key(), as_dict=True
        )
        return {"keys": [{**entry, "kid": key_id or self.KEY_ID, "alg": "RS256"}]}

    def token(
        self,
        key=None,
        key_id: str | None = None,
        expires_in: int = 3600,
        **claims,
    ) -> str:
        now = int(time.time())
        payload = {
            "sub": "7f1c0e5e-0000-4000-8000-000000000001",
            "email": "real@example.com",
            "aud": "authenticated",
            "role": "authenticated",
            "iat": now,
            "exp": now + expires_in,
            **claims,
        }
        payload = {k: v for k, v in payload.items() if v is not None}
        return jwt.encode(
            payload,
            key or self.private_key,
            algorithm="RS256",
            headers={"kid": key_id or self.KEY_ID},
        )


@pytest.fixture(scope="session")
def token_maker() -> TokenMaker:
    return TokenMaker()


@pytest.fixture
def engine(tmp_path):
    engine, _ = db_engine.open_database(tmp_path / "test.db")
    db_engine.set_engine(engine)
    yield engine
    db_engine.set_engine(None)
    engine.dispose()


@pytest.fixture
def client(engine):
    """A client signed in as the tester, with the app in test mode."""
    with TestClient(create_app(test_mode=True), headers=auth_headers()) as test_client:
        yield test_client


@pytest.fixture
def real_client(engine, token_maker):
    """A client with no token, on an app that checks Supabase-style tokens (R53).

    Its signing keys come from `token_maker`, so nothing is fetched.
    """
    keys = SigningKeys(fetch=token_maker.jwks)
    with TestClient(create_app(test_mode=False, signing_keys=keys)) as test_client:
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
