"""Creating and updating deals, and changing their stage.

The board (`move`) and the form (`PUT`) both come through here, so every
stage-change rule applies the same way on both paths:

- the deal takes the new stage's probability (R17), unless the form sent one (Concern 9)
- a "Moved from X to Y" entry goes on its timeline (R30)
- `furthest_stage` only moves forward; `lost_from_stage` is set on Lost and
  cleared when the deal leaves Lost (Decision 1)
- Won or Lost sets the close date to today and `closed_at` (Decision 2)
- Won makes the main contact a customer (R31)
"""

from sqlalchemy import Connection

from backend import clock
from backend.db import activities, contacts
from backend.db import deals as deal_queries
from backend.domain.stages import (
    PROBABILITY,
    STATUS_LABELS,
    funnel_rank,
    is_closed,
    label,
)
from backend.services import positions

DEAL_FIELDS = (
    "name",
    "organization_id",
    "contact_id",
    "stage",
    "value_cents",
    "probability",
    "close_date",
)


class DealNotFound(LookupError):
    pass


def _log(
    conn: Connection,
    description: str,
    *,
    deal_id: int | None = None,
    contact_id: int | None = None,
    by: str | None = None,
) -> None:
    activities.insert_activity(
        conn,
        {
            "type": "system",
            "description": description,
            "occurred_at": clock.now(),
            "deal_id": deal_id,
            "contact_id": contact_id,
            "follow_up_date": None,
            "follow_up_done": False,
        },
        by=by,
    )


def _make_customer(
    conn: Connection, contact_id: int | None, deal_name: str, by: str | None
) -> None:
    """R31: the main contact of a won deal becomes a customer, with a timeline entry."""
    if contact_id is None:
        return
    contact = contacts.get_contact(conn, contact_id)
    if contact is None or contact["status"] == "customer":
        return
    contacts.set_status(conn, contact_id, "customer", by=by)
    old = STATUS_LABELS.get(contact["status"], contact["status"])
    _log(
        conn,
        f"Status changed from {old} to Customer, after {deal_name} was won",
        contact_id=contact_id,
        by=by,
    )


def _stage_change(old: dict, new_stage: str, probability: int | None) -> dict:
    """The column values that change when a deal moves from `old["stage"]` to `new_stage`."""
    changes: dict = {
        "stage": new_stage,
        "probability": PROBABILITY[new_stage] if probability is None else probability,
    }
    if new_stage != "lost" and funnel_rank(new_stage) > funnel_rank(
        old["furthest_stage"]
    ):
        changes["furthest_stage"] = new_stage
    if new_stage == "lost":
        changes["lost_from_stage"] = old["stage"]
    elif old["stage"] == "lost":
        changes["lost_from_stage"] = None
    if is_closed(new_stage):
        changes["close_date"] = clock.today()
        changes["closed_at"] = clock.now()
    return changes


def create_deal(conn: Connection, values: dict, by: str | None = None) -> int:
    """Add a deal at the top of its stage's column (R34)."""
    stage = values["stage"]
    probability = values.get("probability")
    row = {
        "name": values["name"],
        "organization_id": values.get("organization_id"),
        "contact_id": values.get("contact_id"),
        "stage": stage,
        "value_cents": values.get("value_cents") or 0,
        "probability": PROBABILITY[stage] if probability is None else probability,
        "close_date": values["close_date"],
        "position": positions.top_position(conn, stage),
        "furthest_stage": "new" if stage == "lost" else stage,
        "lost_from_stage": "new" if stage == "lost" else None,
        "closed_at": clock.now() if is_closed(stage) else None,
    }
    deal_id = deal_queries.insert_deal(conn, row, by=by)
    if stage == "won":
        _make_customer(conn, row["contact_id"], row["name"], by)
    return deal_id


def update_deal(
    conn: Connection, deal_id: int, values: dict, by: str | None = None
) -> None:
    """Save the form. A stage change goes to the top of its new column.

    `probability` left out (None) keeps the current one, or takes the new
    stage's when the stage changes.
    """
    old = deal_queries.get_deal(conn, deal_id)
    if old is None:
        raise DealNotFound(deal_id)
    changes = {
        k: values[k]
        for k in DEAL_FIELDS
        if k in values and k not in ("stage", "probability")
    }
    new_stage = values.get("stage") or old["stage"]
    probability = values.get("probability")
    if new_stage != old["stage"]:
        stage_changes = _stage_change(old, new_stage, probability)
        # A close date typed in the same save as the stage change is kept.
        if "close_date" in changes and changes["close_date"] != old["close_date"]:
            stage_changes.pop("close_date", None)
        changes.update(stage_changes)
        changes["position"] = positions.top_position(
            conn, new_stage, exclude_id=deal_id
        )
    elif probability is not None:
        changes["probability"] = probability
    deal_queries.update_deal(conn, deal_id, changes, by=by)
    if new_stage != old["stage"]:
        name = changes.get("name", old["name"])
        _log(
            conn,
            f"Moved from {label(old['stage'])} to {label(new_stage)}",
            deal_id=deal_id,
            by=by,
        )
        if new_stage == "won":
            _make_customer(conn, changes.get("contact_id", old["contact_id"]), name, by)


def move_deal(
    conn: Connection,
    deal_id: int,
    stage: str,
    before_id: int | None,
    after_id: int | None,
    by: str | None = None,
) -> None:
    """Drop a card on the board (R33). Within its own column only its place changes."""
    old = deal_queries.get_deal(conn, deal_id)
    if old is None:
        raise DealNotFound(deal_id)
    if stage != old["stage"]:
        deal_queries.update_deal(conn, deal_id, _stage_change(old, stage, None), by=by)
        _log(
            conn,
            f"Moved from {label(old['stage'])} to {label(stage)}",
            deal_id=deal_id,
            by=by,
        )
        if stage == "won":
            _make_customer(conn, old["contact_id"], old["name"], by)
    else:
        # A new place in the same column is still this person's change to the deal (R56).
        deal_queries.update_deal(conn, deal_id, {}, by=by)
    positions.place(conn, deal_id, stage, before_id, after_id)
