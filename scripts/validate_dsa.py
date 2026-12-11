"""Validate DSA concept lessons mechanically, so reviews never have to catch what a script can.

Usage (from the project root):
  backend/.venv/bin/python scripts/validate_dsa.py content/dsa/m3-linear            # one module folder
  backend/.venv/bin/python scripts/validate_dsa.py content/dsa/m3-linear/stack.lesson.yaml
  backend/.venv/bin/python scripts/validate_dsa.py content/dsa --final               # whole track, release gate

Exit code 0 = pass (lessons with TODO(owner) are listed as INCOMPLETE but still pass),
         1 = at least one rule failed. Every failure names its rule code (D01…D26).

What it checks, on top of the v3 teaching contract (backend/app/curriculum_schema.py):
  D01 v3 contract: schema, reading time, sentences per paragraph, code size, pictures per words
  D02 house prose style (scripts/prose_check.py): avg ≤16 words/sentence, none over 40
  D03 the lesson's id is in content/dsa/plan.yaml, and the file sits in that module's folder
  D04 title, position, prereqs and legacy_ids equal the plan row
  D05 practice block present; practice.first / asked / patterns equal the plan row exactly
  D06 practice.first is a live DSA problem and Easy (or the plan row has first_not_easy)
  D07 every practice.asked slug is a live DSA problem, ordered Easy → Medium → Hard after `first`
  D08 every practice.patterns id is in content/patterns/dsa.yaml (or "building-blocks")
  D09 signals: 3-5 clues, or exactly "TODO(owner)" (allowed, marks the lesson INCOMPLETE)
  D10 a module with status "done" in content/dsa/plan.yaml may not contain TODO(owner)
  D11 tier B, minutes 4-6, level beginner/builder/advanced
  D12 core reading 300-480 words (target 400; the golden reference has 397)
  D13 exactly 2 checks and exactly 2 predicts (= the 4-question "I already know this" test)
  D14 1-2 interview cards, every s15 ≤ 45 words (schema) and every card has a follow-up
  D15 at least 3 pictures (idea figure, example code figure, visual figure)
  D16 every figure has an alt text of at least 40 characters (screen readers read it)
  D17 the example figure is Python code with a cost comment on at least half its lines
  D18 the hook (question) is one question of ≤ 40 words, ends with "?", and its first 6 words
      are not shared with any other DSA lesson
  D19 no banned phrases in the teaching text (see BANNED)
  D20 real_life.story is labelled illustrative (a cited story needs owner sign-off, not a worker)
  D21 deeper is present, ≤ 4 minutes; 1-2 resources
  D22 legacy_ids: only the 14 old dsa-foundations ids, each claimed by exactly one lesson in the track
  D23 every answer index points at a different choice position across the 4 questions
      (not all the same letter, so guessing "always B" fails)
  D24 --final only: all 47 plan lessons exist and all 14 legacy ids are claimed
  D25 every Python code figure runs without an error (python -I, 5 s limit, no network needed)
  D26 if content/dsa/track.yaml exists: every switched module has status "live" or "done" in plan.yaml,
      every module with either status is in track.yaml, its folder holds every plan lesson of that
      module, and none of their legacy_ids remain in content/learning_paths.yaml
"""
from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
from collections import Counter
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "backend"))
sys.path.insert(0, str(ROOT / "scripts"))

from app.curriculum_schema import TODO_OWNER, LessonV3, words  # noqa: E402
import prose_check  # noqa: E402

PLAN = ROOT / "content/dsa/plan.yaml"
TRACK = ROOT / "content/dsa/track.yaml"
LEARNING_PATHS = ROOT / "content/learning_paths.yaml"
PATTERNS = ROOT / "content/patterns/dsa.yaml"
CURRICULUM = ROOT / "content/curriculum.json"
OLD_IDS = {
    "dsa-why-production", "dsa-big-o", "py-dsa-signature", "dsa-arrays-ram", "dsa-strings-immutability",
    "dsa-hash-and-scale", "py-dsa-loops", "py-dsa-comprehensions", "py-dsa-sorting", "py-dsa-collections",
    "dsa-python-references", "py-dsa-numbers", "py-dsa-recursion", "py-dsa-classes",
}
DIFF = {"Easy": 0, "Medium": 1, "Hard": 2}
CORE_WORDS = (300, 480)
MINUTES = (4, 6)
ALT_MIN = 40
HOOK_MAX_WORDS = 40
BANNED = [  # filler and tone the house style rejects; case-insensitive, whole phrase
    "in this lesson", "let's dive", "let us dive", "deep dive", "simply", "obviously", "of course",
    "it is important to note", "it's important to note", "in conclusion", "as we all know",
    "basically", "very very", "—",  # em-dash: house style uses commas, colons or new sentences
]
COST_RE = re.compile(r"#.*\bO\(")


