"""The backend checks every token itself, and takes the person from it alone (R53, R57)."""

import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient

from backend.auth import KeysUnavailable, SigningKeys
from backend.main import create_app
from backend.tests.conftest import auth_headers

SIGN_IN = {"error": "Sign in to continue."}


def bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def test_a_good_token_gives_the_person(real_client, token_maker):
    headers = bearer(token_maker.token())
    created = real_client.post(
        "/api/organizations", json={"name": "Acme"}, headers=headers
    )
    assert created.status_code == 201
    assert created.json()["created_by"] == "real@example.com"


@pytest.mark.parametrize(
    "make",
    [
        lambda m: m.token(expires_in=-10),
        lambda m: m.token(key=rsa.generate_private_key(65537, 2048)),
        lambda m: m.token(aud="somebody-else"),
        lambda m: m.token(email=None),
        lambda m: m.token(is_anonymous=True),
        lambda m: m.token(sub=None),
        lambda m: m.token(key_id="a-key-nobody-knows"),
    ],
    ids=[
        "expired",
        "other key",
        "wrong audience",
        "no email",
        "anonymous",
        "no subject",
        "unknown key",
    ],
)
def test_a_bad_token_is_refused(real_client, token_maker, make):
    response = real_client.get("/api/health", headers=bearer(make(token_maker)))
    assert response.status_code == 401
    assert response.json() == SIGN_IN


@pytest.mark.parametrize(
    "headers",
    [
        {},
        {"Authorization": "Bearer"},
        {"Authorization": "Bearer "},
        {"Authorization": "Basic abc"},
        {"Authorization": "Bearer not-a-token"},
    ],
    ids=["missing", "no token", "blank token", "wrong scheme", "malformed"],
)
def test_a_missing_or_malformed_header_is_refused(real_client, headers):
    response = real_client.get("/api/organizations", headers=headers)
    assert response.status_code == 401
    assert response.json() == SIGN_IN


def test_nothing_is_read_or_changed_without_a_token(real_client, make):
    make.org("Already here")
    assert (
        real_client.post("/api/organizations", json={"name": "New"}).status_code == 401
    )
    assert real_client.delete("/api/organizations/1").status_code == 401
    assert make.get_org(1)["name"] == "Already here"


class FakeClock:
    def __init__(self) -> None:
        self.t = 1000.0

    def __call__(self) -> float:
        return self.t


def test_an_unknown_key_id_fetches_the_keys_once_and_known_ones_not_again(
    engine, token_maker
):
    fetches = []

    def fetch():
        fetches.append(1)
        return token_maker.jwks()

    clock = FakeClock()
    keys = SigningKeys(fetch=fetch, now=clock)
    app = create_app(test_mode=False, signing_keys=keys)
    with TestClient(app) as client:
        good = bearer(token_maker.token())
        assert client.get("/api/health", headers=good).status_code == 200
        assert client.get("/api/health", headers=good).status_code == 200
        assert len(fetches) == 1
        clock.t += SigningKeys.REFETCH_AFTER
        unknown = bearer(token_maker.token(key_id="rotated"))
        assert client.get("/api/health", headers=unknown).status_code == 401
        assert len(fetches) == 2


def counting(fetch):
    calls = []

    def wrapped():
        calls.append(1)
        return fetch()

    return wrapped, calls


def test_unknown_key_ids_fetch_the_keys_at_most_once_a_minute(token_maker):
    clock = FakeClock()
    fetch, calls = counting(token_maker.jwks)
    keys = SigningKeys(fetch=fetch, now=clock)
    for i in range(20):
        assert keys.key_for(f"garbage-{i}") is None
    assert len(calls) == 1
    clock.t += SigningKeys.REFETCH_AFTER
    assert keys.key_for("garbage-again") is None
    assert len(calls) == 2


def test_a_failed_fetch_is_retried_only_after_a_pause(token_maker):
    clock = FakeClock()
    failing = [True]

    def flaky():
        if failing[0]:
            raise KeysUnavailable("no connection")
        return token_maker.jwks()

    fetch, calls = counting(flaky)
    keys = SigningKeys(fetch=fetch, now=clock)
    kid = token_maker.jwks()["keys"][0]["kid"]
    for _ in range(3):
        with pytest.raises(KeysUnavailable):
            keys.key_for(kid)
    assert len(calls) == 1
    failing[0] = False
    clock.t += SigningKeys.RETRY_AFTER
    assert keys.key_for(kid) is not None
    assert len(calls) == 2


def test_unreachable_keys_give_503(engine, token_maker):
    def fetch():
        raise KeysUnavailable("no connection")

    app = create_app(test_mode=False, signing_keys=SigningKeys(fetch=fetch))
    with TestClient(app) as client:
        response = client.get("/api/health", headers=bearer(token_maker.token()))
    assert response.status_code == 503
    assert response.json() == {
        "error": "Can't check your sign-in. Try again in a moment."
    }


def test_the_person_comes_from_the_token_even_when_the_request_names_another(
    real_client, token_maker
):
    headers = {
        **bearer(token_maker.token()),
        "X-User": "mallory@example.com",
        "X-User-Email": "mallory@example.com",
    }
    created = real_client.post(
        "/api/organizations?user=mallory@example.com&created_by=mallory",
        json={
            "name": "Acme",
            "created_by": "mallory@example.com",
            "updated_by": "mallory",
        },
        headers=headers,
    )
    assert created.status_code == 201
    assert created.json()["created_by"] == "real@example.com"
    assert created.json()["updated_by"] == "real@example.com"


def test_a_test_token_is_refused_outside_test_mode(real_client):
    response = real_client.get(
        "/api/health", headers=auth_headers("tester@example.com")
    )
    assert response.status_code == 401
    assert response.json() == SIGN_IN


def test_a_test_token_is_accepted_in_test_mode(client):
    assert client.get("/api/health").status_code == 200
    assert (
        client.get(
            "/api/health", headers={"Authorization": "Bearer test:no-at-sign"}
        ).status_code
        == 401
    )
