"""Small versioned migrations for tables that need an upgrade and a downgrade path.

Most tables are still made by Base.metadata.create_all at start-up. Tables named in
MIGRATION_TABLES are left out of create_all and made here instead, so each one has a
recorded version and a way back. Applied versions live in the schema_migrations table.

    python -m app.migrations status
    python -m app.migrations upgrade
    python -m app.migrations downgrade 0001_study_minutes --yes   # drops the study timer table and everything added after it

Steps only add: a new table, or a new empty column on an old one. Undoing a step drops what it added.
"""

import argparse
import sys
from collections.abc import Callable
from dataclasses import dataclass

from sqlalchemy import Column, DateTime, Engine, MetaData, String, Table, inspect, select, text
from sqlalchemy.exc import IntegrityError

from app.models import LessonKnown, StudentBoard, StudyMinute, utcnow


@dataclass(frozen=True)
class Migration:
    version: str
    upgrade: Callable[[Engine], None]
    downgrade: Callable[[Engine], None]
    tables: tuple[str, ...]


_meta = MetaData()
schema_migrations = Table(
    "schema_migrations", _meta,
    Column("version", String(64), primary_key=True),
    Column("applied_at", DateTime, nullable=False),
)


def _up_0001(engine: Engine) -> None:
    StudyMinute.__table__.create(engine, checkfirst=True)


def _down_0001(engine: Engine) -> None:
    StudyMinute.__table__.drop(engine, checkfirst=True)


def _up_0002(engine: Engine) -> None:
    LessonKnown.__table__.create(engine, checkfirst=True)


def _down_0002(engine: Engine) -> None:
    LessonKnown.__table__.drop(engine, checkfirst=True)


def _up_0003(engine: Engine) -> None:
    StudentBoard.__table__.create(engine, checkfirst=True)


def _down_0003(engine: Engine) -> None:
    StudentBoard.__table__.drop(engine, checkfirst=True)


def _up_0004(engine: Engine) -> None:
    # A new database already has the column from create_all; an old one gets it here.
    inspector = inspect(engine)
    if not inspector.has_table("local_account"):
        return
    has_column = any(c["name"] == "google_sub" for c in inspector.get_columns("local_account"))
    with engine.begin() as conn:
        if not has_column:
            conn.execute(text("ALTER TABLE local_account ADD COLUMN google_sub VARCHAR(255)"))
        conn.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS ix_local_account_google_sub ON local_account (google_sub)"))


def _down_0004(engine: Engine) -> None:
    inspector = inspect(engine)
    if not inspector.has_table("local_account"):
        return
    if any(c["name"] == "google_sub" for c in inspector.get_columns("local_account")):
        with engine.begin() as conn:
            conn.execute(text("DROP INDEX IF EXISTS ix_local_account_google_sub"))
            conn.execute(text("ALTER TABLE local_account DROP COLUMN google_sub"))


MIGRATIONS: tuple[Migration, ...] = (
    Migration("0001_study_minutes", _up_0001, _down_0001, ("study_minutes",)),
    Migration("0002_lesson_known", _up_0002, _down_0002, ("lesson_known",)),
    Migration("0003_student_boards", _up_0003, _down_0003, ("student_boards",)),
    Migration("0004_google_sub", _up_0004, _down_0004, ()),
)
MIGRATION_TABLES = frozenset(t for m in MIGRATIONS for t in m.tables)


def applied_versions(engine: Engine) -> set[str]:
    if not inspect(engine).has_table("schema_migrations"):
        return set()
    with engine.connect() as conn:
        return set(conn.scalars(select(schema_migrations.c.version)))


def upgrade(engine: Engine) -> list[str]:
    """Apply every pending migration in order. Safe to run on every start-up."""
    _meta.create_all(engine)
    done = applied_versions(engine)
    ran = []
    for m in MIGRATIONS:
        if m.version in done:
            continue
        m.upgrade(engine)
        try:
            with engine.begin() as conn:
                conn.execute(schema_migrations.insert().values(version=m.version, applied_at=utcnow()))
        except IntegrityError:
            continue  # another instance starting at the same moment recorded it first
        ran.append(m.version)
    return ran


def downgrade(engine: Engine, version: str) -> list[str]:
    """Undo `version` and every migration after it, newest first."""
    versions = [m.version for m in MIGRATIONS]
    if version not in versions:
        raise ValueError(f"unknown migration {version!r}")
    done = applied_versions(engine)
    undone = []
    for m in reversed(MIGRATIONS[versions.index(version):]):
        if m.version not in done:
            continue
        m.downgrade(engine)
        with engine.begin() as conn:
            conn.execute(schema_migrations.delete().where(schema_migrations.c.version == m.version))
        undone.append(m.version)
    return undone


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="python -m app.migrations")
    sub = parser.add_subparsers(dest="cmd", required=True)
    sub.add_parser("status")
    sub.add_parser("upgrade")
    down = sub.add_parser("downgrade")
    down.add_argument("version")
    down.add_argument("--yes", action="store_true", help="confirm: this drops the tables and columns the migration made")
    args = parser.parse_args(argv)

    from app.db import engine

    if args.cmd == "status":
        done = applied_versions(engine)
        for m in MIGRATIONS:
            print(f"{'applied' if m.version in done else 'pending'}  {m.version}")
    elif args.cmd == "upgrade":
        print("applied:", ", ".join(upgrade(engine)) or "nothing pending")
    else:
        if not args.yes:
            tables = sorted({t for m in MIGRATIONS for t in m.tables})
            print(f"Refusing: downgrade drops {tables} and the saved Google sign-in ids, with their data. Back up first, then add --yes.", file=sys.stderr)
            return 2
        print("undone:", ", ".join(downgrade(engine, args.version)) or "nothing to undo")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
