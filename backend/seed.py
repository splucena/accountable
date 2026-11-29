"""The sample data (R46 to R49).

Dates are relative to the day it runs and the random seed is fixed, so the data
always looks current and two runs on the same day give the same data.

`python -m backend.seed` (or `npm run seed`) empties the database and loads it again.
"""

import random
from datetime import date, datetime, time, timedelta

from sqlalchemy import Connection, Engine, Table, func, insert, select

from backend import clock, config
from backend.db.engine import connect, reset_schema
from backend.db.schema import activities, contacts, deals, organizations
from backend.db.users import directory
from backend.domain.stages import LABELS, OPEN_STAGES, PROBABILITY, STATUS_LABELS
from backend.services.positions import GAP

RANDOM_SEED = 20261127

ORGANIZATIONS = [
    (
        "Halvorsen Logistics",
        "halvorsenlogistics.com",
        "Logistics",
        "Regional haulier with 60 vehicles. Growing into cold chain.",
    ),
    (
        "Northgate Credit Union",
        "northgatecu.org",
        "Financial services",
        "Member-owned, eight branches. Slow buying cycle, careful about security.",
    ),
    (
        "Kestrel Engineering",
        "kestreleng.com",
        "Manufacturing",
        "Precision engineering for the aerospace supply chain.",
    ),
    (
        "Lumen Health",
        "lumenhealth.com",
        "Healthcare",
        "Group of five clinics. Opening two more next year.",
    ),
    (
        "Brightwater Dental",
        "brightwaterdental.com",
        "Healthcare",
        "Family dental practice across three sites.",
    ),
    (
        "Cedar & Pine Interiors",
        "cedarandpine.co",
        "Professional services",
        "Interior design studio for offices and hotels.",
    ),
    (
        "Oakridge Hardware",
        "oakridgehardware.com",
        "Retail",
        "Independent hardware chain, 11 stores.",
    ),
    (
        "Bluefin Freight",
        "bluefinfreight.com",
        "Logistics",
        "Freight forwarding, mostly sea and air imports.",
    ),
    (
        "Marlow & Finch Accountants",
        "marlowfinch.com",
        "Professional services",
        "Accounting firm with 40 staff. Busy from January to April.",
    ),
    (
        "Harbourview Hotels",
        "harbourviewhotels.com",
        "Hospitality",
        "Three boutique hotels on the coast.",
    ),
    (
        "Greystone Builders",
        "greystonebuilders.com",
        "Construction",
        "Commercial fit-outs and small new builds.",
    ),
    (
        "Fernhill Academy",
        "fernhillacademy.org",
        "Education",
        "Independent school, 900 pupils. Budget set each June.",
    ),
    (
        "Corbel Software",
        "corbel.io",
        "Technology",
        "Builds booking software for gyms and studios.",
    ),
    (
        "Saltmarsh Brewing Co.",
        "saltmarshbrewing.com",
        "Hospitality",
        "Craft brewery with a taproom and two pubs.",
    ),
    (
        "Pioneer Valley Farms",
        "pioneervalleyfarms.com",
        "Food and drink",
        "Family farm supplying grocers and restaurants.",
    ),
    (
        "Redwood Veterinary Group",
        "redwoodvets.com",
        "Healthcare",
        "Four veterinary practices and an out-of-hours clinic.",
    ),
    (
        "Atlas Precision Parts",
        "atlasprecision.com",
        "Manufacturing",
        "CNC machining for automotive customers.",
    ),
    (
        "Copperline Electrical",
        "copperline-electric.com",
        "Construction",
        "Electrical contractor, 25 engineers on the road.",
    ),
    (
        "Quayside Insurance Brokers",
        "quaysideinsurance.com",
        "Financial services",
        "Commercial insurance broker for small businesses.",
    ),
    (
        "Meridian Physiotherapy",
        "meridianphysio.com",
        "Healthcare",
        "Physiotherapy clinics with a sports injury focus.",
    ),
    (
        "Tidewater Marine Supply",
        "tidewatermarine.com",
        "Retail",
        "Chandlery with a busy online shop.",
    ),
    (
        "Summit Ridge Property",
        "summitridgeproperty.com",
        "Real estate",
        "Manages 400 rental homes and a few office blocks.",
    ),
    (
        "Ironbark Fitness",
        "ironbarkfitness.com",
        "Hospitality",
        "Six gyms. Members' app is a priority this year.",
    ),
    (
        "Willow Lane Bakery",
        "willowlanebakery.com",
        "Food and drink",
        "Bakery with four cafes and a wholesale arm.",
    ),
    (
        "Vantage Print Works",
        "vantageprint.com",
        "Manufacturing",
        "Commercial printer moving into packaging.",
    ),
]

