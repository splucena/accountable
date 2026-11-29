"""The top bar's search box (R58 to R61)."""

from fastapi import APIRouter

from backend.api.common import Conn
from backend.db import search as search_queries

router = APIRouter(prefix="/api/search", tags=["search"])


@router.get("")
def search(conn: Conn, q: str = "") -> dict:
    """Up to 5 organizations, contacts and deals whose name contains `q`. Blank gives none."""
    return search_queries.search(conn, q)
