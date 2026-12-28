from datetime import UTC, datetime

from sqlalchemy import JSON, Boolean, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base


def utcnow() -> datetime:
    """Naive UTC timestamp (SQLite has no timezone support, so we store naive UTC everywhere)."""
    return datetime.now(UTC).replace(tzinfo=None)


class LocalAccount(Base):
    """A local student account for an offline/local installation (up to 10 per workstation)."""

    __tablename__ = "local_account"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    username: Mapped[str] = mapped_column(String(32), unique=True)
    # Google's permanent id for the person. Google sign-in finds an account only by this, never by name or email.
    google_sub: Mapped[str | None] = mapped_column(String(255), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(256))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


class LocalSession(Base):
    __tablename__ = "local_sessions"

    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[str] = mapped_column(String(64), ForeignKey("local_account.id"))
    expires_at: Mapped[datetime] = mapped_column(DateTime)


class World(Base):
    __tablename__ = "worlds"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    slug: Mapped[str] = mapped_column(String(64), unique=True)
    citadel_id: Mapped[str] = mapped_column(String(32), default="dsa")
    status: Mapped[str] = mapped_column(String(32), default="live")
    name: Mapped[str] = mapped_column(String(128))
    tagline: Mapped[str] = mapped_column(Text, default="")
    core_idea: Mapped[str] = mapped_column(Text, default="")
    triggers: Mapped[list] = mapped_column(JSON, default=list)

    questions: Mapped[list["Question"]] = relationship(
        back_populates="world", order_by="Question.position"
    )


class Question(Base):
    __tablename__ = "questions"

    slug: Mapped[str] = mapped_column(String(128), primary_key=True)
    lc: Mapped[int] = mapped_column(Integer, index=True)
    title: Mapped[str] = mapped_column(String(256))
    difficulty: Mapped[str] = mapped_column(String(16))
    world_id: Mapped[int] = mapped_column(ForeignKey("worlds.id"))
    position: Mapped[int] = mapped_column(Integer)
    citadel_id: Mapped[str] = mapped_column(String(32), default="dsa")
    brick_layer: Mapped[int] = mapped_column(Integer, default=1)
    runner_type: Mapped[str] = mapped_column(String(32), default="python_trace")
    visualizer: Mapped[str] = mapped_column(String(32))
    patterns: Mapped[list] = mapped_column(JSON, default=list)
    # Deep content (statement, drills, tests, hints, ...). Null until the world is seeded.
    content: Mapped[dict | None] = mapped_column(JSON, nullable=True)

    world: Mapped[World] = relationship(back_populates="questions")


class LearningModule(Base):
    """A teaching unit, independent of the coding-challenge world model."""

    __tablename__ = "learning_modules"

    id: Mapped[str] = mapped_column(String(96), primary_key=True)
    citadel_id: Mapped[str] = mapped_column(String(32), index=True)
    title: Mapped[str] = mapped_column(String(160))
    summary: Mapped[str] = mapped_column(Text, default="")
    position: Mapped[int] = mapped_column(Integer)
    cue_card: Mapped[dict] = mapped_column(JSON, default=dict)

    lessons: Mapped[list["Lesson"]] = relationship(back_populates="module", order_by="Lesson.position")


class Lesson(Base):
    __tablename__ = "lessons"

    id: Mapped[str] = mapped_column(String(128), primary_key=True)
    module_id: Mapped[str] = mapped_column(ForeignKey("learning_modules.id"), index=True)
    title: Mapped[str] = mapped_column(String(160))
    summary: Mapped[str] = mapped_column(Text, default="")
    position: Mapped[int] = mapped_column(Integer)
    content: Mapped[dict] = mapped_column(JSON)

    module: Mapped[LearningModule] = relationship(back_populates="lessons")


class LessonPrerequisite(Base):
    __tablename__ = "lesson_prerequisites"

    lesson_id: Mapped[str] = mapped_column(ForeignKey("lessons.id"), primary_key=True)
    prerequisite_id: Mapped[str] = mapped_column(ForeignKey("lessons.id"), primary_key=True)


