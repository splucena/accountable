"""Only added in test mode (`ACCOUNTABLE_TEST=1`), for the tests and the ui-check agent."""

from fastapi import APIRouter
from pydantic import BaseModel

from backend import seed
from backend.auth import SIGN_IN_REQUIRED, AuthError, make_test_token
from backend.db.engine import get_engine

TEST_PASSWORD = "test-password"

router = APIRouter(prefix="/api/test", tags=["testing"])
sign_in_router = APIRouter(prefix="/api/test", tags=["testing"])


class SignInIn(BaseModel):
    email: str
    password: str


@sign_in_router.post("/sign-in")
def sign_in(body: SignInIn) -> dict:
    """Any email with the password `test-password` gets a test token (R57)."""
    email = body.email.strip()
    if body.password != TEST_PASSWORD or "@" not in email:
        raise AuthError(401, SIGN_IN_REQUIRED)
    return {"access_token": make_test_token(email), "email": email}


@router.post("/reset")
def reset() -> dict:
    """Reload the sample data, as `npm run seed` does."""
    seed.reset(get_engine())
    return {"status": "reset"}
