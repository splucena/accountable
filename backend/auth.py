"""Checking the bearer token on every request (R53, R57).

The token's signature is checked against the Supabase project's public signing
keys, fetched once from `SUPABASE_URL` and kept in memory. The person comes from
the token and nowhere else.
"""

import json
import time
import urllib.request
import uuid
from collections.abc import Callable
from threading import Lock
from typing import Annotated, Any

import jwt
from fastapi import Header, Request

from backend import config
from backend.db.users import Person

SIGN_IN_REQUIRED = "Sign in to continue."
CANT_CHECK = "Can't check your sign-in. Try again in a moment."
ALGORITHMS = ["RS256", "ES256", "EdDSA"]
TEST_PREFIX = "test:"


class AuthError(Exception):
    """A request that can't go on: the status and the message the person sees."""

    def __init__(self, status_code: int, message: str):
        super().__init__(message)
        self.status_code = status_code
        self.message = message


class KeysUnavailable(Exception):
    """The signing keys couldn't be fetched."""


def fetch_jwks() -> dict[str, Any]:
    """The project's public signing keys, from Supabase."""
    base = (config.supabase_url() or "").rstrip("/")
    try:
        with urllib.request.urlopen(
            f"{base}/auth/v1/.well-known/jwks.json", timeout=5
        ) as response:
            return json.load(response)
    except Exception as error:
        raise KeysUnavailable(str(error)) from error


class SigningKeys:
    """The keys by key ID, in memory.

    They're fetched again when a token names an ID that isn't held, but at most
    once every `REFETCH_AFTER` seconds (`RETRY_AFTER` after a failed fetch). The
    key ID comes from the token before it's checked, so without that limit anyone
    could make every request call Supabase.
    """

    REFETCH_AFTER = 60.0
    RETRY_AFTER = 5.0

    def __init__(
        self,
        fetch: Callable[[], dict[str, Any]] = fetch_jwks,
        now: Callable[[], float] = time.monotonic,
    ):
        self._fetch = fetch
        self._now = now
        self._keys: dict[str, Any] = {}
        self._lock = Lock()
        self._fetched_at: float | None = None
        self._failed = False

    def key_for(self, key_id: str | None) -> Any | None:
        if key_id is None:
            return None
        if key_id not in self._keys:
            self._refresh(key_id)
        return self._keys.get(key_id)

    def _too_soon(self) -> bool:
        if self._fetched_at is None:
            return False
        wait = self.RETRY_AFTER if self._failed else self.REFETCH_AFTER
        return self._now() - self._fetched_at < wait

    def _refresh(self, wanted: str) -> None:
        with self._lock:
            if wanted in self._keys:  # another request fetched them while this waited
                return
            if self._too_soon():
                if self._failed:
                    raise KeysUnavailable("the last fetch failed a moment ago")
                return
            self._fetched_at = self._now()
            try:
                fetched = self._fetch()
            except KeysUnavailable:
                self._failed = True
                raise
            self._failed = False
            keys: dict[str, Any] = {}
            for entry in fetched.get("keys", []):
                try:
                    keys[entry["kid"]] = jwt.PyJWK.from_dict(entry).key
                except (KeyError, jwt.PyJWTError):
                    continue
            self._keys = keys


def _bearer(authorization: str | None) -> str:
    scheme, _, token = (authorization or "").partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        raise AuthError(401, SIGN_IN_REQUIRED)
    return token.strip()


def person_for_test_token(email: str) -> Person:
    """The person a test token names (R57): a fixed ID for each email."""
    return Person(id=str(uuid.uuid5(uuid.NAMESPACE_DNS, email.lower())), email=email)


def make_test_token(email: str) -> str:
    return f"{TEST_PREFIX}{email}"


def _check_test_token(token: str) -> Person:
    email = token.removeprefix(TEST_PREFIX)
    if "@" not in email:
        raise AuthError(401, SIGN_IN_REQUIRED)
    return person_for_test_token(email)


def _check_supabase_token(token: str, keys: SigningKeys) -> Person:
    try:
        key = keys.key_for(jwt.get_unverified_header(token).get("kid"))
        if key is None:
            raise AuthError(401, SIGN_IN_REQUIRED)
        claims = jwt.decode(
            token,
            key,
            algorithms=ALGORITHMS,
            audience="authenticated",
            options={"require": ["exp", "sub"]},
        )
    except KeysUnavailable as error:
        raise AuthError(503, CANT_CHECK) from error
    except jwt.PyJWTError as error:
        raise AuthError(401, SIGN_IN_REQUIRED) from error
    email = claims.get("email")
    if not email or claims.get("is_anonymous"):
        raise AuthError(401, SIGN_IN_REQUIRED)
    return Person(id=str(claims["sub"]), email=email)


def current_user(
    request: Request, authorization: Annotated[str | None, Header()] = None
) -> Person:
    """A FastAPI dependency: the signed-in person, or a 401 or 503 (R53)."""
    token = _bearer(authorization)
    if request.app.state.test_mode and token.startswith(TEST_PREFIX):
        return _check_test_token(token)
    return _check_supabase_token(token, request.app.state.signing_keys)
