"""People are added the first time they appear, and the directory turns IDs into emails (R56)."""

from sqlalchemy import delete, func, select

from backend.db import engine as db_engine
from backend.db import users as user_queries
from backend.db.schema import users
from backend.db.users import Person, directory

JANE = Person(id="11111111-aaaa-4000-8000-000000000001", email="jane@example.com")


def rows(engine) -> list[tuple[str, str]]:
    with engine.connect() as conn:
        return [
            (r.id, r.email) for r in conn.execute(select(users.c.id, users.c.email))
        ]


def test_a_person_is_added_on_first_sight(engine):
    directory.remember(JANE)
    assert rows(engine) == [(JANE.id, JANE.email)]
    assert directory.email_for(JANE.id) == "jane@example.com"


def test_seeing_them_again_adds_nothing(engine):
    directory.remember(JANE)
    directory.remember(JANE)
    with engine.connect() as conn:
        assert conn.execute(select(func.count()).select_from(users)).scalar_one() == 1


def test_a_changed_email_is_updated(engine):
    directory.remember(JANE)
    directory.remember(Person(id=JANE.id, email="jane.doe@example.com"))
    assert rows(engine) == [(JANE.id, "jane.doe@example.com")]
    assert directory.email_for(JANE.id) == "jane.doe@example.com"


def test_a_person_is_added_again_after_another_process_empties_the_table(engine):
    directory.remember(JANE)
    with engine.begin() as conn:  # as `npm run seed` would, without clearing the cache
        conn.execute(delete(users))
    directory.remember(JANE)
    assert rows(engine) == [(JANE.id, JANE.email)]


def test_the_directory_reloads_for_an_id_it_does_not_know(engine):
    assert directory.email_for("someone-else") is None
    with engine.begin() as conn:
        user_queries.add_person(
            conn, Person(id="someone-else", email="else@example.com")
        )
    assert directory.email_for("someone-else") == "else@example.com"


def test_sample_data_resolves_to_none(engine):
    assert directory.email_for(None) is None


def test_setting_a_new_engine_clears_the_directory(engine, tmp_path):
    directory.remember(JANE)
    other, _ = db_engine.open_database(tmp_path / "other.db")
    db_engine.set_engine(other)
    assert directory.email_for(JANE.id) is None
    db_engine.set_engine(engine)
    other.dispose()
