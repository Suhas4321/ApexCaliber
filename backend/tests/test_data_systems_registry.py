"""WO-D01: content/data_systems registry + scripts/validate_data_systems.py (rules DS00..DS16).

Each rule test mutates a copy of the real registry (one change) and asserts the rule's code is reported.
"""
import importlib.util
import sys
from copy import deepcopy
from pathlib import Path

import pytest
import yaml

ROOT = Path(__file__).resolve().parents[2]
CONTENT = ROOT / "content"
spec = importlib.util.spec_from_file_location("validate_data_systems", ROOT / "scripts/validate_data_systems.py")
vds = importlib.util.module_from_spec(spec)
sys.modules["validate_data_systems"] = vds
spec.loader.exec_module(vds)

REG = CONTENT / "data_systems/registry.yaml"
PAT = CONTENT / "data_systems/patterns.yaml"


def run(tmp_path, mutate=None, pat_mutate=None):
    reg = yaml.safe_load(REG.read_text())
    pat = yaml.safe_load(PAT.read_text())
    if mutate:
        mutate(reg)
    if pat_mutate:
        pat_mutate(pat)
    (tmp_path / "r.yaml").write_text(yaml.safe_dump(reg, sort_keys=False))
    (tmp_path / "p.yaml").write_text(yaml.safe_dump(pat, sort_keys=False))
    return vds.check(tmp_path / "r.yaml", tmp_path / "p.yaml", CONTENT)


def codes(errs):
    return {e.split()[0] for e in errs}


def row(reg, rid):
    return next(r for r in reg["lessons"] if r["id"] == rid)


def test_real_files_pass():
    errs, _warns, info = vds.check(REG, PAT, CONTENT)
    assert errs == []
    c = info["counts"]
    assert (info["rows"], c["fast7"], c["core30"], c["deep"]) == (85, 24, 47, 85)


def test_counts_are_inside_the_owner_ranges():
    _e, _w, info = vds.check(REG, PAT, CONTENT)
    for pace, (lo, hi) in vds.RANGES.items():
        assert lo <= info["counts"][pace] <= hi


def test_pace_containment_in_real_registry():
    reg = yaml.safe_load(REG.read_text())["lessons"]
    for r in reg:
        assert "deep" in r["tracks"]
        if "fast7" in r["tracks"]:
            assert "core30" in r["tracks"]


def test_ds00_unknown_key(tmp_path):
    errs, _, _ = run(tmp_path, lambda r: r["lessons"][0].update(bogus=1))
    assert "DS00" in codes(errs)


def test_ds01_duplicate_id(tmp_path):
    errs, _, _ = run(tmp_path, lambda r: r["lessons"].append(deepcopy(r["lessons"][0])))
    assert "DS01" in codes(errs)


def test_ds01_prefix_mismatch(tmp_path):
    errs, _, _ = run(tmp_path, lambda r: row(r, "dbms-m5-btree").update(home_track="backend"))
    assert "DS01" in codes(errs)


def test_ds02_live_without_file(tmp_path):
    def flip(r):
        planned = [x for x in r["lessons"] if x["status"] == "planned"]
        if not planned:
            pytest.skip("every row is live")
        planned[0]["status"] = "live"

    errs, _, _ = run(tmp_path, flip)
    assert "DS02" in codes(errs)


def test_ds02_file_but_not_live(tmp_path):
    errs, _, _ = run(tmp_path, lambda r: row(r, "dbms-m5-btree").update(status="planned"))
    assert "DS02" in codes(errs)


def test_ds03_tier_differs_from_file(tmp_path):
    errs, _, _ = run(tmp_path, lambda r: row(r, "dbms-m5-btree").update(tier="B"))
    assert "DS03" in codes(errs)


def test_ds03_prereqs_differ_from_file(tmp_path):
    errs, _, _ = run(tmp_path, lambda r: row(r, "dbms-m5-btree").update(prerequisites=[]))
    assert "DS03" in codes(errs)


def test_ds04_unknown_pattern(tmp_path):
    errs, _, _ = run(tmp_path, lambda r: row(r, "dbms-m5-btree")["patterns"].update(primary="nope"))
    assert "DS04" in codes(errs)


def test_ds04_also_equals_primary(tmp_path):
    def m(r):
        x = row(r, "dbms-m5-btree")
        x["patterns"]["also"] = [x["patterns"]["primary"]]
    errs, _, _ = run(tmp_path, m)
    assert "DS04" in codes(errs)


def test_ds05_chapter_out_of_range_and_empty_warns(tmp_path):
    errs, _, _ = run(tmp_path, lambda r: row(r, "dbms-m5-btree").update(ddia_2e_chapters=[15]))
    assert "DS05" in codes(errs)
    _e, warns, _ = run(tmp_path, lambda r: row(r, "dbms-m3-sql-injection").update(ddia_2e_chapters=[]))
    assert any(w.startswith("DS05") for w in warns)


def test_ds06_missing_prerequisite(tmp_path):
    errs, _, _ = run(tmp_path, lambda r: row(r, "backend-m5-n-plus-one").update(prerequisites=["backend-m9-nope"]))
    assert "DS06" in codes(errs)


