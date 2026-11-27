"""The six pipeline stages: their order, labels, probabilities and colors.

This is the one source of truth for stages in the backend. The frontend's
`lib/stages.ts` mirrors it.
"""

STAGES = ("new", "qualified", "proposal", "negotiation", "won", "lost")
OPEN_STAGES = ("new", "qualified", "proposal", "negotiation")
CLOSED_STAGES = ("won", "lost")

# The stages a deal can reach, in order, for the funnel. Lost is never "reached".
FUNNEL_STAGES = ("new", "qualified", "proposal", "negotiation", "won")

LABELS = {
    "new": "New",
    "qualified": "Qualified",
    "proposal": "Proposal",
    "negotiation": "Negotiation",
    "won": "Won",
    "lost": "Lost",
}

PROBABILITY = {
    "new": 10,
    "qualified": 25,
    "proposal": 50,
    "negotiation": 75,
    "won": 100,
    "lost": 0,
}

# Brand color names (Decision 4).
COLORS = {
    "new": "sea-green",
    "qualified": "marigold",
    "proposal": "coral",
    "negotiation": "cerulean",
    "won": "midnight",
    "lost": "slate",
}

CONTACT_STATUSES = ("lead", "qualified", "customer")
STATUS_LABELS = {"lead": "Lead", "qualified": "Qualified", "customer": "Customer"}

ACTIVITY_TYPES = ("note", "call", "email", "system")
USER_ACTIVITY_TYPES = ("note", "call", "email")


def is_open(stage: str) -> bool:
    return stage in OPEN_STAGES


def is_closed(stage: str) -> bool:
    return stage in CLOSED_STAGES


def funnel_rank(stage: str) -> int:
    """Position in the funnel, New 0 to Won 4. Lost has no rank (-1)."""
    return FUNNEL_STAGES.index(stage) if stage in FUNNEL_STAGES else -1


def label(stage: str) -> str:
    return LABELS[stage]
