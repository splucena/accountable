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


def all_emails(conn: Connection) -> dict[str, str]:
    return {
        row.id: row.email for row in conn.execute(select(users.c.id, users.c.email))
    }


class Directory:
    """An in-memory map of user ID to email.

    It reloads when it meets an ID it doesn't know, and `remember` adds a person
    the first time they appear or when their email changes.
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
        if self._emails.get(person.id) == person.email:
            return
        from backend.db.engine import get_engine

        with get_engine().begin() as conn:
            known = all_emails(conn)
            if person.id not in known:
                try:
                    with conn.begin_nested():
                        add_person(conn, person)
                except IntegrityError:  # another request added them a moment ago
                    change_email(conn, person)
            elif known[person.id] != person.email:
                change_email(conn, person)
        with self._lock:
            self._emails[person.id] = person.email


directory = Directory()
