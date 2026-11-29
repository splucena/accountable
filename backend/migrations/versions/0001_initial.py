"""The five tables, with the same names as backend/db/schema.py.

Revision ID: 0001_initial
Revises:
"""

import sqlalchemy as sa
from alembic import op

revision = "0001_initial"
down_revision = None


def _timestamps() -> list[sa.Column]:
    return [
        sa.Column("created_at", sa.DateTime, nullable=False),
        sa.Column("updated_at", sa.DateTime, nullable=False),
    ]


def _authors() -> list[sa.Column]:
    return [
        sa.Column("created_by", sa.String(64), sa.ForeignKey("users.id")),
        sa.Column("updated_by", sa.String(64), sa.ForeignKey("users.id")),
    ]


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("email", sa.String(254), nullable=False),
        *_timestamps(),
    )
    op.create_table(
        "organizations",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("name", sa.String(200), nullable=False),
        sa.Column("website", sa.String(300)),
        sa.Column("industry", sa.String(100)),
        sa.Column("notes", sa.Text),
        *_timestamps(),
        *_authors(),
    )
    op.create_table(
        "contacts",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("name", sa.String(200), nullable=False),
        sa.Column("email", sa.String(254)),
        sa.Column("phone", sa.String(50)),
        sa.Column("job_title", sa.String(150)),
        sa.Column("organization_id", sa.Integer, sa.ForeignKey("organizations.id")),
        sa.Column("status", sa.String(20), nullable=False),
        *_timestamps(),
        *_authors(),
    )
    op.create_table(
        "deals",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("name", sa.String(200), nullable=False),
        sa.Column("organization_id", sa.Integer, sa.ForeignKey("organizations.id")),
        sa.Column("contact_id", sa.Integer, sa.ForeignKey("contacts.id")),
        sa.Column("stage", sa.String(20), nullable=False),
        sa.Column("value_cents", sa.BigInteger, nullable=False),
        sa.Column("probability", sa.Integer, nullable=False),
        sa.Column("close_date", sa.Date, nullable=False),
        sa.Column("position", sa.Integer, nullable=False),
        sa.Column("furthest_stage", sa.String(20), nullable=False),
        sa.Column("lost_from_stage", sa.String(20)),
        sa.Column("closed_at", sa.DateTime),
        *_timestamps(),
        *_authors(),
    )
    op.create_table(
        "activities",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("type", sa.String(20), nullable=False),
        sa.Column("description", sa.Text, nullable=False),
        sa.Column("occurred_at", sa.DateTime, nullable=False),
        sa.Column("contact_id", sa.Integer, sa.ForeignKey("contacts.id")),
        sa.Column("deal_id", sa.Integer, sa.ForeignKey("deals.id")),
        sa.Column("follow_up_date", sa.Date),
        sa.Column("follow_up_done", sa.Boolean, nullable=False),
        *_timestamps(),
        *_authors(),
    )
    _create_indexes()


def _create_indexes() -> None:
    op.create_index("ix_organizations_name", "organizations", [sa.text("lower(name)")])
    op.create_index("ix_contacts_name", "contacts", [sa.text("lower(name)")])
    op.create_index("ix_contacts_organization_id", "contacts", ["organization_id"])
    op.create_index("ix_contacts_status", "contacts", ["status"])
    op.create_index("ix_deals_name", "deals", [sa.text("lower(name)")])
    op.create_index("ix_deals_organization_id", "deals", ["organization_id"])
    op.create_index("ix_deals_contact_id", "deals", ["contact_id"])
    op.create_index("ix_deals_stage_position", "deals", ["stage", "position"])
    op.create_index("ix_deals_close_date", "deals", ["close_date"])
    op.create_index("ix_activities_contact_id", "activities", ["contact_id"])
    op.create_index("ix_activities_deal_id", "activities", ["deal_id"])
    op.create_index("ix_activities_occurred_at", "activities", ["occurred_at"])
    op.create_index("ix_activities_follow_up_date", "activities", ["follow_up_date"])
    for table in ("organizations", "contacts", "deals", "activities"):
        op.create_index(f"ix_{table}_created_by", table, ["created_by"])
        op.create_index(f"ix_{table}_updated_by", table, ["updated_by"])
