"""Tests for pure-Python leader/follower replica fixture (WO-D04 step 1)."""

import asyncio
import random

import pytest
from pydantic import ValidationError

from app.content_schema import Lab
from app.runner.dispatcher import dispatch_run
from app.runner.lab_replica import ReplicaCluster, promote
from app.runner.lab_sched import Scheduler


def test_read_your_writes_stale_then_fixed_by_position_token():
    async def run() -> None:
        c = ReplicaCluster(followers=["f1", "f2"], seed={"profile:asha": {"status": "none"}})
        assert c.positions() == {"leader": 0, "f1": 0, "f2": 0}

        # Seeded key at position 0 is fresh until overwritten.
        initial = await c.read("profile:asha", via="follower", follower="f1")
        assert initial == {"value": {"status": "none"}, "position": 0, "node": "f1", "stale": False}

        # Write advances leader to position 1; followers remain at 0.
        pos = await c.write("profile:asha", {"status": "pending"})
        assert pos == 1

        # Read without token from lagging follower returns old value and stale=True.
        no_tok = await c.read("profile:asha", via="follower", follower="f1")
        assert no_tok == {"value": {"status": "none"}, "position": 0, "node": "f1", "stale": True}

        # Read with min_position=pos and fallback="none" still flags stale=True.
        tok_none = await c.read("profile:asha", via="follower", follower="f1", min_position=pos, fallback="none")
        assert tok_none == {"value": {"status": "none"}, "position": 0, "node": "f1", "stale": True}

        # Read with min_position=pos and fallback="leader" routes to leader with fresh write.
        tok_fb = await c.read("profile:asha", via="follower", follower="f1", min_position=pos, fallback="leader")
        assert tok_fb == {"value": {"status": "pending"}, "position": 1, "node": "leader", "stale": False}

        # After replicating 1 entry to f1 (asking for 5 caps cleanly at leader=1), f1 serves fresh data.
        applied = c.replicate("f1", 5)
        assert applied == 1
        after_rep = await c.read("profile:asha", via="follower", follower="f1", min_position=pos, fallback="leader")
        assert after_rep == {"value": {"status": "pending"}, "position": 1, "node": "f1", "stale": False}

        # Mutating returned value must not corrupt stored log.
        after_rep["value"]["status"] = "hacked"
        recheck = await c.read("profile:asha", via="follower", follower="f1")
        assert recheck["value"] == {"status": "pending"}

    asyncio.run(run())


def test_monotonic_reads_broken_by_random_routing_fixed_by_sticky():
    async def run() -> None:
        c = ReplicaCluster(followers=["f1", "f2"], seed={"kyc": "draft"})
        await c.write("kyc", "pending")
        await c.write("kyc", "verified")
        c.replicate("f1", 2)  # f1 at 2 ("verified")
        c.replicate("f2", 0)  # f2 lagging at 0 ("draft")

        # Seeded RNG routing across followers moves backwards: reads f1 (pos 2) then f2 (pos 0).
        rng = random.Random(4)
        picks = [rng.choice(["f1", "f2"]), rng.choice(["f1", "f2"])]
        assert picks == ["f1", "f2"]
        r1 = await c.read("kyc", via="follower", follower=picks[0])
        r2 = await c.read("kyc", via="follower", follower=picks[1])
        assert r1["position"] == 2 and r2["position"] == 0
        assert r2["position"] < r1["position"]  # time went backwards for the user

        # Sticky routing pins user to one follower -> position never goes backwards.
        s1 = await c.read("kyc", via="follower", follower="f2")
        c.replicate("f2", 1)
        s2 = await c.read("kyc", via="follower", follower="f2")
        assert s1["position"] <= s2["position"]
        assert (s1["position"], s2["position"]) == (0, 1)

    asyncio.run(run())


def test_consistent_prefix_and_deterministic_auto_rotation():
    async def run() -> None:
        c = ReplicaCluster(followers=["f1", "f2"])
        await c.write("msg:1", "Who approved loan L-9?")
        await c.write("msg:2", "Asha approved it.")
        c.replicate("f1", 0)  # lags completely
        c.replicate("f2", 2)  # applied both question and reply

        # Auto rotation deterministically visits f1 then f2 across consecutive reads.
        q_from_f1 = await c.read("msg:1", via="auto")
        a_from_f2 = await c.read("msg:2", via="auto")
        assert q_from_f1["node"] == "f1" and q_from_f1["value"] is None
        assert a_from_f2["node"] == "f2" and a_from_f2["value"] == "Asha approved it."
        # Reading from different followers broke consistent prefix: answer seen without question.
        assert a_from_f2["value"] is not None and q_from_f1["value"] is None

        # Reading both from f2 gives the consistent prefix.
        q_from_f2 = await c.read("msg:1", via="follower", follower="f2")
        assert q_from_f2["value"] == "Who approved loan L-9?" and not q_from_f2["stale"]

    asyncio.run(run())