class ChallengePrerequisite(Base):
    __tablename__ = "challenge_prerequisites"

    question_slug: Mapped[str] = mapped_column(ForeignKey("questions.slug"), primary_key=True)
    lesson_id: Mapped[str] = mapped_column(ForeignKey("lessons.id"), primary_key=True)


class LessonProgress(Base):
    __tablename__ = "student_lesson_progress"

    user_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    lesson_id: Mapped[str] = mapped_column(ForeignKey("lessons.id"), primary_key=True)
    passed_checks: Mapped[list] = mapped_column(JSON, default=list)
    mastered: Mapped[bool] = mapped_column(Boolean, default=False)
    mastered_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)


class LessonKnown(Base):
    """A lesson the learner said they already know ("I know this" on a question's lesson card).

    Kept apart from LessonProgress: it hides the card and the list prompts but never counts as
    mastered, so progress stays honest. Created by migration 0002 (app/migrations.py), not create_all.
    """
    __tablename__ = "lesson_known"

    user_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    lesson_id: Mapped[str] = mapped_column(String(128), primary_key=True)
    marked_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


class StudentBoard(Base):
    """The learner's drawing for one design question ("Draw it yourself").

    `first_scene` is the drawing at the moment the answer was first opened, and is never replaced.
    Not a lesson: a finished board never counts as progress. Created by migration 0003 (app/migrations.py).
    """
    __tablename__ = "student_boards"

    user_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    board_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    scene: Mapped[list | None] = mapped_column(JSON(none_as_null=True), nullable=True)  # Excalidraw elements
    first_scene: Mapped[list | None] = mapped_column(JSON(none_as_null=True), nullable=True)
    points: Mapped[list] = mapped_column(JSON, default=list)  # which of the 8 points the learner ticked
    opened_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)  # when the answer was first opened
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow)


class Progress(Base):
    __tablename__ = "student_progress"

    user_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    question_slug: Mapped[str] = mapped_column(ForeignKey("questions.slug"), primary_key=True)
    concept_done: Mapped[bool] = mapped_column(Boolean, default=False)
    quiz_passed: Mapped[bool] = mapped_column(Boolean, default=False)
    drills_passed: Mapped[list] = mapped_column(JSON, default=list)
    solved: Mapped[bool] = mapped_column(Boolean, default=False)
    studied_solution: Mapped[bool] = mapped_column(Boolean, default=False)
    solved_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    attempts: Mapped[int] = mapped_column(Integer, default=0)
    hints_used: Mapped[int] = mapped_column(Integer, default=0)
    confidence: Mapped[int | None] = mapped_column(Integer, nullable=True)
    first_try_pass: Mapped[bool | None] = mapped_column(Boolean, nullable=True, default=None)
    time_spent_seconds: Mapped[int | None] = mapped_column(Integer, nullable=True, default=None)
    review_count: Mapped[int] = mapped_column(Integer, default=0)
    last_practiced_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    next_review_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow)


class PitchNote(Base):
    __tablename__ = "student_pitch_notes"

    user_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    question_slug: Mapped[str] = mapped_column(ForeignKey("questions.slug"), primary_key=True)
    brute_force: Mapped[str] = mapped_column(Text, default="")
    trigger: Mapped[str] = mapped_column(Text, default="")
    intuition: Mapped[str] = mapped_column(Text, default="")
    complexity: Mapped[str] = mapped_column(Text, default="")
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow)


class Draft(Base):
    """Latest code the user typed for a target ('main' or 'drill:<n>')."""

    __tablename__ = "student_drafts"

    user_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    question_slug: Mapped[str] = mapped_column(ForeignKey("questions.slug"), primary_key=True)
    target: Mapped[str] = mapped_column(String(32), primary_key=True)
    language: Mapped[str] = mapped_column(String(16), default="python")
    code: Mapped[str] = mapped_column(Text, default="")
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow)


