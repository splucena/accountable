"""Dependencies shared by the routers."""

from typing import Annotated

from fastapi import Depends, HTTPException, Query
from sqlalchemy import Connection

from backend.auth import current_user
from backend.db.common import PAGE_SIZE, ListParams
from backend.db.engine import transaction
from backend.db.users import Person, directory

Conn = Annotated[Connection, Depends(transaction)]


def signed_in_person(person: Annotated[Person, Depends(current_user)]) -> Person:
    """The person the token names (R53), remembered so their email can be shown (R56)."""
    directory.remember(person)
    return person


CurrentUser = Annotated[Person, Depends(signed_in_person)]


def list_params(
    q: str = "",
    sort: str = "",
    order: str = "asc",
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=200)] = PAGE_SIZE,
) -> ListParams:
    return ListParams(
        q=q,
        sort=sort,
        order="desc" if order == "desc" else "asc",
        page=page,
        page_size=page_size,
    )


Params = Annotated[ListParams, Depends(list_params)]


def not_found(kind: str) -> HTTPException:
    return HTTPException(
        status_code=404, detail=f"That {kind} doesn't exist. It may have been deleted."
    )