def test_failover_promote_and_validation_errors():
    async def run() -> None:
        c = ReplicaCluster(followers=["f1", "f2"])
        await c.write("k", "v1")
        await c.write("k", "v2")
        await c.write("k", "v3")
        c.replicate("f1", 1)
        c.replicate("f2", 3)

        assert promote(c, "f1") == {"new_leader": "f1", "lost_positions": [2, 3]}
        assert promote(c, "f2") == {"new_leader": "f2", "lost_positions": []}
        assert promote(c.positions(), "f1") == {"new_leader": "f1", "lost_positions": [2, 3]}

        with pytest.raises(ValueError):
            promote(c, "f3")
        with pytest.raises(ValueError):
            c.replicate("f1", -1)
        with pytest.raises(ValueError):
            await c.read("k", via="follower", follower=None)
        with pytest.raises(ValueError):
            await c.read("k", via="follower", follower="unknown")

    asyncio.run(run())


def test_replica_yields_to_scheduler():
    async def run() -> list[str]:
        sched = Scheduler(["A", "B"], mode="fixed", order=["A", "B", "A", "B"])
        c = ReplicaCluster(followers=["f1"], scheduler=sched)

        async def sess_a():
            p = await c.write("x", 10)
            return await c.read("x", via="follower", follower="f1", min_position=p, fallback="leader")

        async def sess_b():
            p = await c.write("x", 20)
            return await c.read("x", via="leader")

        out = await sched.run({"A": sess_a(), "B": sess_b()})
        assert c.positions() == {"leader": 2, "f1": 0}
        assert out["A"]["value"] == 20 and out["A"]["node"] == "leader" and out["A"]["stale"] is False
        assert out["B"]["value"] == 20
        return sched.trace

    assert asyncio.run(run()) == ["A", "B", "A", "B"]


def test_replica_e2e_harness_and_schema_validation():
    code = """
from fastapi import FastAPI
from replica import cluster

app = FastAPI()

@app.post("/kyc")
async def update_kyc():
    pos = await cluster.write("kyc:asha", {"status": "pending"})
    return {"pos": pos}

@app.get("/kyc")
async def get_kyc(min_pos: int | None = None, fb: str = "none"):
    return await cluster.read("kyc:asha", via="follower", follower="f1", min_position=min_pos, fallback=fb)
"""
    lab = Lab.model_validate({
        "domain": "fintech kyc",
        "fixtures": ["replica"],
        "scenarios": [
            {
                "name": "kyc read your writes with replicate and replica_state",
                "replica": {"followers": ["f1", "f2"], "seed": {"kyc:asha": {"status": "none"}}},
                "steps": [
                    {"request": {"method": "POST", "path": "/kyc"}, "expect": {"status": 200, "json_equals": {"pos": 1}}},
                    {"request": {"method": "GET", "path": "/kyc"}, "expect": {"status": 200, "json_subset": {"node": "f1", "stale": True, "value": {"status": "none"}}}},
                    {"request": {"method": "GET", "path": "/kyc", "params": {"min_pos": "1", "fb": "leader"}}, "expect": {"status": 200, "json_subset": {"node": "leader", "stale": False, "value": {"status": "pending"}}}},
                    {"replicate": {"follower": "f1", "n": 1}},
                    {"request": {"method": "GET", "path": "/kyc", "params": {"min_pos": "1", "fb": "leader"}}, "expect": {"status": 200, "json_subset": {"node": "f1", "stale": False, "value": {"status": "pending"}}}},
                ],
                "replica_state": {"leader": 1, "f1": 1, "f2": 0},
            }
        ],
    }).model_dump()

    res = dispatch_run("fastapi_lab", code, {"lab": lab}, {}, [])
    assert res["compile_error"] is None
    assert res["results"][0]["passed"] is True, res["results"][0]["actual"]

    # Scenario referencing unknown follower or missing `replica` in fixtures must fail validation.
    with pytest.raises(ValidationError, match="replica"):
        Lab.model_validate({
            "domain": "fintech kyc",
            "fixtures": [],
            "scenarios": [{
                "name": "missing fixture",
                "replica": {"followers": ["f1"]},
                "steps": [{"replicate": {"follower": "f1", "n": 1}}],
                "replica_state": {"f1": 0},
            }],
        })

    with pytest.raises(ValidationError, match="unknown follower"):
        Lab.model_validate({
            "domain": "fintech kyc",
            "fixtures": ["replica"],
            "scenarios": [{
                "name": "bad follower step",
                "replica": {"followers": ["f1"]},
                "steps": [{"replicate": {"follower": "f9", "n": 1}}],
                "replica_state": {"f1": 0},
            }],
        })