def test_ds06_cycle(tmp_path):
    def m(r):
        row(r, "backend-m5-transactions-acid")["prerequisites"] = ["backend-m5-lost-update-locking"]
    errs, _, _ = run(tmp_path, m)
    assert any(e.startswith("DS06 cycle") for e in errs)


def test_ds06_later_track(tmp_path):
    errs, _, _ = run(tmp_path, lambda r: row(r, "dbms-m10-replication-lag-guarantees").update(
        prerequisites=["backend-m5-n-plus-one"]))
    assert any(e.startswith("DS06") and "later track" in e for e in errs)


def test_ds07_fast7_not_in_core30(tmp_path):
    errs, _, _ = run(tmp_path, lambda r: row(r, "dbms-m5-btree").update(tracks=["fast7", "deep"], day30=None))
    assert "DS07" in codes(errs)


def test_ds07_count_out_of_range(tmp_path):
    def m(r):  # drop six lessons from fast7 -> 18
        n = 0
        for x in r["lessons"]:
            if "fast7" in x["tracks"] and n < 6:
                x["tracks"] = ["core30", "deep"]
                x["day7"] = None
                n += 1
    errs, _, _ = run(tmp_path, m)
    assert any(e.startswith("DS07 fast7 has") for e in errs)


def test_ds08_day7_without_membership(tmp_path):
    errs, _, _ = run(tmp_path, lambda r: row(r, "dbms-m3-writes").update(day7=3))
    assert "DS08" in codes(errs)


def test_ds08_day30_on_review_day(tmp_path):
    errs, _, _ = run(tmp_path, lambda r: row(r, "dbms-m5-btree").update(day30=12))
    assert "DS08" in codes(errs)


def test_ds08_empty_day(tmp_path):
    def m(r):
        for x in r["lessons"]:
            if x.get("day30") == 16:
                x["day30"] = 17
    errs, _, _ = run(tmp_path, m)
    assert any(e.startswith("DS08") and "day 16" in e for e in errs)


def test_ds09_prerequisite_after_lesson(tmp_path):
    def m(r):
        row(r, "backend-m5-lost-update-locking")["day7"] = 1
    errs, _, _ = run(tmp_path, m)
    assert "DS09" in codes(errs)


def test_ds10_pattern_file_mismatch(tmp_path):
    errs, _, _ = run(tmp_path, pat_mutate=lambda p: p["patterns"].pop())
    assert "DS10" in codes(errs)


def test_ds10_requires_not_earlier(tmp_path):
    def pm(p):
        p["patterns"][0]["requires"] = [p["patterns"][1]["id"]]
    errs, _, _ = run(tmp_path, pat_mutate=pm)
    assert "DS10" in codes(errs)


def test_ds10_unknown_drill(tmp_path):
    errs, _, _ = run(tmp_path, pat_mutate=lambda p: p["patterns"][0].update(drills=["nope"]))
    assert "DS10" in codes(errs)


def test_ds11_see_also_missing(tmp_path):
    errs, _, _ = run(tmp_path, lambda r: row(r, "dbms-m5-btree").update(see_also=["dbms-m99-nope"]))
    assert "DS11" in codes(errs)


def test_ds12_live_row_needs_unsupported_fixture(tmp_path):
    errs, _, _ = run(tmp_path, lambda r: row(r, "dbms-m5-btree").update(needs=["not_a_real_fixture"]))
    assert "DS12" in codes(errs)


def test_ds13_unknown_drill_and_tier_c(tmp_path):
    errs, _, _ = run(tmp_path, lambda r: row(r, "dbms-m3-writes").update(drill="nope"))
    assert "DS13" in codes(errs)
    errs, _, _ = run(tmp_path, lambda r: row(r, "dbms-m5-clustered").update(drill="index-and-plan"))
    assert "DS13" in codes(errs)


def test_ds14_chapter_without_lesson(tmp_path):
    def m(r):
        for x in r["lessons"]:
            x["ddia_2e_chapters"] = [c for c in x["ddia_2e_chapters"] if c != 11]
    errs, _, _ = run(tmp_path, m)
    assert "DS14" in codes(errs)


def test_ds15_live_lesson_not_listed(tmp_path):
    def m(r):
        r["lessons"] = [x for x in r["lessons"] if x["id"] != "dbms-m3-writes"]
        for x in r["lessons"]:
            x["prerequisites"] = [p for p in x["prerequisites"] if p != "dbms-m3-writes"] if x["status"] != "live" else x["prerequisites"]
    errs, _, _ = run(tmp_path, m)
    assert "DS15" in codes(errs)


def test_ds15_excluded_and_registered(tmp_path):
    errs, _, _ = run(tmp_path, lambda r: r["excluded"].append({"id": "dbms-m5-btree", "reason": "test only"}))
    assert "DS15" in codes(errs)


def test_report_flag_prints_chapters(capsys):
    assert vds.main(["--report"]) == 0
    out = capsys.readouterr().out
    assert "2E chapter" in out and "85 rows" in out
