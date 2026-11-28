"""Board positions: gap-spaced integers, smallest at the top of a column.

A dropped card takes a position halfway between its new neighbours. When there's
no gap left, the column is renumbered in the same transaction. The client sends
the cards either side of the drop, never raw positions.
"""

from sqlalchemy import Connection

from backend.db import deals as deal_queries

GAP = 1000


class PlacementError(ValueError):
    """The cards named either side of a drop aren't in the target column."""


def position_between(above: int | None, below: int | None) -> int | None:
    """A position between two neighbours, or None when there's no gap left."""
    if above is None:
        return GAP if below is None else below - GAP
    if below is None:
        return above + GAP
    if below - above >= 2:
        return (above + below) // 2
    return None


def renumbered(card_ids: list[int]) -> dict[int, int]:
    """Evenly spaced positions for cards in the order given."""
    return {card_id: (index + 1) * GAP for index, card_id in enumerate(card_ids)}


def top_position(conn: Connection, stage: str, exclude_id: int | None = None) -> int:
    """The position for a card added at the top of a column (R34)."""
    smallest = deal_queries.min_position(conn, stage, exclude_id)
    return GAP if smallest is None else smallest - GAP


def _insert_index(
    cards: list[tuple[int, int]], before_id: int | None, after_id: int | None
) -> int:
    ids = [card_id for card_id, _ in cards]
    for named in (before_id, after_id):
        if named is not None and named not in ids:
            raise PlacementError("That card isn't in this column")
    if before_id is not None:
        return ids.index(before_id) + 1
    if after_id is not None:
        return ids.index(after_id)
    return 0


def place(
    conn: Connection,
    deal_id: int,
    stage: str,
    before_id: int | None,
    after_id: int | None,
) -> int:
    """Put a deal in `stage` just below `before_id` (or just above `after_id`).

    With neither, the deal goes to the top. Returns the new position.
    """
    cards = deal_queries.column_cards(conn, stage, exclude_id=deal_id)
    index = _insert_index(cards, before_id, after_id)

    def neighbours() -> tuple[int | None, int | None]:
        above = cards[index - 1][1] if index > 0 else None
        below = cards[index][1] if index < len(cards) else None
        return above, below

    position = position_between(*neighbours())
    if position is None:
        for card_id, new_position in renumbered(
            [card_id for card_id, _ in cards]
        ).items():
            deal_queries.set_position(conn, card_id, new_position)
        cards = deal_queries.column_cards(conn, stage, exclude_id=deal_id)
        position = position_between(*neighbours())
        assert position is not None  # renumbering leaves a gap between every card
    deal_queries.set_position(conn, deal_id, position)
    return position
