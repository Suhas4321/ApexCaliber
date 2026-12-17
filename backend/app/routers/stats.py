"""Aggregated stats router for /stats ('Expedition Log').

Provides single-call telemetry across all peaks, worlds, spaced-repetition schedules,
accuracy metrics, activity heatmaps, seals, and achievements.
"""

from collections import defaultdict
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session

from app.db import get_session
from app.auth import optional_student
from app.models import LearningModule, Lesson, LessonProgress, Progress, Question, Submission, World, utcnow
from app.services.app_day import ist_day, ist_day_key
from app.services.content_loader import is_archived_question
from app.services.study_streak import streak_days
from app.services.spaced_repetition import rust_level

router = APIRouter(prefix="/api/stats", tags=["stats"])

BOSS_WORLD_IDS = {30, 34, 38}
DIFFICULTY_XP = {"Easy": 50, "Medium": 75, "Hard": 110}

CITADEL_CONFIG = [
    {
        "id": "dsa",
        "name": "Data Structures & Algorithms",
        "short_name": "DSA",
        "numeral": "I",
        "accent": "#315efb",
        "icon": "code",
        "weight": 0.25,
        "titles": ["Stack Novice", "Pattern Tactician", "Algorithmic Master"],
    },
    {
        "id": "python_data",
        "name": "Python & Data Engineering",
        "short_name": "Python",
        "numeral": "II",
        "accent": "#315efb",
        "icon": "terminal",
        "weight": 0.125,
        "titles": ["Heap Inspector", "Pipeline Craftsman", "Internals Fellow"],
    },
    {
        "id": "sql_dbms",
        "name": "Database Systems & Caching",
        "short_name": "DBMS",
        "numeral": "III",
        "accent": "#315efb",
        "icon": "database",
        "weight": 0.15,
        "titles": ["Query Writer", "Index Tuner", "ACID Architect"],
    },
    {
        "id": "os_concurrency",
        "name": "OS & Concurrency",
        "short_name": "OS",
        "numeral": "IV",
        "accent": "#315efb",
        "icon": "cpu",
        "weight": 0.15,
        "titles": ["Thread Tracker", "Lock Breaker", "Kernel Tactician"],
    },
    {
        "id": "backend_apis",
        "name": "Backend & Distributed Systems",
        "short_name": "Backend",
        "numeral": "V",
        "accent": "#315efb",
        "icon": "server",
        "weight": 0.125,
        "titles": ["API Builder", "Resilience Engineer", "Distributed Sentinel"],
    },
    {
        "id": "ai_resume",
        "name": "GenAI Systems",
        "short_name": "GenAI",
        "numeral": "VI",
        "accent": "#315efb",
        "icon": "sparkles",
        "weight": 0.10,
        "titles": ["Prompt Crafter", "RAG Engineer", "Agentic Architect"],
    },
    {
        "id": "computer_networking",
        "name": "Computer Networking & Protocols",
        "short_name": "Networking",
        "numeral": "VII",
        "accent": "#315efb",
        "icon": "globe",
        "weight": 0.10,
        "titles": ["Packet Tracer", "Socket Engineer", "Protocol Specialist"],
    },
]


def _citadel_title_tier(pct: float, titles: list[str]) -> tuple[int, str | None, str, int]:
    """Return (tier_index 0..3, current_title, next_title, next_threshold_pct)."""
    if pct >= 100:
        return 3, titles[2], titles[2], 100
    if pct >= 60:
        return 2, titles[1], titles[2], 100
    if pct >= 25:
        return 1, titles[0], titles[1], 60
    return 0, None, titles[0], 25


