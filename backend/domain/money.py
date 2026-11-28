"""Money is stored as whole cents, so sums never pick up rounding errors."""

from decimal import ROUND_HALF_UP, Decimal


def to_cents(dollars: float | str | Decimal) -> int:
    return int(
        (Decimal(str(dollars)) * 100).quantize(Decimal(1), rounding=ROUND_HALF_UP)
    )


def to_dollars(cents: int) -> float:
    """Dollars for the API. Whole dollars come back as whole numbers."""
    value = Decimal(cents) / 100
    return int(value) if value == value.to_integral_value() else float(value)


def expected_cents(value_cents: int, probability: int) -> int:
    """Value times probability, rounded to the cent."""
    return int(
        (Decimal(value_cents) * probability / 100).quantize(
            Decimal(1), rounding=ROUND_HALF_UP
        )
    )