class Submission(Base):
    __tablename__ = "student_submissions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[str] = mapped_column(String(64), index=True)
    question_slug: Mapped[str] = mapped_column(ForeignKey("questions.slug"), index=True)
    target: Mapped[str] = mapped_column(String(32))
    language: Mapped[str] = mapped_column(String(16), default="python")
    code: Mapped[str] = mapped_column(Text)
    passed: Mapped[bool] = mapped_column(Boolean)
    passed_count: Mapped[int] = mapped_column(Integer)
    total_count: Mapped[int] = mapped_column(Integer)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


class SystemDesignCompletion(Base):
    __tablename__ = "student_system_design_completion"

    user_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    assignment_id: Mapped[str] = mapped_column(String(128), primary_key=True)
    completed_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


class PrepChoice(Base):
    """The interview set a learner is working on, per track. Switching sets changes set_id only."""
    __tablename__ = "student_prep_choice"

    user_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    track: Mapped[str] = mapped_column(String(32), primary_key=True)
    set_id: Mapped[str] = mapped_column(String(32))
    interview_window: Mapped[str] = mapped_column(String(8), default="none")   # 1w | 2w | 1m | 3m | none
    hours_per_day: Mapped[int | None] = mapped_column(Integer, nullable=True)
    hide_hints: Mapped[bool] = mapped_column(Boolean, default=True)
    started_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow)


class InterviewOutcome(Base):
    """One answer per completed set to "Had an interview yet? How did it go?" (owner change 8)."""
    __tablename__ = "student_interview_outcome"

    user_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    track: Mapped[str] = mapped_column(String(32), primary_key=True)
    set_id: Mapped[str] = mapped_column(String(32), primary_key=True)
    had_interview: Mapped[str] = mapped_column(String(8))        # yes | not_yet | skip
    result: Mapped[str | None] = mapped_column(String(16), nullable=True)  # offer | next_round | rejected | waiting
    note: Mapped[str] = mapped_column(String(280), default="")
    answered_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


class PatternGuess(Base):
    """One "Which pattern is this?" answer in Mixed Review."""
    __tablename__ = "student_pattern_guess"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[str] = mapped_column(String(64), index=True)
    question_slug: Mapped[str] = mapped_column(ForeignKey("questions.slug"))
    pattern: Mapped[str] = mapped_column(String(32))      # the right answer (primary pattern) at guess time
    guessed: Mapped[str] = mapped_column(String(32))      # a pattern id, or "not-sure"
    correct: Mapped[bool] = mapped_column(Boolean)
    timed: Mapped[bool] = mapped_column(Boolean, default=False)
    elapsed_seconds: Mapped[int | None] = mapped_column(Integer, nullable=True)
    at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, index=True)


class LearningEvent(Base):
    """First-party product events. Names come from EVENT_NAMES only."""
    __tablename__ = "learning_events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[str] = mapped_column(String(64), index=True)
    name: Mapped[str] = mapped_column(String(48), index=True)
    props: Mapped[dict] = mapped_column(JSON, default=dict)
    at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


class StudyMinute(Base):
    """Active study seconds in one UTC minute, for one tab (client_id), track and lesson/question.

    One row per minute keeps midnight splits and track switches trivial: a minute never spans two
    days, and a switch starts a new row. Retries are safe because the server keeps the larger value
    for an existing key instead of adding. Created by migration 0001 (app/migrations.py), not create_all.
    """
    __tablename__ = "study_minutes"

    user_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    minute_start: Mapped[datetime] = mapped_column(DateTime, primary_key=True)  # naive UTC, seconds = 0
    client_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    track: Mapped[str] = mapped_column(String(32), primary_key=True)          # a citadel id, system_design, planning or book
    item: Mapped[str] = mapped_column(String(160), primary_key=True, default="")  # "lesson:<id>", "question:<slug>" or ""
    active_seconds: Mapped[int] = mapped_column(Integer)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow)
