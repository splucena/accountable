"""The board (R32 to R37)."""

from datetime import timedelta

from backend.tests.conftest import TODAY


def board(client, **params):
    response = client.get("/api/pipeline", params=params)
    assert response.status_code == 200
    return response.json()


def column(data, stage):
    return next(c for c in data["columns"] if c["stage"] == stage)


def card_names(data, stage):
    return [card["name"] for card in column(data, stage)["cards"]]


def test_six_columns_in_order(client):
    assert [c["stage"] for c in board(client)["columns"]] == [
        "new",
        "qualified",
        "proposal",
        "negotiation",
        "won",
        "lost",
    ]
    assert [c["label"] for c in board(client)["columns"]] == [
        "New",
        "Qualified",
        "Proposal",
        "Negotiation",
        "Won",
        "Lost",
    ]


def test_column_totals_and_open_only_board_totals(client, make):
    org = make.org()
    make.deal("A", "new", 10_000, org_id=org)
    make.deal("B", "new", 5_000, org_id=org, probability=20)
    make.deal(
        "C", "negotiation", 40_000, org_id=org, close_date=TODAY - timedelta(days=1)
    )
    make.deal("W", "won", 70_000, org_id=org)
    make.deal("L", "lost", 30_000, org_id=org)
    data = board(client)
    assert {k: column(data, "new")[k] for k in ("count", "value", "expected")} == {
        "count": 2,
        "value": 15000,
        "expected": 2000,
    }
    assert (
        column(data, "won")["value"] == 70000
        and column(data, "won")["expected"] == 70000
    )
    assert column(data, "lost")["count"] == 1 and column(data, "lost")["expected"] == 0
    assert data["open"] == {
        "count": 3,
        "value": 55000,
        "expected": 32000,
        "late_count": 1,
    }


def test_cards_carry_what_the_card_shows(client, make):
    org = make.org("Halvorsen Logistics")
    contact = make.contact("Priya Raman")
    make.deal(
        "Route planning",
        "negotiation",
        39_500,
        org_id=org,
        contact_id=contact,
        close_date=TODAY - timedelta(days=2),
    )
    card = column(board(client), "negotiation")["cards"][0]
    assert card["name"] == "Route planning"
    assert card["organization"]["name"] == "Halvorsen Logistics"
    assert card["contact_initials"] == "PR"
    assert card["value"] == 39500 and card["probability"] == 75
    assert card["is_late"] is True


def test_won_and_lost_show_fifty_most_recently_closed(client, make):
    org = make.org()
    for i in range(55):
        deal = make.deal(f"Won {i:02d}", "negotiation", 1_000, org_id=org)
        client.post(f"/api/deals/{deal}/move", json={"stage": "won"})
    data = board(client)
    won = column(data, "won")
    assert won["count"] == 55 and won["value"] == 55000
    assert len(won["cards"]) == 50 and won["has_more"] is True
    # Each new win went to the top, so the five oldest are the ones left out.
    assert set(card_names(data, "won")) == {f"Won {i:02d}" for i in range(5, 55)}
    everything = column(board(client, all="true"), "won")
    assert len(everything["cards"]) == 55 and everything["has_more"] is False
    assert column(data, "new")["has_more"] is False


def test_move_changes_stage_probability_and_place(client, make):
    org = make.org()
    x = make.deal("X", "qualified", org_id=org)
    y = make.deal("Y", "qualified", org_id=org)  # Y is on top
    a = make.deal("A", "new", org_id=org)
    moved = client.post(
        f"/api/deals/{a}/move",
        json={"stage": "qualified", "before_id": y, "after_id": x},
    )
    assert moved.status_code == 200
    assert moved.json()["stage"] == "qualified" and moved.json()["probability"] == 25
    data = board(client)
    assert card_names(data, "qualified") == ["Y", "A", "X"]
    assert card_names(data, "new") == []
    assert (
        client.get(f"/api/deals/{a}").json()["timeline"][0]["description"]
        == "Moved from New to Qualified"
    )


def test_move_within_a_column_keeps_the_probability(client, make):
    org = make.org()
    bottom = make.deal("Bottom", "proposal", org_id=org, probability=40)
    top = make.deal("Top", "proposal", org_id=org)
    client.post(
        f"/api/deals/{bottom}/move", json={"stage": "proposal", "after_id": top}
    )
    data = board(client)
    assert card_names(data, "proposal") == ["Bottom", "Top"]
    assert column(data, "proposal")["cards"][0]["probability"] == 40


def test_move_with_a_stale_neighbour_is_refused_and_changes_nothing(client, make):
    org = make.org()
    a = make.deal("A", "new", org_id=org)
    b = make.deal("B", "qualified", org_id=org)
    response = client.post(
        f"/api/deals/{a}/move", json={"stage": "proposal", "before_id": b}
    )
    assert response.status_code == 409
    assert client.get(f"/api/deals/{a}").json()["stage"] == "new"
    assert client.get(f"/api/deals/{a}").json()["timeline"] == []


def test_add_deal_in_a_column_starts_at_that_stage_on_top(client, make):
    org = make.org()
    make.deal("Older", "proposal", org_id=org)
    body = {
        "name": "Newest",
        "organization_id": org,
        "stage": "proposal",
        "value": 5000,
        "close_date": "2027-01-15",
    }
    assert client.post("/api/deals", json=body).json()["stage"] == "proposal"
    assert card_names(board(client), "proposal") == ["Newest", "Older"]
