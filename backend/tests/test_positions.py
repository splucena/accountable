"""Board positions (R33, R34)."""

import pytest

from backend.db import deals as deal_queries
from backend.services import deals as deal_service
from backend.services.positions import GAP, PlacementError, position_between, renumbered


def column(make, stage):
    return [card_id for card_id, _ in make.run(deal_queries.column_cards, stage)]


def move(make, deal_id, stage, before_id=None, after_id=None):
    make.run(deal_service.move_deal, deal_id, stage, before_id, after_id)


@pytest.fixture
def board(make):
    """New: a, b, c from top to bottom. Qualified: x, y."""
    org = make.org()
    c = make.deal("C", "new", org_id=org)
    b = make.deal("B", "new", org_id=org)
    a = make.deal("A", "new", org_id=org)
    y = make.deal("Y", "qualified", org_id=org)
    x = make.deal("X", "qualified", org_id=org)
    return {"a": a, "b": b, "c": c, "x": x, "y": y}


def test_position_between():
    assert position_between(None, None) == GAP
    assert position_between(None, 1000) == 0
    assert position_between(1000, None) == 2000
    assert position_between(1000, 2000) == 1500
    assert position_between(1000, 1001) is None
    assert renumbered([7, 3, 9]) == {7: 1000, 3: 2000, 9: 3000}


def test_new_deals_go_to_the_top(make, board):
    assert column(make, "new") == [board["a"], board["b"], board["c"]]
    d = make.deal("D", "new")
    assert column(make, "new")[0] == d


def test_drop_at_top_middle_and_bottom_of_another_column(make, board):
    move(make, board["a"], "qualified", after_id=board["x"])  # top
    assert column(make, "qualified") == [board["a"], board["x"], board["y"]]
    move(
        make, board["b"], "qualified", before_id=board["x"], after_id=board["y"]
    )  # middle
    assert column(make, "qualified") == [board["a"], board["x"], board["b"], board["y"]]
    move(make, board["c"], "qualified", before_id=board["y"])  # bottom
    assert column(make, "qualified") == [
        board["a"],
        board["x"],
        board["b"],
        board["y"],
        board["c"],
    ]
    assert column(make, "new") == []


def test_drop_into_an_empty_column(make, board):
    move(make, board["a"], "proposal")
    assert column(make, "proposal") == [board["a"]]


def test_move_down_and_up_within_a_column(make, board):
    a, b, c = board["a"], board["b"], board["c"]
    move(make, a, "new", before_id=c)  # a to the bottom
    assert column(make, "new") == [b, c, a]
    move(make, a, "new", before_id=b, after_id=c)  # a up one
    assert column(make, "new") == [b, a, c]
    move(make, c, "new", after_id=b)  # c to the top
    assert column(make, "new") == [c, b, a]


def test_renumbers_when_there_is_no_gap(make, board):
    a, b, c = board["a"], board["b"], board["c"]
    make.run(deal_queries.set_position, a, 10)
    make.run(deal_queries.set_position, b, 11)
    make.run(deal_queries.set_position, c, 12)
    x = board["x"]
    move(make, x, "new", before_id=a, after_id=b)
    assert column(make, "new") == [a, x, b, c]
    positions = [p for _, p in make.run(deal_queries.column_cards, "new")]
    assert positions == sorted(set(positions))


def test_many_drops_in_the_same_place_keep_the_order(make, board):
    a, b = board["a"], board["b"]
    for i in range(15):
        new_id = make.deal(f"N{i}", "qualified")
        move(make, new_id, "new", before_id=a, after_id=column(make, "new")[1])
        assert column(make, "new")[1] == new_id
    assert column(make, "new")[0] == a
    assert column(make, "new")[-2:] == [b, board["c"]]


def test_neighbour_from_another_column_is_refused(make, board):
    with pytest.raises(PlacementError):
        move(make, board["a"], "qualified", before_id=board["b"])
