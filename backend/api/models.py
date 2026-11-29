"""Request models with the checks and messages of R23, and the response shapes.

The frontend's `lib/schemas.ts` uses the same messages. A failed check raises
`ValidationFailed`, which the app returns as 422 `{"errors": {field: message}}`.
"""

import re
from datetime import date, datetime
from typing import Any

from pydantic import BaseModel, field_validator
from sqlalchemy import Connection

from backend.db import contacts, deals, organizations
from backend.db.users import directory
from backend.domain import money
from backend.domain.stages import CONTACT_STATUSES, STAGES, USER_ACTIVITY_TYPES
from backend.services.followups import follow_up_state, is_late

# The messages shown beside each field (R23).
MESSAGES = {
    "name": "Enter a name.",
    "email": "Enter an email address like name@company.com.",
    "website": "Enter a web address like company.com.",
    "value": "Enter a value of 0 or more.",
    "probability": "Enter a probability from 0 to 100.",
    "organization_id": "Choose an organization.",
    "contact_id": "Choose a contact from the list.",
    "deal_id": "Choose a deal from the list.",
    "stage": "Choose a stage.",
    "status": "Choose a status.",
    "close_date": "Enter a close date.",
    "type": "Choose note, call or email.",
    "description": "Enter a description.",
    "occurred_at": "Enter the date and time.",
    "follow_up_date": "Enter a follow-up date, or leave it empty.",
    "link": "Choose a contact or a deal.",
}

EMAIL = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]{2,}$")
WEBSITE = re.compile(
    r"^(https?://)?([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}(:\d+)?(/\S*)?$",
    re.IGNORECASE,
)


class ValidationFailed(Exception):
    def __init__(self, errors: dict[str, str]):
        super().__init__(errors)
        self.errors = errors


def message_for(field: str) -> str:
    return MESSAGES.get(field, "Check this field.")


class _Model(BaseModel):
    @field_validator("*", mode="before")
    @classmethod
    def _blank_to_none(cls, value: Any) -> Any:
        if isinstance(value, str):
            value = value.strip()
            return value or None
        return value


class OrganizationIn(_Model):
    name: str | None = None
    website: str | None = None
    industry: str | None = None
    notes: str | None = None

    def check(self, conn: Connection) -> dict:
        errors = {}
        if not self.name:
            errors["name"] = MESSAGES["name"]
        if self.website and not WEBSITE.match(self.website):
            errors["website"] = MESSAGES["website"]
        _raise(errors)
        return self.model_dump()


class ContactIn(_Model):
    name: str | None = None
    email: str | None = None
    phone: str | None = None
    job_title: str | None = None
    organization_id: int | None = None
    status: str | None = "lead"

    def check(self, conn: Connection) -> dict:
        errors = {}
        if not self.name:
            errors["name"] = MESSAGES["name"]
        if self.email and not EMAIL.match(self.email):
            errors["email"] = MESSAGES["email"]
        if self.status not in CONTACT_STATUSES:
            errors["status"] = MESSAGES["status"]
        if self.organization_id is not None and not organizations.exists(
            conn, self.organization_id
        ):
            errors["organization_id"] = MESSAGES["organization_id"]
        _raise(errors)
        return self.model_dump()


class DealIn(_Model):
    name: str | None = None
    organization_id: int | None = None
    contact_id: int | None = None
    stage: str | None = None
    value: float | None = 0
    probability: int | None = None
    close_date: date | None = None

    def check(self, conn: Connection) -> dict:
        errors = {}
        if not self.name:
            errors["name"] = MESSAGES["name"]
        if self.organization_id is None or not organizations.exists(
            conn, self.organization_id
        ):
            errors["organization_id"] = MESSAGES["organization_id"]
        if self.contact_id is not None and not contacts.exists(conn, self.contact_id):
            errors["contact_id"] = MESSAGES["contact_id"]
        if self.stage not in STAGES:
            errors["stage"] = MESSAGES["stage"]
        if self.value is None or self.value < 0:
            errors["value"] = MESSAGES["value"]
        if self.probability is not None and not 0 <= self.probability <= 100:
            errors["probability"] = MESSAGES["probability"]
        if self.close_date is None:
            errors["close_date"] = MESSAGES["close_date"]
        _raise(errors)
        assert self.value is not None  # checked above
        return {
            "name": self.name,
            "organization_id": self.organization_id,
            "contact_id": self.contact_id,
            "stage": self.stage,
            "value_cents": money.to_cents(self.value),
            "probability": self.probability,
            "close_date": self.close_date,
        }