def calculate_streak_details(
    active_dates: set[str],
    day_item_counts: dict[str, int],
    today_date,
) -> dict:
    """Compute current streak (with up to 2-3 Hotfix Ticket freezes), longest streak, and 35-day calendar."""
    recent_window = {(today_date - timedelta(days=i)).strftime("%Y-%m-%d") for i in range(30)}
    overclock_dates = {d for d, cnt in day_item_counts.items() if cnt >= 5}
    overclock_recent = len(overclock_dates & recent_window)
    tickets_earned = min(3, 2 + overclock_recent)

    if not active_dates:
        calendar_35 = [
            {
                "date": (today_date - timedelta(days=34 - i)).strftime("%Y-%m-%d"),
                "count": 0,
                "status": "idle",
            }
            for i in range(35)
        ]
        return {
            "streak": 0,
            "longest_streak": 0,
            "hotfix_tickets_remaining": tickets_earned,
            "hotfix_tickets_used": 0,
            "hotfix_tickets_capacity": 3,
            "overclock_days": len(overclock_dates),
            "monthly_calendar": calendar_35,
        }

    # Walk backwards from today (or yesterday if today isn't active yet) consuming freezes for missed days
    today_str = today_date.strftime("%Y-%m-%d")
    yesterday_date = today_date - timedelta(days=1)
    yesterday_str = yesterday_date.strftime("%Y-%m-%d")

    freeze_dates: set[str] = set()
    tickets_left = tickets_earned
    tickets_used = 0
    streak = 0

    if today_str in active_dates:
        curr = today_date
    elif yesterday_str in active_dates:
        curr = yesterday_date
    elif tickets_left > 0 and any(
        (today_date - timedelta(days=g)).strftime("%Y-%m-%d") in active_dates
        for g in range(2, min(4, tickets_left + 2))
    ):
        curr = yesterday_date
    else:
        curr = None

    if curr is not None:
        consecutive_misses = 0
        # Cap scan at 400 days to avoid unbounded loops
        for _ in range(400):
            c_str = curr.strftime("%Y-%m-%d")
            if c_str in active_dates:
                streak += 1
                consecutive_misses = 0
                curr -= timedelta(days=1)
            elif tickets_left > 0 and consecutive_misses < 2:
                # Only apply a Hotfix Ticket if there is an earlier active day just before the gap
                prev_str = (curr - timedelta(days=1)).strftime("%Y-%m-%d")
                prev2_str = (curr - timedelta(days=2)).strftime("%Y-%m-%d")
                if prev_str in active_dates or (tickets_left > 1 and prev2_str in active_dates):
                    tickets_left -= 1
                    tickets_used += 1
                    consecutive_misses += 1
                    freeze_dates.add(c_str)
                    streak += 1
                    curr -= timedelta(days=1)
                else:
                    break
            else:
                break

    # Longest pure active streak
    sorted_days = sorted(datetime.strptime(d, "%Y-%m-%d").date() for d in active_dates)
    longest_streak = 0
    run = 0
    prev_day = None
    for d in sorted_days:
        if prev_day is not None and (d - prev_day).days == 1:
            run += 1
        else:
            run = 1
        longest_streak = max(longest_streak, run)
        prev_day = d
    longest_streak = max(longest_streak, streak)

    monthly_calendar = []
    for i in range(35):
        d = today_date - timedelta(days=34 - i)
        d_str = d.strftime("%Y-%m-%d")
        cnt = day_item_counts.get(d_str, 0)
        if d_str in overclock_dates:
            status = "overclock"
        elif d_str in active_dates:
            status = "active"
            cnt = max(1, cnt)
        elif d_str in freeze_dates:
            status = "freeze"
        else:
            status = "idle"
        monthly_calendar.append({"date": d_str, "count": cnt, "status": status})

    return {
        "streak": streak,
        "longest_streak": longest_streak,
        "hotfix_tickets_remaining": tickets_left,
        "hotfix_tickets_used": tickets_used,
        "hotfix_tickets_capacity": 3,
        "overclock_days": len(overclock_dates),
        "monthly_calendar": monthly_calendar,
    }