FIRST_NAMES = [
    "Priya",
    "Marcus",
    "Elena",
    "Tomás",
    "Grace",
    "Sam",
    "Olivia",
    "Daniel",
    "Aisha",
    "Henry",
    "Mei",
    "Jonah",
    "Sofia",
    "Kwame",
    "Hannah",
    "Luca",
    "Fatima",
    "Owen",
    "Isla",
    "Rafael",
    "Chloe",
    "Arjun",
    "Nadia",
    "Ben",
    "Zoe",
    "Mateo",
    "Leah",
    "Callum",
    "Yuki",
    "Ruth",
    "Ibrahim",
    "Amelia",
    "Felix",
    "Rosa",
    "Theo",
    "Imani",
    "Patrick",
    "Freya",
    "Diego",
    "Maya",
]
LAST_NAMES = [
    "Raman",
    "Bell",
    "Ortiz",
    "Nguyen",
    "Okafor",
    "Whitfield",
    "Hart",
    "Kowalski",
    "Bashir",
    "Lowe",
    "Chen",
    "Abernathy",
    "Russo",
    "Mensah",
    "Fischer",
    "Moretti",
    "Haddad",
    "Price",
    "Campbell",
    "Silva",
    "Dubois",
    "Patel",
    "Petrova",
    "Walsh",
    "Morgan",
    "Alvarez",
    "Klein",
    "Fraser",
    "Tanaka",
    "Osei",
]
JOB_TITLES = [
    "Operations Director",
    "Finance Director",
    "Office Manager",
    "Head of IT",
    "Practice Manager",
    "Managing Director",
    "Procurement Lead",
    "Sales Director",
    "General Manager",
    "Head of Operations",
    "IT Manager",
    "Owner",
    "Chief Financial Officer",
    "Facilities Manager",
    "Marketing Manager",
    "Fleet Manager",
    "Clinical Lead",
    "Project Manager",
    "Head of Customer Service",
    "Commercial Manager",
]
FREELANCE_TITLES = [
    "Independent consultant",
    "Freelance project manager",
    "Fractional CFO",
    "IT contractor",
]

DEAL_NAMES = [
    "Fleet tracking pilot",
    "Website rebuild",
    "Payroll module",
    "Staff training package",
    "Inventory audit",
    "Annual support contract",
    "Cold chain sensors",
    "Clinic scheduling",
    "Showroom displays",
    "Plant maintenance software",
    "Branch kiosks",
    "Second site rollout",
    "E-commerce integration",
    "Engineering suite renewal",
    "Data warehouse",
    "Route planning licences",
    "Brand refresh",
    "Card terminals",
    "Hygiene supplies contract",
    "Safety inspections",
    "Telehealth pilot",
    "Warehouse robotics",
    "Dental imaging",
    "Members' app",
    "Booking system upgrade",
    "Point of sale refresh",
    "Cloud backup",
    "Customer portal",
    "Network upgrade",
    "Laptop refresh",
    "Energy monitoring",
    "Quality management system",
    "Document scanning",
    "Recruitment campaign",
    "Loyalty scheme",
    "Phone system replacement",
    "Cyber security review",
    "Field service app",
    "Patient reminders",
    "Online ordering",
    "Stock control upgrade",
    "Accounts migration",
    "Fire alarm servicing",
    "CCTV upgrade",
    "Packaging line",
    "Room booking screens",
    "Wi-Fi for guests",
    "Compliance training",
    "Delivery tracking",
    "Expense management",
    "Reporting dashboards",
    "Print fleet contract",
    "Event sponsorship",
    "Asset tagging",
    "Contract renewal",
    "Supplier portal",
    "Mobile timesheets",
    "Kitchen equipment lease",
    "Signage package",
    "Onboarding toolkit",
]