class MoveIn(BaseModel):
    stage: str
    before_id: int | None = None
    after_id: int | None = None


class ActivityIn(_Model):
    type: str | None = None
    description: str | None = None
    occurred_at: datetime | None = None
    contact_id: int | None = None
    deal_id: int | None = None
    follow_up_date: date | None = None
    follow_up_done: bool = False

    def check(self, conn: Connection) -> dict:
        errors = {}
        if self.type not in USER_ACTIVITY_TYPES:
            errors["type"] = MESSAGES["type"]
        if not self.description:
            errors["description"] = MESSAGES["description"]
        if self.occurred_at is None:
            errors["occurred_at"] = MESSAGES["occurred_at"]
        if self.contact_id is None and self.deal_id is None:
            errors["contact_id"] = MESSAGES["link"]
        if self.contact_id is not None and not contacts.exists(conn, self.contact_id):
            errors["contact_id"] = MESSAGES["contact_id"]
        if self.deal_id is not None and not deals.exists(conn, self.deal_id):
            errors["deal_id"] = MESSAGES["deal_id"]
        _raise(errors)
        assert self.occurred_at is not None  # checked above
        values = self.model_dump()
        # Store local wall-clock time; drop any offset the browser sent.
        values["occurred_at"] = self.occurred_at.replace(tzinfo=None, microsecond=0)
        return values


class DoneIn(BaseModel):
    done: bool = True


def _raise(errors: dict[str, str]) -> None:
    if errors:
        raise ValidationFailed(errors)


# Responses


def _ref(record_id: int | None, name: str | None) -> dict | None:
    return {"id": record_id, "name": name} if record_id is not None else None


def initials(name: str | None) -> str:
    parts = (name or "").split()
    return "".join(p[0] for p in parts[:2]).upper()


def _who(row: dict) -> dict:
    """When a record was added and last changed, and by whom (R56): emails, or None."""
    return {
        "created_at": row.get("created_at"),
        "updated_at": row.get("updated_at"),
        "created_by": directory.email_for(row.get("created_by")),
        "updated_by": directory.email_for(row.get("updated_by")),
    }


def organization_out(row: dict) -> dict:
    return {
        "id": row["id"],
        "name": row["name"],
        "website": row.get("website"),
        "industry": row.get("industry"),
        "notes": row.get("notes"),
        **_who(row),
        **(
            {"contacts_count": row["contacts_count"]} if "contacts_count" in row else {}
        ),
        **({"deals_count": row["deals_count"]} if "deals_count" in row else {}),
    }


def contact_out(row: dict) -> dict:
    return {
        "id": row["id"],
        "name": row["name"],
        "email": row.get("email"),
        "phone": row.get("phone"),
        "job_title": row.get("job_title"),
        "status": row["status"],
        "organization": _ref(row.get("organization_id"), row.get("organization_name")),
        **_who(row),
    }


def deal_out(row: dict, today: date) -> dict:
    return {
        "id": row["id"],
        "name": row["name"],
        "organization": _ref(row["organization_id"], row["organization_name"]),
        "contact": _ref(row["contact_id"], row["contact_name"]),
        "contact_initials": initials(row["contact_name"])
        if row["contact_id"]
        else None,
        "stage": row["stage"],
        "value": money.to_dollars(row["value_cents"]),
        "probability": row["probability"],
        "expected": money.to_dollars(
            money.expected_cents(row["value_cents"], row["probability"])
        ),
        "close_date": row["close_date"],
        "is_late": is_late(row["stage"], row["close_date"], today),
        "furthest_stage": row["furthest_stage"],
        "lost_from_stage": row["lost_from_stage"],
        "closed_at": row["closed_at"],
        "position": row["position"],
        **_who(row),
    }


def activity_out(row: dict, today: date) -> dict:
    return {
        "id": row["id"],
        "type": row["type"],
        "description": row["description"],
        "occurred_at": row["occurred_at"],
        "contact": _ref(row["contact_id"], row["contact_name"]),
        "deal": _ref(row["deal_id"], row["deal_name"]),
        "follow_up_date": row["follow_up_date"],
        "follow_up_done": bool(row["follow_up_done"]),
        "follow_up_state": follow_up_state(
            row["follow_up_date"], bool(row["follow_up_done"]), today
        ),
        "editable": row["type"] != "system",
        **_who(row),
    }
