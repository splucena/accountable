from fastapi import APIRouter, HTTPException, Response

from backend import clock
from backend.api.common import Conn, CurrentUser, Params, not_found
from backend.api.models import DealIn, MoveIn, activity_out, deal_out
from backend.db import activities, deals
from backend.domain.stages import STAGES
from backend.services import deals as deal_service
from backend.services import deletes
from backend.services.positions import PlacementError

router = APIRouter(prefix="/api/deals", tags=["deals"])


def _read(conn, deal_id: int, with_timeline: bool = True) -> dict:
    deal = deals.get_deal(conn, deal_id)
    if deal is None:
        raise not_found("deal")
    today = clock.today()
    result = deal_out(deal, today)
    if with_timeline:
        result["timeline"] = [
            activity_out(a, today) for a in activities.timeline(conn, deal_id=deal_id)
        ]
    return result


@router.get("")
def list_deals(conn: Conn, params: Params, stage: str = "", late: str = "") -> dict:
    late_filter = {"true": True, "false": False}.get(late)
    today = clock.today()
    result = deals.list_deals(
        conn, params, today, stage if stage in STAGES else None, late_filter
    )
    result["items"] = [deal_out(row, today) for row in result["items"]]
    return result


@router.post("", status_code=201)
def create_deal(conn: Conn, user: CurrentUser, body: DealIn) -> dict:
    deal_id = deal_service.create_deal(conn, body.check(conn), by=user.id)
    return _read(conn, deal_id)


@router.get("/{deal_id}")
def read_deal(conn: Conn, deal_id: int) -> dict:
    return _read(conn, deal_id)


@router.put("/{deal_id}")
def update_deal(conn: Conn, user: CurrentUser, deal_id: int, body: DealIn) -> dict:
    if not deals.exists(conn, deal_id):
        raise not_found("deal")
    deal_service.update_deal(conn, deal_id, body.check(conn), by=user.id)
    return _read(conn, deal_id)


@router.post("/{deal_id}/move")
def move_deal(conn: Conn, user: CurrentUser, deal_id: int, body: MoveIn) -> dict:
    """Drop a card on the board: change stage and place (R33)."""
    if body.stage not in STAGES:
        raise HTTPException(status_code=422, detail="Choose a stage.")
    if not deals.exists(conn, deal_id):
        raise not_found("deal")
    try:
        deal_service.move_deal(
            conn, deal_id, body.stage, body.before_id, body.after_id, by=user.id
        )
    except PlacementError as error:
        raise HTTPException(
            status_code=409, detail="The board changed. Refresh and try again."
        ) from error
    return _read(conn, deal_id, with_timeline=False)


@router.get("/{deal_id}/delete-impact")
def deal_delete_impact(conn: Conn, deal_id: int) -> dict:
    deal = deals.get_deal(conn, deal_id)
    if deal is None:
        raise not_found("deal")
    return {"name": deal["name"], **deals.delete_impact(conn, deal_id)}


@router.delete("/{deal_id}", status_code=204)
def delete_deal(conn: Conn, user: CurrentUser, deal_id: int) -> Response:
    if not deals.exists(conn, deal_id):
        raise not_found("deal")
    deletes.delete_deal(conn, deal_id, by=user.id)
    return Response(status_code=204)