TASKS = [
    "Send revised quote",
    "Call back about onboarding dates",
    "Confirm pilot scope and start date",
    "Demo for the finance team",
    "Check contract redlines",
    "Quarterly check-in",
    "Book the site visit",
    "Chase the signed order form",
    "Prepare the renewal proposal",
    "Send two customer references",
    "Agree the delivery schedule",
    "Send the security questionnaire",
    "Follow up on the budget decision",
    "Introduce the support team",
    "Confirm numbers for training",
    "Send the case study",
    "Ask for feedback on the proposal",
    "Review the trial results together",
    "Send the updated timeline",
    "Confirm the purchase order number",
    "Arrange a call with their IT lead",
    "Share the rollout plan",
    "Check in after the board meeting",
    "Send the draft contract",
    "Book the kickoff meeting",
    "Send pricing for the extra sites",
    "Confirm the go-live date",
    "Ask who else needs to sign off",
    "Send the training materials",
    "Call to discuss the renewal",
]

CALLS = [
    "Talked through pricing for {deal} with {first}",
    "Discovery call with {first}: they run everything on spreadsheets today",
    "Left a voicemail for {first} about next steps",
    "Call with {first} to agree the rollout dates",
    "{first} confirmed the budget is approved for this quarter",
    "Checked in with {first}; decision expected after their board meeting",
    "Walked {first} through the demo again for their finance lead",
]
EMAILS = [
    "Sent the proposal for {deal}",
    "Sent {first} the pricing sheet and two case studies",
    "Emailed a revised quote with the volume discount",
    "Followed up on the contract redlines",
    "Sent meeting notes and the agreed next steps",
    "Shared the implementation timeline with {first}",
    "Sent the order form for {deal}",
]
NOTES = [
    "{first} prefers calls before 10am",
    "A competitor quoted 15% lower; we win on support",
    "Budget sits with finance; {first} is our champion",
    "Procurement needs two references before signing",
    "Met {first} at the regional trade show",
    "Renewal comes up in the spring, so keep in touch",
    "They want to start small and expand after three months",
]


def _at(day: date, hour: int, minute: int = 0) -> datetime:
    return datetime.combine(day, time(hour, minute))


