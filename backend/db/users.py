"""The people who have made a request, and the directory that turns IDs into emails (R56)."""

from dataclasses import dataclass
from threading import Lock

from sqlalchemy import Connection, insert, select, update
from sqlalchemy.exc import IntegrityError

from backend import clock
from backend.db.schema import users


@dataclass(frozen=True)
class Person:
    id: str
    email: str


def add_person(conn: Connection, person: Person) -> None:
    moment = clock.now()
    conn.execute(
        insert(users).values(
            id=person.id, email=person.email, created_at=moment, updated_at=moment
        )
    )


def change_email(conn: Connection, person: Person) -> None:
    conn.execute(
        update(users)
        .where(users.c.id == person.id)
        .values(email=person.email, updated_at=clock.now())
    )


def stored_email(conn: Connection, user_id: str) -> str | None:
    return conn.execute(
        select(users.c.email).where(users.c.id == user_id)
    ).scalar_one_or_none()


def all_emails(conn: Connection) -> dict[str, str]:
    return {
        row.id: row.email for row in conn.execute(select(users.c.id, users.c.email))
    }


class Directory:
    """An in-memory map of user ID to email.

    It reloads when it meets an ID it doesn't know, and `remember` adds a person's
    row when it's missing and updates it when their email changes.
    """

    def __init__(self) -> None:
        self._emails: dict[str, str] = {}
        self._lock = Lock()

    def clear(self) -> None:
        with self._lock:
            self._emails = {}

    def email_for(self, user_id: str | None) -> str | None:
        if user_id is None:
            return None
        if user_id not in self._emails:
            self._reload()
        return self._emails.get(user_id)

    def _reload(self) -> None:
        from backend.db.engine import get_engine

        with get_engine().connect() as conn:
            loaded = all_emails(conn)
        with self._lock:
            self._emails = loaded

    def remember(self, person: Person) -> None:
        """Make sure the person has a row, so their ID can be stamped on records.

        The row is looked up every time rather than trusted from memory: another
        process (`npm run seed`) can empty the table while this one runs.
        """
        from backend.db.engine import get_engine

        with get_engine().begin() as conn:
            stored = stored_email(conn, person.id)
            if stored is None:
                try:
                    with conn.begin_nested():
                        add_person(conn, person)
                except IntegrityError:  # another request added them a moment ago
                    change_email(conn, person)
            elif stored != person.email:
                change_email(conn, person)
        with self._lock:
            self._emails[person.id] = person.email


directory = Directory()
