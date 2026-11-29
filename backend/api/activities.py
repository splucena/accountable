from fastapi import APIRouter, HTTPException, Response

from backend import clock
from backend.api.common import Conn, CurrentUser, not_found
from backend.api.models import ActivityIn, DoneIn, activity_out
from backend.db import activities

router = APIRouter(prefix="/api/activities", tags=["activities"])

SYSTEM_REFUSED = "Entries the app writes by itself can't be changed or deleted."


def _editable(conn, activity_id: int) -> dict:
    activity = activities.get_activity(conn, activity_id)
    if activity is None:
        raise not_found("activity")
    if activity["type"] == "system":
        raise HTTPException(status_code=403, detail=SYSTEM_REFUSED)
    return activity


def _read(conn, activity_id: int) -> dict:
    activity = activities.get_activity(conn, activity_id)
    if activity is None:
        raise not_found("activity")
    return activity_out(activity, clock.today())


@router.post("", status_code=201)
def log_activity(conn: Conn, user: CurrentUser, body: ActivityIn) -> dict:
    activity_id = activities.insert_activity(conn, body.check(conn), by=user.id)
    return _read(conn, activity_id)


@router.put("/{activity_id}")
def update_activity(
    conn: Conn, user: CurrentUser, activity_id: int, body: ActivityIn
) -> dict:
    _editable(conn, activity_id)
    activities.update_activity(conn, activity_id, body.check(conn), by=user.id)
    return _read(conn, activity_id)


@router.post("/{activity_id}/done")
def mark_done(conn: Conn, user: CurrentUser, activity_id: int, body: DoneIn) -> dict:
    activity = _editable(conn, activity_id)
    if activity["follow_up_date"] is None:
        raise HTTPException(status_code=422, detail="This activity has no follow-up.")
    activities.update_activity(
        conn, activity_id, {"follow_up_done": body.done}, by=user.id
    )
    return _read(conn, activity_id)


@router.delete("/{activity_id}", status_code=204)
def delete_activity(conn: Conn, activity_id: int) -> Response:
    _editable(conn, activity_id)
    activities.delete_activity(conn, activity_id)
    return Response(status_code=204)