def load_yaml(p: Path):
    return yaml.safe_load(p.read_text())


def lesson_files(paths: list[str]) -> list[Path]:
    out: list[Path] = []
    for raw in paths:
        p = Path(raw)
        if p.is_dir():
            out += sorted(p.rglob("*.lesson.yaml"))
        elif p.is_file():
            out.append(p)
        else:
            sys.exit(f"no such file or folder: {raw}")
    return out


def figures(node):
    """Every figure dict (has 'kind' and 'alt') anywhere in the lesson."""
    if isinstance(node, dict):
        if "kind" in node and "alt" in node:
            yield node
        for v in node.values():
            yield from figures(v)
    elif isinstance(node, list):
        for v in node:
            yield from figures(v)


def hook_key(q: str) -> str:
    return " ".join(re.findall(r"[a-z0-9']+", q.lower())[:6])


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("paths", nargs="+")
    ap.add_argument("--final", action="store_true", help="release gate: every plan lesson and legacy id present")
    args = ap.parse_args()

    plan = load_yaml(PLAN)
    rows = {l["id"]: (m, l) for m in plan["modules"] for l in m["lessons"]}
    pattern_ids = {p["id"] for p in load_yaml(PATTERNS)["patterns"]} | {"building-blocks"}
    cur = json.loads(CURRICULUM.read_text())
    problems = {q["slug"]: q for w in cur["worlds"]
                if w.get("citadel_id", "dsa") == "dsa" and w.get("status", "live") != "archived"
                for q in w["questions"]}
    # Switched modules live in content/dsa/track.yaml; D26 checks status live/done and retired legacy_ids.
    done_modules = {m["id"] for m in plan["modules"] if m.get("status") == "done"}

    # Track-wide facts (D18 hooks, D22 legacy ids) look at every lesson in content/dsa, not just the ones named.
    track_files = sorted((ROOT / "content/dsa").rglob("*.lesson.yaml"))
    track_data = {}
    for p in track_files:
        try:
            track_data[p] = load_yaml(p)
        except Exception:  # reported below when that file is checked
            pass
    legacy_count = Counter(x for d in track_data.values() for x in (d or {}).get("legacy_ids", []))
    hook_count = Counter(hook_key(d.get("question", "")) for d in track_data.values() if d and d.get("question"))

    targets = lesson_files(args.paths)
    for p in targets:  # files outside content/dsa (e.g. the golden reference) still join the track-wide counts
        d = load_yaml(p)
        if p.resolve() not in {t.resolve() for t in track_files} and d.get("id") not in {x.get("id") for x in track_data.values() if x}:
            legacy_count.update(d.get("legacy_ids", []))
            if d.get("question"):
                hook_count[hook_key(d["question"])] += 1

    failed = incomplete = 0
    for path in targets:
        errs: list[str] = []
        raw = load_yaml(path)
        lid = raw.get("id", path.name)

        def err(code: str, msg: str):
            errs.append(f"{code} {msg}")

        # D01 v3 contract
        lesson = None
        try:
            lesson = LessonV3.model_validate(raw)
        except Exception as e:  # pydantic message: keep the first useful line
            err("D01", str(e).splitlines()[1].strip() if len(str(e).splitlines()) > 1 else str(e))

        # D02 prose style
        _, avg, prose_problems, _ = prose_check.check(str(path))
        for pr in prose_problems:
            err("D02", pr)

        # D03 / D04 plan row
        row = rows.get(lid)
        if row is None:
            err("D03", f"id {lid!r} is not in content/dsa/plan.yaml")
        else:
            mod, r = row
            if path.parent.name != mod["folder"] and "content/dsa" in str(path.resolve()):
                err("D03", f"file must be in content/dsa/{mod['folder']}/ (is in {path.parent.name}/)")
            if raw.get("module") != mod["id"]:
                err("D04", f"module must be {mod['id']!r}")
            for key in ("title", "position", "prereqs", "legacy_ids"):
                want = r.get(key, [] if key in ("prereqs", "legacy_ids") else None)
                got = raw.get(key, [] if key in ("prereqs", "legacy_ids") else None)
                if got != want:
                    err("D04", f"{key} must be {want!r} (plan), got {got!r}")

        # D05-D09 practice block
        pr_block = raw.get("practice")
        if not pr_block:
            err("D05", "practice block is missing")
        else:
            if row:
                _, r = row
                for key in ("first", "asked", "patterns"):
                    if pr_block.get(key) != r[key]:
                        err("D05", f"practice.{key} must be {r[key]!r} (plan), got {pr_block.get(key)!r}")
            first = pr_block.get("first")
            if first not in problems:
                err("D06", f"practice.first {first!r} is not a live DSA problem")
            elif problems[first]["difficulty"] != "Easy" and not (row and row[1].get("first_not_easy")):
                err("D06", f"practice.first {first!r} is {problems[first]['difficulty']}, must be Easy")
            asked = pr_block.get("asked") or []
            bad = [s for s in asked if s not in problems]
            if bad:
                err("D07", f"practice.asked has slugs we don't host: {bad}")
            else:
                rest = [DIFF[problems[s]["difficulty"]] for s in asked[1:]]
                if rest != sorted(rest):
                    err("D07", "practice.asked after `first` must go Easy → Medium → Hard")
            badp = [x for x in pr_block.get("patterns") or [] if x not in pattern_ids]
            if badp:
                err("D08", f"unknown pattern ids {badp} (see content/patterns/dsa.yaml)")
            sig = pr_block.get("signals")
            if sig == TODO_OWNER:
                incomplete += 1
                if raw.get("module") in done_modules:
                    err("D10", f"module {raw.get('module')} is marked done but signals is still {TODO_OWNER}")
            elif not (isinstance(sig, list) and 3 <= len(sig) <= 5):
                err("D09", f"signals must be 3-5 clues or exactly {TODO_OWNER!r}")

        # D11 shape
        if raw.get("tier") != "B":
            err("D11", "DSA concept lessons are tier B")
        if not MINUTES[0] <= (raw.get("minutes") or 0) <= MINUTES[1]:
            err("D11", f"minutes must be {MINUTES[0]}-{MINUTES[1]}")

        if lesson:
            # D12 core reading
            core = sum(words(t) for _, t in lesson.core_text())
            if not CORE_WORDS[0] <= core <= CORE_WORDS[1]:
                err("D12", f"core reading is {core} words; must be {CORE_WORDS[0]}-{CORE_WORDS[1]} (move extra to deeper)")
            # D13 four-question skip check
            n_pred = len(lesson.visual.predict) if lesson.visual else 0
            if len(lesson.checks) != 2 or n_pred != 2:
                err("D13", f"needs exactly 2 checks and 2 predicts (has {len(lesson.checks)} and {n_pred})")
            # D23 answer positions vary
            answers = [c.answer for c in lesson.checks] + ([p.answer for p in lesson.visual.predict] if lesson.visual else [])
            if len(answers) == 4 and len(set(answers)) < 2:
                err("D23", f"all 4 questions use answer index {answers[0]}; vary the correct position")
            # D14 deck
            if not 1 <= len(lesson.deck) <= 2:
                err("D14", f"1-2 interview cards (has {len(lesson.deck)})")
            # D15 pictures
            if lesson.pictures() < 3:
                err("D15", f"needs 3 pictures (idea, example, visual); has {lesson.pictures()}")
            # D17 example code with costs
            ex = lesson.example.figure if lesson.example else None
            if not ex or ex.kind != "code" or ex.lang != "python":
                err("D17", "example.figure must be a Python code figure")
            else:
                code_lines = [l for l in ex.code.splitlines() if l.strip() and not l.strip().startswith(("from ", "import "))]
                costed = sum(1 for l in code_lines if COST_RE.search(l))
                if costed * 2 < len(code_lines):
                    err("D17", f"only {costed}/{len(code_lines)} code lines carry a '# O(...)' cost comment")
            # D19 banned phrases in teaching text
            text = " ".join(t for _, t in lesson.core_text()).lower()
            hits = [b for b in BANNED if b in text]
            if hits:
                err("D19", f"banned phrases in the teaching text: {hits}")
            # D20 story label
            if lesson.real_life and lesson.real_life.story.label != "illustrative":
                err("D20", "real_life.story must be labelled illustrative")
            # D21 deeper + resources
            if not lesson.deeper or lesson.deeper.minutes > 4:
                err("D21", "deeper is required and must be ≤ 4 minutes")
            if not 1 <= len(lesson.resources) <= 2:
                err("D21", "1-2 resources")

        # D25 Python figures must run as written
        for f in figures(raw):
            if f.get("kind") == "code" and f.get("lang") == "python":
                try:
                    run = subprocess.run([sys.executable, "-I", "-c", f.get("code") or ""], capture_output=True, text=True, timeout=5)
                    if run.returncode:
                        last = (run.stderr.strip().splitlines() or ["?"])[-1]
                        err("D25", f"a Python figure fails when run: {last}")
                except subprocess.TimeoutExpired:
                    err("D25", "a Python figure runs longer than 5 seconds")
        # D16 alt text
        for f in figures(raw):
            if len((f.get("alt") or "").strip()) < ALT_MIN:
                err("D16", f"{f.get('kind')} figure alt text is under {ALT_MIN} characters")
        # D18 hook
        q = raw.get("question") or ""
        if q.count("?") < 1 or not q.rstrip().endswith("?"):
            err("D18", "the hook must end with a question mark")
        if len(q.split()) > HOOK_MAX_WORDS:
            err("D18", f"the hook is {len(q.split())} words (max {HOOK_MAX_WORDS})")
        if q and hook_count[hook_key(q)] > 1:
            err("D18", f"another DSA lesson opens with the same words: {hook_key(q)!r}")
        # D22 legacy ids
        for old in raw.get("legacy_ids", []):
            if old not in OLD_IDS:
                err("D22", f"legacy id {old!r} is not one of the 14 old dsa-foundations lessons")
            elif legacy_count[old] > 1:
                err("D22", f"legacy id {old!r} is claimed by {legacy_count[old]} lessons; exactly one may claim it")

        status = "FAIL" if errs else ("INCOMPLETE" if pr_block and pr_block.get("signals") == TODO_OWNER else "ok")
        print(f"{status:<10} {lid:<34} avg {avg:4.1f} w/sentence")
        for e in errs:
            print(f"           - {e}")
        failed += bool(errs)

    if TRACK.exists():  # D26
        track_doc = load_yaml(TRACK) or {}
        lp_doc = load_yaml(LEARNING_PATHS) if LEARNING_PATHS.exists() else {}
        lp_lessons = {l["id"] for m in lp_doc.get("modules", []) for l in m.get("lessons", [])}
        plan_by_mod = {m["id"]: m for m in plan["modules"]}
        d26_errs: list[str] = []
        switched = track_doc.get("modules", [])
        switched_ids = [tm.get("id") for tm in switched]
        want_switched = {m["id"] for m in plan["modules"] if m.get("status") in ("live", "done")}
        missing_from_track = sorted(want_switched - set(switched_ids))
        if missing_from_track:
            d26_errs.append(f"plan modules with status live/done missing from track.yaml: {missing_from_track}")
        for tm in switched:
            mid = tm.get("id")
            pm = plan_by_mod.get(mid)
            if pm is None:
                d26_errs.append(f"switched module {mid!r} is not in content/dsa/plan.yaml")
                continue
            if pm.get("status") not in ("live", "done"):
                d26_errs.append(f"switched module {mid!r} has status {pm.get('status')!r} in plan.yaml (must be 'live' or 'done')")
            folder = ROOT / "content/dsa" / (tm.get("folder") or "")
            folder_docs = [load_yaml(p) for p in sorted(folder.glob("*.lesson.yaml"))] if folder.is_dir() else []
            have_ids = {d.get("id") for d in folder_docs if d}
            want_ids = {l["id"] for l in pm.get("lessons", [])}
            missing_ids = sorted(want_ids - have_ids)
            if missing_ids:
                d26_errs.append(f"module {mid} folder {folder.name}/ is missing plan lessons {missing_ids}")
            for d in folder_docs:
                for old in (d or {}).get("legacy_ids", []):
                    if old in lp_lessons:
                        d26_errs.append(f"lesson {d.get('id')} legacy id {old!r} is still in content/learning_paths.yaml")
        if d26_errs:
            print("FAIL       D26 content/dsa/track.yaml")
            for e in d26_errs:
                print(f"           - D26 {e}")
            failed += 1
        else:
            print(f"ok         D26 content/dsa/track.yaml ({len(switched)} switched modules)")

    if args.final:  # D24
        have = {load_yaml(p).get("id") for p in track_files}
        missing = sorted(set(rows) - have)
        unclaimed = sorted(OLD_IDS - set(legacy_count))
        if missing:
            print(f"FAIL       D24 plan lessons with no file: {missing}")
            failed += 1
        if unclaimed:
            print(f"FAIL       D24 old lesson ids not claimed by any legacy_ids: {unclaimed}")
            failed += 1

    print(f"\n{len(targets)} checked · {failed} failed · {incomplete} incomplete (TODO(owner) signals)")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
