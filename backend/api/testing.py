"""Only added when `ACCOUNTABLE_TEST=1`, for the end-to-end tests."""

from fastapi import APIRouter

from backend import seed
from backend.db.engine import get_engine

router = APIRouter(prefix="/api/test", tags=["testing"])


@router.post("/reset")
def reset() -> dict:
    """Reload the sample data, as `npm run seed` does."""
    seed.reset(get_engine())
    return {"status": "reset"}
