"""Alembic's environment. The caller hands in a connection, so there is no config file."""

from alembic import context

from backend.db.schema import metadata


def _note_applied(ctx, step, heads, run_args) -> None:
    context.config.attributes["applied"].append(step.up_revision_id)


connection = context.config.attributes["connection"]
context.configure(
    connection=connection,
    target_metadata=metadata,
    on_version_apply=_note_applied,
)
with context.begin_transaction():
    context.run_migrations()
