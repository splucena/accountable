"""SQL functions that behave the same on SQLite and Postgres."""

from sqlalchemy import String
from sqlalchemy.ext.compiler import compiles
from sqlalchemy.sql.expression import FunctionElement

SQLITE_NAME = "accountable_lower"


def lower_text(value: str | None) -> str | None:
    """Case-fold with Unicode rules, so "JOSÉ" becomes "josé" (R59)."""
    return value.lower() if value is not None else None


class unicode_lower(FunctionElement):
    """`lower(column)` on Postgres, which handles accents; a Python function on SQLite."""

    type = String()
    name = "unicode_lower"
    inherit_cache = True


@compiles(unicode_lower)
def _compile_default(element, compiler, **kw) -> str:
    return f"lower({compiler.process(element.clauses, **kw)})"


@compiles(unicode_lower, "sqlite")
def _compile_sqlite(element, compiler, **kw) -> str:
    return f"{SQLITE_NAME}({compiler.process(element.clauses, **kw)})"