@router.get("")
def get_stats(session: Session = Depends(get_session), user_id: str | None = Depends(optional_student)):
    now = utcnow()
    today_date = ist_day(now)  # the owner's day (Asia/Kolkata), same as streak.ts
    today_str = today_date.strftime("%Y-%m-%d")

    # 1. Fetch all questions, worlds, modules, lessons & progress
    # Archived worlds (the private Resume Defense module) never count towards public totals.
    worlds = session.execute(select(World).where(World.status != "archived").order_by(World.id)).scalars().all()
    live_world_ids = {w.id for w in worlds}
    questions = [q for q in session.execute(select(Question)).scalars().all() if q.world_id in live_world_ids]
    modules = session.execute(select(LearningModule)).scalars().all()
    lessons = session.execute(select(Lesson)).scalars().all()
    progress_rows = session.execute(select(Progress).where(Progress.user_id == (user_id or ""))).scalars().all()
    lesson_progress_rows = session.execute(
        select(LessonProgress).where(LessonProgress.user_id == (user_id or ""))
    ).scalars().all()
    progress_by_slug = {p.question_slug: p for p in progress_rows}
    module_citadel = {m.id: m.citadel_id for m in modules}
    lesson_citadel = {l.id: module_citadel.get(l.module_id, "dsa") for l in lessons}

    world_by_id = {w.id: w for w in worlds}
    world_by_slug = {w.slug: w for w in worlds}

    # 2. Total solved, drills, lessons, and weighted XP calculations
    total_questions = sum(1 for q in questions if not is_archived_question(q))
    total_solved = 0
    total_drills = 0
    total_reviews = 0
    question_xp = 0
    first_try_passes = 0
    first_try_tracked_count = 0
    hints_sum = 0
    hints_tracked_count = 0
    confidence_sum = 0
    confidence_count = 0
    rust_camps = []
    reviews_due_today = 0
    reviews_due_this_week = 0

    today_end = now + timedelta(days=1)
    week_end = now + timedelta(days=7)

    solved_per_citadel = defaultdict(int)
    total_per_citadel = defaultdict(int)
    lessons_solved_per_citadel = defaultdict(int)
    lessons_total_per_citadel = defaultdict(int)
    distinct_citadels_solved = set()

    for l in lessons:
        l_cid = lesson_citadel.get(l.id, "dsa")
        lessons_total_per_citadel[l_cid] += 1

    lessons_mastered = 0
    for lp in lesson_progress_rows:
        if lp.mastered:
            lessons_mastered += 1
            l_cid = lesson_citadel.get(lp.lesson_id, "dsa")
            lessons_solved_per_citadel[l_cid] += 1
            distinct_citadels_solved.add(l_cid)

    for q in questions:
        c_id = q.citadel_id or "dsa"
        if not is_archived_question(q):
            total_per_citadel[c_id] += 1
        p = progress_by_slug.get(q.slug)

        if p and p.solved:
            total_solved += 1
            solved_per_citadel[c_id] += 1
            distinct_citadels_solved.add(c_id)
            q_xp = DIFFICULTY_XP.get(q.difficulty, 50)
            if q.world_id in BOSS_WORLD_IDS:
                q_xp += 60
            question_xp += q_xp
            total_reviews += p.review_count or 0

            # First try pass
            if p.first_try_pass is not None:
                first_try_tracked_count += 1
                if p.first_try_pass:
                    first_try_passes += 1
            elif p.attempts is not None and p.attempts > 0:
                first_try_tracked_count += 1
                if p.attempts == 1:
                    first_try_passes += 1

            # Rust check
            r_level = rust_level(p.last_practiced_at, now)
            if r_level in ("rusting", "rusted"):
                w = world_by_id.get(q.world_id)
                rust_camps.append({
                    "slug": q.slug,
                    "title": q.title,
                    "world_slug": w.slug if w else "",
                    "world_title": w.name if w else "",
                    "citadel_id": c_id,
                    "rust": r_level,
                    "box": p.review_count,
                    "next_review_at": p.next_review_at.isoformat() + "Z" if p.next_review_at else None,
                    "last_practiced_at": p.last_practiced_at.isoformat() + "Z" if p.last_practiced_at else None,
                })

            # Reviews due
            if p.next_review_at:
                if p.next_review_at <= today_end:
                    reviews_due_today += 1
                if p.next_review_at <= week_end:
                    reviews_due_this_week += 1

        if p:
            if p.drills_passed:
                total_drills += len(p.drills_passed)

            # Hints used
            if p.hints_used is not None and p.hints_used > 0:
                hints_sum += p.hints_used
                hints_tracked_count += 1

            # Confidence rating
            if p.confidence is not None and p.confidence > 0:
                confidence_sum += p.confidence
                confidence_count += 1

    # Effort-weighted XP: Easy 50 / Med 75 / Hard 110 (+60 Boss), 15 per drill, 35 per lesson, 20 per review
    total_xp = (
        question_xp
        + (total_drills * 15)
        + (lessons_mastered * 35)
        + (total_reviews * 20)
    )
    level = max(1, (total_xp // 100) + 1)
    level_xp = total_xp % 100

    # 3. Accuracy metrics (None if untracked, prompting 'Tracking starts today')
    first_try_pass_rate = (
        round((first_try_passes / first_try_tracked_count) * 100, 1)
        if first_try_tracked_count > 0
        else None
    )
    average_hints = (
        round(hints_sum / hints_tracked_count, 1)
        if hints_tracked_count > 0
        else None
    )
    average_confidence = (
        round(confidence_sum / confidence_count, 1)
        if confidence_count > 0
        else None
    )

    # 4. Peaks summary & Readiness Score
    peaks_data = []
    base_readiness = 0.0

    for cfg in CITADEL_CONFIG:
        cid = cfg["id"]
        c_solved = solved_per_citadel[cid]
        c_total = total_per_citadel[cid]
        mastery = round((c_solved / c_total * 100), 1) if c_total > 0 else 0.0
        base_readiness += mastery * cfg["weight"]

        peaks_data.append({
            "id": cid,
            "name": cfg["name"],
            "short_name": cfg["short_name"],
            "numeral": cfg["numeral"],
            "accent": cfg["accent"],
            "icon": cfg["icon"],
            "solved": c_solved,
            "total": c_total,
            "mastery": mastery,
        })

    # READINESS SCORE FORMULA:
    # Weighted base mastery across 6 citadels:
    # DSA (30%), Python (15%), SQL (15%), OS (15%), Backend (15%), GenAI (10%).
    # Multiplied by confidence scaling factor (0.85x to 1.1x when rated).
    # Rust penalty: -2 points per rusting question, -4 points per rusted question (max -20).
    # Clamped between 0 and 100.
    conf_factor = 1.0
    if average_confidence is not None:
        conf_factor = 0.85 + (average_confidence - 1.0) * 0.125  # 1.0 -> 0.85, 2.0 -> 0.975, 3.0 -> 1.10

    rust_penalty = 0
    for r in rust_camps:
        rust_penalty += 4 if r["rust"] == "rusted" else 2
    rust_penalty = min(20, rust_penalty)

    readiness_score = int(max(0, min(100, round((base_readiness * conf_factor) - rust_penalty))))

    # 5. Weakest Lessons (up to 5)
    # Ranked by: un-solved with attempts > 0 first, then lowest confidence, then most attempts
    attempted_candidates = []
    for q in questions:
        p = progress_by_slug.get(q.slug)
        if not p or (p.attempts == 0 and not p.studied_solution and p.confidence is None):
            continue

        w = world_by_id.get(q.world_id)
        # Score priority (lower score = weaker)
        # un-solved with attempts -> score = 0 + (1 / attempts)
        # confidence 1 -> score = 10 + attempts
        # confidence 2 -> score = 20 + attempts
        # confidence 3 -> score = 30 + attempts
        if not p.solved:
            urgency = 0 - (p.attempts or 1)
        else:
            conf = p.confidence or 2
            urgency = (conf * 10) - (p.attempts or 0)

        attempted_candidates.append({
            "slug": q.slug,
            "title": q.title,
            "world_slug": w.slug if w else "",
            "world_title": w.name if w else "",
            "citadel_id": q.citadel_id or "dsa",
            "confidence": p.confidence,
            "attempts": p.attempts or 0,
            "solved": bool(p.solved),
            "_urgency": urgency,
        })

    attempted_candidates.sort(key=lambda x: x["_urgency"])
    weakest_lessons = [
        {
            "slug": c["slug"],
            "title": c["title"],
            "world_slug": c["world_slug"],
            "world_title": c["world_title"],
            "citadel_id": c["citadel_id"],
            "confidence": c["confidence"],
            "attempts": c["attempts"],
            "solved": c["solved"],
        }
        # B-10: "Worth another try" needs at least one real attempt.
        for c in [c for c in attempted_candidates if c["attempts"] > 0][:5]
    ]

    # 6. Activity for past 20 weeks (140 days) & this week (7 days) + Streak
    submissions = session.execute(
        select(Submission.id, Submission.created_at, Submission.passed, Submission.target, Submission.question_slug, Submission.passed_count, Submission.total_count)
        .where(Submission.user_id == (user_id or ""))
        .order_by(desc(Submission.created_at))
    ).all()

    # Collect submission counts & unique completed units per day
    day_counts = defaultdict(int)
    day_items: dict[str, set[str]] = defaultdict(set)
    active_dates = set()

    for p in progress_rows:
        if p.last_practiced_at:
            d_str = ist_day_key(p.last_practiced_at)
            active_dates.add(d_str)
            day_items[d_str].add(f"q:{p.question_slug}")
        if p.solved_at:
            d_str = ist_day_key(p.solved_at)
            active_dates.add(d_str)
            day_items[d_str].add(f"q:{p.question_slug}")

    for lp in lesson_progress_rows:
        if lp.mastered and lp.mastered_at:
            d_str = ist_day_key(lp.mastered_at)
            active_dates.add(d_str)
            day_items[d_str].add(f"l:{lp.lesson_id}")
            day_counts[d_str] += 1

    for sub_id, created_at, passed, target, qslug, p_count, t_count in submissions:
        d_str = ist_day_key(created_at)
        day_counts[d_str] += 1
        active_dates.add(d_str)
        if passed:
            day_items[d_str].add(f"q:{qslug}")

    day_item_counts = {d: len(items) for d, items in day_items.items()}
    # From the first study-timer day on, a day needs 25 active minutes (study_streak.py).
    streak_dates = streak_days(session, user_id, active_dates) if user_id else active_dates
    # Overclock days (5+ items) only show and earn freezes when the day itself counts.
    streak_item_counts = {d: c for d, c in day_item_counts.items() if d in streak_dates}
    streak_info = calculate_streak_details(streak_dates, streak_item_counts, today_date)
    streak = streak_info["streak"]

    # 140 days heatmap (20 weeks)
    activity_20_weeks = []
    start_date = today_date - timedelta(days=139)
    for i in range(140):
        curr_d = start_date + timedelta(days=i)
        d_str = curr_d.strftime("%Y-%m-%d")
        count = day_counts[d_str]
        # Level 0..4 shading
        if count == 0:
            lvl = 0
        elif count <= 2:
            lvl = 1
        elif count <= 5:
            lvl = 2
        elif count <= 8:
            lvl = 3
        else:
            lvl = 4

        activity_20_weeks.append({
            "date": d_str,
            "count": count,
            "level": lvl,
        })

    # Last 7 days activity
    activity_this_week = []
    week_start_date = today_date - timedelta(days=6)
    for i in range(7):
        curr_d = week_start_date + timedelta(days=i)
        d_str = curr_d.strftime("%Y-%m-%d")
        activity_this_week.append({
            "day": curr_d.strftime("%a"),
            "date": d_str,
            "count": day_counts[d_str],
        })

    # 7. World mastery breakdown
    questions_per_world = defaultdict(list)
    for q in questions:
        questions_per_world[q.world_id].append(q)

    world_mastery = []
    for w in worlds:
        w_qs = questions_per_world.get(w.id, [])
        w_total = sum(1 for q in w_qs if not is_archived_question(q))
        w_solved = sum(1 for q in w_qs if progress_by_slug.get(q.slug) and progress_by_slug[q.slug].solved)
        w_mastery = round((w_solved / w_total * 100), 1) if w_total > 0 else 0.0
        world_mastery.append({
            "slug": w.slug,
            "order": w.id,
            "title": w.name,
            "citadel_id": w.citadel_id or "dsa",
            "solved": w_solved,
            "total": w_total,
            "mastery": w_mastery,
        })

    # 8. Recent timeline (last 15 submission events)
    recent_timeline = []
    question_by_slug = {q.slug: q for q in questions}
    for sub_id, created_at, passed, target, qslug, p_count, t_count in submissions[:15]:
        q = question_by_slug.get(qslug)
        recent_timeline.append({
            "id": sub_id,
            "question_slug": qslug,
            "question_title": q.title if q else qslug,
            "target": target,
            "passed": passed,
            "passed_count": p_count,
            "total_count": t_count,
            "created_at": created_at.isoformat() + "Z",
        })

    # 9. Seals & Progressive Per-Citadel Titles (7 Citadel masteries)
    seals = []
    for cfg in CITADEL_CONFIG:
        cid = cfg["id"]
        c_solved = solved_per_citadel[cid]
        c_total = total_per_citadel[cid]
        l_solved = lessons_solved_per_citadel[cid]
        l_total = lessons_total_per_citadel[cid]
        combined_solved = c_solved + l_solved
        combined_total = c_total + l_total
        pct = round((combined_solved / combined_total * 100), 1) if combined_total > 0 else 0.0
        tier_idx, current_title, next_title, next_threshold_pct = _citadel_title_tier(pct, cfg["titles"])
        is_unlocked = c_solved >= c_total and c_total > 0
        seals.append({
            "citadel_id": cid,
            "numeral": cfg["numeral"],
            "name": cfg["name"],
            "accent": cfg["accent"],
            "unlocked": is_unlocked,
            "solved": c_solved,
            "total": c_total,
            "lessons_solved": l_solved,
            "lessons_total": l_total,
            "pct": pct,
            "tier_index": tier_idx,
            "current_title": current_title,
            "next_title": next_title,
            "next_threshold_pct": next_threshold_pct,
        })

    # 10. Badges (8 achievements, Lucide icon keys — zero UI emoji chrome)
    badges = [
        {
            "id": "first_blood",
            "title": "First Commit",
            "description": "Solve your first coding problem or lesson in the Studio.",
            "icon": "flag",
            "unlocked": total_solved >= 1 or lessons_mastered >= 1,
        },
        {
            "id": "streak_3",
            "title": "Flame Keeper",
            "description": "Maintain a 3-day active practice streak.",
            "icon": "flame",
            "unlocked": streak >= 3 or streak_info["longest_streak"] >= 3,
        },
        {
            "id": "streak_7",
            "title": "Overclock Week",
            "description": "Maintain a 7-day active practice streak.",
            "icon": "zap",
            "unlocked": streak >= 7 or streak_info["longest_streak"] >= 7,
        },
        {
            "id": "drill_master",
            "title": "Drill Sergeant",
            "description": "Pass 10 code and concept drills.",
            "icon": "target",
            "unlocked": total_drills >= 10,
        },
        {
            "id": "polymath",
            "title": "Full-Stack Polymath",
            "description": "Complete practice across 3 different Citadels.",
            "icon": "globe",
            "unlocked": len(distinct_citadels_solved) >= 3,
        },
        {
            "id": "perfectionist",
            "title": "Zero-Rollback Pass",
            "description": "Solve 5 challenges on your very first run.",
            "icon": "gem",
            "unlocked": first_try_passes >= 5,
        },
        {
            "id": "rust_buster",
            "title": "Rust Buster",
            "description": "Complete a spaced-repetition review on an older problem.",
            "icon": "shield",
            "unlocked": any(p.review_count > 0 for p in progress_rows),
        },
        {
            "id": "grandmaster",
            "title": "Staff Readiness",
            "description": "Achieve a Readiness Score of 50 or higher.",
            "icon": "crown",
            "unlocked": readiness_score >= 50,
        },
    ]

    return {
        "level": level,
        "xp": total_xp,
        "level_xp": level_xp,
        "streak": streak,
        "longest_streak": streak_info["longest_streak"],
        "hotfix_tickets_remaining": streak_info["hotfix_tickets_remaining"],
        "hotfix_tickets_used": streak_info["hotfix_tickets_used"],
        "hotfix_tickets_capacity": streak_info["hotfix_tickets_capacity"],
        "overclock_days": streak_info["overclock_days"],
        "monthly_calendar": streak_info["monthly_calendar"],
        "total_solved": total_solved,
        "total_questions": total_questions,
        "lessons_mastered": lessons_mastered,
        "lessons_total": len(lessons),
        "readiness_score": readiness_score,
        "peaks": peaks_data,
        "first_try_pass_rate": first_try_pass_rate,
        "average_hints": average_hints,
        "average_confidence": average_confidence,
        "rust_camps": rust_camps,
        "reviews_due_today": reviews_due_today,
        "reviews_due_this_week": reviews_due_this_week,
        "weakest_lessons": weakest_lessons,
        "activity_20_weeks": activity_20_weeks,
        "activity_this_week": activity_this_week,
        "world_mastery": world_mastery,
        "recent_timeline": recent_timeline,
        "seals": seals,
        "badges": badges,
    }
