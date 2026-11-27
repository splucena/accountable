"""The four tables, in SQLAlchemy Core types that also work in Postgres (Concern 13)."""

from sqlalchemy import (
    BigInteger,
    Boolean,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    MetaData,
    String,
    Table,
    Text,
    func,
)

metadata = MetaData()


def _timestamps() -> list[Column]:
    return [
        Column("created_at", DateTime, nullable=False),
        Column("updated_at", DateTime, nullable=False),
    ]


organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("website", String(300)),
    Column("industry", String(100)),
    Column("notes", Text),
    *_timestamps(),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("email", String(254)),
    Column("phone", String(50)),
    Column("job_title", String(150)),
    Column("organization_id", Integer, ForeignKey("organizations.id")),
    Column("status", String(20), nullable=False, default="lead"),
    *_timestamps(),
)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    # Required by the forms; nullable so deleting an organization can clear it (R19).
    Column("organization_id", Integer, ForeignKey("organizations.id")),
    Column("contact_id", Integer, ForeignKey("contacts.id")),
    Column("stage", String(20), nullable=False),
    Column("value_cents", BigInteger, nullable=False, default=0),
    Column("probability", Integer, nullable=False),
    Column("close_date", Date, nullable=False),
    Column("position", Integer, nullable=False),
    Column("furthest_stage", String(20), nullable=False),
    Column("lost_from_stage", String(20)),
    Column("closed_at", DateTime),
    *_timestamps(),
)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("type", String(20), nullable=False),
    Column("description", Text, nullable=False),
    Column("occurred_at", DateTime, nullable=False),
    Column("contact_id", Integer, ForeignKey("contacts.id")),
    Column("deal_id", Integer, ForeignKey("deals.id")),
    Column("follow_up_date", Date),
    Column("follow_up_done", Boolean, nullable=False, default=False),
    *_timestamps(),
)

Index("ix_organizations_name", func.lower(organizations.c.name))
Index("ix_contacts_name", func.lower(contacts.c.name))
Index("ix_contacts_organization_id", contacts.c.organization_id)
Index("ix_contacts_status", contacts.c.status)
Index("ix_deals_name", func.lower(deals.c.name))
Index("ix_deals_organization_id", deals.c.organization_id)
Index("ix_deals_contact_id", deals.c.contact_id)
Index("ix_deals_stage_position", deals.c.stage, deals.c.position)
Index("ix_deals_close_date", deals.c.close_date)
Index("ix_activities_contact_id", activities.c.contact_id)
Index("ix_activities_deal_id", activities.c.deal_id)
Index("ix_activities_occurred_at", activities.c.occurred_at)
Index("ix_activities_follow_up_date", activities.c.follow_up_date)