def _month_start(day: date, months_back: int) -> date:
    """The first day of the month `months_back` before `day`'s (negative for later months)."""
    index = day.year * 12 + day.month - 1 - months_back
    return date(index // 12, index % 12 + 1, 1)


def _days_in_month(start: date) -> int:
    next_month = _month_start(start, -1)
    return (next_month - start).days


def build(today: date) -> dict[str, list[dict]]:
    """Every sample row, worked out from `today` and the fixed random seed."""
    # The order of the calls matters: each one takes its turn with the same random generator.
    rng = random.Random(RANDOM_SEED)
    year_ago = today - timedelta(days=365)
    organization_rows = _organizations(year_ago)
    contact_rows, contacts_by_org = _contacts(rng, year_ago)
    deal_rows = _deals(rng, today, year_ago, contacts_by_org)
    activity_rows: list[dict] = []
    contact_by_id = {c["id"]: c for c in contact_rows}
    _add_system_entries(rng, activity_rows, deal_rows, contact_by_id, today)
    _add_follow_ups(rng, activity_rows, deal_rows, contacts_by_org, today)
    _add_conversations(rng, activity_rows, deal_rows, contact_rows, today)
    return {
        "organizations": organization_rows,
        "contacts": contact_rows,
        "deals": deal_rows,
        "activities": activity_rows,
    }


def _organizations(year_ago: date) -> list[dict]:
    """Organizations, created over the past year."""
    rows = []
    for index, (name, website, industry, notes) in enumerate(ORGANIZATIONS, start=1):
        created = _at(year_ago + timedelta(days=index * 3), 9, 30)
        rows.append(
            {
                "id": index,
                "name": name,
                "website": website,
                "industry": industry,
                "notes": notes,
                "created_at": created,
                "updated_at": created,
            }
        )
    return rows


def _contacts(
    rng: random.Random, year_ago: date
) -> tuple[list[dict], dict[int, list[int]]]:
    """Contacts: 72 at organizations, 8 freelancers with none."""
    names = [(f, l) for l in LAST_NAMES for f in FIRST_NAMES]
    rng.shuffle(names)
    rows = []
    contacts_by_org: dict[int, list[int]] = {}
    for index in range(1, 81):
        first, last = names[index - 1]
        org_id = ((index - 1) % 25) + 1 if index <= 72 else None
        org_domain = ORGANIZATIONS[org_id - 1][1] if org_id else None
        email = (
            f"{first.lower()}.{last.lower()}@{org_domain}"
            if org_domain
            else f"{first.lower()}@{last.lower()}consulting.com"
        )
        email = email.replace("á", "a")
        status = rng.choices(["lead", "qualified", "customer"], weights=[4, 3, 3])[0]
        created = _at(year_ago + timedelta(days=rng.randint(5, 300)), 10, 15)
        rows.append(
            {
                "id": index,
                "name": f"{first} {last}",
                "email": email,
                "phone": f"(5{rng.randint(10, 99)}) 555-01{rng.randint(0, 99):02d}",
                "job_title": rng.choice(JOB_TITLES)
                if org_id
                else rng.choice(FREELANCE_TITLES),
                "organization_id": org_id,
                "status": status,
                "created_at": created,
                "updated_at": created,
            }
        )
        if org_id:
            contacts_by_org.setdefault(org_id, []).append(index)
    # Make sure every status shows up among the people with no organization too.
    for contact, status in zip(rows[72:75], ["lead", "qualified", "customer"]):
        contact["status"] = status
    return rows, contacts_by_org


def _deal_plan(rng: random.Random, today: date) -> list[tuple[str, dict]]:
    """24 open deals, then 24 won and 12 lost over the past 12 months."""
    plan: list[tuple[str, dict]] = []
    for stage, count in (
        ("new", 7),
        ("qualified", 6),
        ("proposal", 6),
        ("negotiation", 5),
    ):
        plan += [(stage, {}) for _ in range(count)]
    wins_by_month = [3, 2, 3, 2, 2, 3, 1, 2, 1, 3, 1, 1]  # this month first; 24 in all
    for months_back, wins in enumerate(wins_by_month):
        start = _month_start(today, months_back)
        last_day = today.day if months_back == 0 else _days_in_month(start)
        for _ in range(wins):
            plan.append(
                ("won", {"close": start + timedelta(days=rng.randint(0, last_day - 1))})
            )
        plan.append(
            ("lost", {"close": start + timedelta(days=rng.randint(0, last_day - 1))})
        )
    return plan


LATE_SLOTS = {0, 7, 13, 19, 21}  # one or two per open stage


def _open_deal_dates(rng: random.Random, slot: int, today: date) -> tuple[date, date]:
    """The close date and the day it was created, running late in the late slots."""
    if slot in LATE_SLOTS:
        close_date = today - timedelta(days=rng.randint(2, 24))
        return close_date, close_date - timedelta(days=rng.randint(30, 70))
    return (
        today + timedelta(days=rng.randint(6, 120)),
        today - timedelta(days=rng.randint(3, 75)),
    )


def _closed_deal_dates(
    rng: random.Random, close_date: date, today: date, year_ago: date
) -> tuple[date, datetime]:
    """The day a closed deal was created, and when it closed."""
    created_day = max(
        close_date - timedelta(days=rng.randint(25, 110)),
        year_ago + timedelta(days=1),
    )
    # Early in the day when it's today, so nothing is in the future.
    hour, minute = (8, 30) if close_date == today else (16, 30)
    return created_day, _at(close_date, hour, minute)


def _deal(
    rng: random.Random,
    index: int,
    stage: str,
    extra: dict,
    context: tuple[date, date, dict[int, list[int]]],
) -> dict:
    today, year_ago, contacts_by_org = context
    org_id = rng.randint(1, 25)
    org_contacts = contacts_by_org.get(org_id, [])
    contact_id = (
        rng.choice(org_contacts) if org_contacts and rng.random() < 0.9 else None
    )
    value = rng.randrange(4000, 92000, 500)
    furthest, lost_from, closed_at = stage, None, None
    if stage in OPEN_STAGES:
        close_date, created_day = _open_deal_dates(rng, index - 1, today)
    else:
        close_date = extra["close"]
        created_day, closed_at = _closed_deal_dates(rng, close_date, today, year_ago)
        if stage == "lost":
            lost_from = rng.choices(OPEN_STAGES, weights=[2, 3, 4, 3])[0]
            furthest = lost_from
    created = _at(created_day, 11, 0)
    return {
        "organization_id": org_id,
        "contact_id": contact_id,
        "stage": stage,
        "value_cents": value * 100,
        "probability": PROBABILITY[stage],
        "close_date": close_date,
        "position": 0,
        "furthest_stage": furthest,
        "lost_from_stage": lost_from,
        "closed_at": closed_at,
        "created_at": created,
        "updated_at": closed_at or created,
    }


def _deals(
    rng: random.Random,
    today: date,
    year_ago: date,
    contacts_by_org: dict[int, list[int]],
) -> list[dict]:
    plan = _deal_plan(rng, today)
    deal_names = DEAL_NAMES[:]
    rng.shuffle(deal_names)
    context = (today, year_ago, contacts_by_org)
    rows = []
    for index, (stage, extra) in enumerate(plan, start=1):
        deal = _deal(rng, index, stage, extra, context)
        rows.append({"id": index, "name": deal_names[index - 1], **deal})
    # Two probabilities set by hand.
    proposal = next(d for d in rows if d["stage"] == "proposal")
    proposal["probability"] = 40
    negotiation = next(d for d in rows if d["stage"] == "negotiation")
    negotiation["probability"] = 80
    _set_board_positions(rows)
    return rows


def _set_board_positions(deal_rows: list[dict]) -> None:
    """Open columns newest first, Won and Lost most recently closed first."""
    for stage in ("new", "qualified", "proposal", "negotiation", "won", "lost"):
        column = [d for d in deal_rows if d["stage"] == stage]
        if stage in OPEN_STAGES:
            column.sort(key=lambda d: (d["created_at"], d["id"]), reverse=True)
        else:
            column.sort(key=lambda d: (d["closed_at"], d["id"]), reverse=True)
        for place, deal in enumerate(column, start=1):
            deal["position"] = place * GAP


def _add_activity(
    activity_rows: list[dict],
    kind: str,
    description: str,
    occurred: datetime,
    contact_id=None,
    deal_id=None,
    follow_up: date | None = None,
    done: bool = False,
) -> None:
    activity_rows.append(
        {
            "id": len(activity_rows) + 1,
            "type": kind,
            "description": description,
            "occurred_at": occurred,
            "contact_id": contact_id,
            "deal_id": deal_id,
            "follow_up_date": follow_up,
            "follow_up_done": done,
            "created_at": occurred,
            "updated_at": occurred,
        }
    )


OPEN_ORDER = ["new", "qualified", "proposal", "negotiation"]


def _last_stage_change(
    rng: random.Random, deal: dict, today: date
) -> tuple[str, datetime]:
    """The stage a deal moved from last, and when."""
    stage = deal["stage"]
    if stage == "won":
        return "negotiation", deal["closed_at"]
    if stage == "lost":
        return deal["lost_from_stage"], deal["closed_at"]
    span = max(1, (min(today, deal["close_date"]) - deal["created_at"].date()).days)
    moved = _at(
        deal["created_at"].date() + timedelta(days=rng.randint(1, span)), 14, 10
    )
    return OPEN_ORDER[OPEN_ORDER.index(stage) - 1], min(moved, _at(today, 8, 40))


def _add_system_entries(
    rng: random.Random,
    activity_rows: list[dict],
    deal_rows: list[dict],
    contact_by_id: dict[int, dict],
    today: date,
) -> None:
    """Each deal's last stage change, and contacts who became customers."""
    made_customer: set[int] = set()
    for deal in deal_rows:
        stage = deal["stage"]
        if stage == "new":
            continue
        previous, moved = _last_stage_change(rng, deal, today)
        _add_activity(
            activity_rows,
            "system",
            f"Moved from {LABELS[previous]} to {LABELS[stage]}",
            moved,
            deal_id=deal["id"],
        )
        contact_id = deal["contact_id"]
        if stage == "won" and contact_id and contact_id not in made_customer:
            made_customer.add(contact_id)
            contact = contact_by_id[contact_id]
            old = contact["status"] if contact["status"] != "customer" else "qualified"
            contact["status"] = "customer"
            _add_activity(
                activity_rows,
                "system",
                f"Status changed from {STATUS_LABELS[old]} to Customer, after {deal['name']} was won",
                moved + timedelta(minutes=1),
                contact_id=contact_id,
            )


def _add_follow_ups(
    rng: random.Random,
    activity_rows: list[dict],
    deal_rows: list[dict],
    contacts_by_org: dict[int, list[int]],
    today: date,
) -> None:
    """Follow-ups in every state (R48): overdue, due today, coming up, later and done."""
    open_deals = [d for d in deal_rows if d["stage"] in OPEN_STAGES]
    follow_ups = (
        [("overdue", -d) for d in (1, 2, 3, 5, 9)]
        + [("today", 0)] * 3
        + [("upcoming", d) for d in (1, 2, 3, 5, 6, 7)]
        + [("later", d) for d in (10, 16, 24, 33)]
        + [("done", -d) for d in (2, 4, 6, 8, 11, 15, 19, 26, 34, 45)]
    )
    tasks = TASKS[:]
    rng.shuffle(tasks)
    for (state, offset), task in zip(follow_ups, tasks):
        deal = rng.choice(open_deals)
        contact_id = deal["contact_id"] or rng.choice(
            contacts_by_org.get(deal["organization_id"], [1])
        )
        due = today + timedelta(days=offset)
        logged_day = min(due, today) - timedelta(days=rng.randint(1, 6))
        _add_activity(
            activity_rows,
            rng.choice(["call", "email", "note"]),
            task,
            _at(logged_day, rng.randint(9, 16), rng.choice([0, 15, 30, 45])),
            contact_id=contact_id,
            deal_id=deal["id"],
            follow_up=due,
            done=state == "done",
        )


def _conversation_subject(
    rng: random.Random, deal_rows: list[dict], contact_rows: list[dict], today: date
) -> tuple[int | None, int | None, date, date, str]:
    """Who a conversation was with, the days it can fall between, and what it was about."""
    if rng.random() < 0.65:
        deal = rng.choice(deal_rows)
        contact_id = deal["contact_id"] if rng.random() < 0.75 else None
        end = min(today, deal["close_date"]) if deal["closed_at"] else today
        return contact_id, deal["id"], deal["created_at"].date(), end, deal["name"]
    contact = rng.choice(contact_rows)
    return contact["id"], None, contact["created_at"].date(), today, "the project"


def _add_conversations(
    rng: random.Random,
    activity_rows: list[dict],
    deal_rows: list[dict],
    contact_rows: list[dict],
    today: date,
) -> None:
    """Notes, calls and emails up to 200 activities in all."""
    contact_by_id = {c["id"]: c for c in contact_rows}
    templates = {"call": CALLS, "email": EMAILS, "note": NOTES}
    while len(activity_rows) < 200:
        kind = rng.choices(["call", "email", "note"], weights=[4, 4, 3])[0]
        contact_id, deal_id, start, end, deal_name = _conversation_subject(
            rng, deal_rows, contact_rows, today
        )
        # Most activity is recent, so the timelines and dashboard feel current.
        span = max(0, (end - start).days)
        back = (
            rng.randint(0, min(span, 14))
            if rng.random() < 0.45
            else rng.randint(0, span)
        )
        day = end - timedelta(days=back)
        hour = rng.randint(8, 9) if day == today else rng.randint(8, 17)
        first = (
            contact_by_id[contact_id]["name"].split()[0] if contact_id else "the team"
        )
        description = rng.choice(templates[kind]).format(deal=deal_name, first=first)
        _add_activity(
            activity_rows,
            kind,
            description,
            _at(day, hour, rng.choice([0, 10, 20, 30, 40, 50])),
            contact_id=contact_id,
            deal_id=deal_id,
        )


def _continue_ids(conn: Connection, table: Table) -> None:
    """On Postgres, the sample rows have their own IDs, so move the counter past them."""
    sequence = func.pg_get_serial_sequence(table.name, "id")
    conn.execute(
        select(func.setval(sequence, select(func.max(table.c.id)).scalar_subquery()))
    )


def load_sample_data(conn: Connection, today: date) -> None:
    """Insert the sample data into empty tables.

    The rows have no `created_by` or `updated_by`: sample data has no person (R72).
    """
    rows = build(today)
    for table in (organizations, contacts, deals, activities):
        conn.execute(insert(table), rows[table.name])
        if conn.dialect.name == "postgresql":
            _continue_ids(conn, table)


def reset(engine: Engine, today: date | None = None) -> None:
    """Empty the database and load the sample data again."""
    reset_schema(engine)
    directory.clear()  # the users table was emptied with the rest
    with engine.begin() as conn:
        load_sample_data(conn, today or clock.today())


def confirmed(engine: Engine, answer: str | None = None) -> bool:
    """A SQLite file is reset without asking; Postgres only after `yes` (R4)."""
    if engine.dialect.name != "postgresql":
        return True
    if answer is None:
        answer = input(
            f"This empties the database at {engine.url.host} and loads the sample "
            "data. Type yes to go on: "
        )
    return answer.strip().lower() == "yes"


def main() -> None:
    config.check_settings()
    engine = connect(config.database_url())
    if not confirmed(engine):
        print("Nothing was changed.")
        engine.dispose()
        return
    reset(engine)
    engine.dispose()
    print("Loaded the sample data.")


if __name__ == "__main__":
    main()
