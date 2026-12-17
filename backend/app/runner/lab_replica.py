"""Pure-Python leader/follower replication teaching model.

Self-contained (standard library only, no `app.*` imports, no relative imports, no wall clock)
so `lab_harness.py` can import it under `python -I` and tests can import it as
`app.runner.lab_replica`.

Teaching model (not a real replication engine):
- Lag is represented strictly as a count of applied log entries (`1, 2, 3, ...`), never milliseconds.
- Models an append-only leader log, follower applied positions, read-your-writes position
  tokens (`min_position` + `fallback`), deterministic round-robin (`auto`), and failover loss.
- Real engines additionally handle replication log formats (WAL/binlog), transport retries,
  network partitions, fencing, and consensus.
"""

from __future__ import annotations

import copy
from collections.abc import Sequence
from typing import Any


class ReplicaCluster:
    """In-memory single-leader replication cluster measured in log positions."""

    def __init__(
        self,
        *,
        followers: Sequence[str] = (),
        seed: dict[str, Any] | None = None,
        scheduler: Any = None,
    ) -> None:
        follower_list = list(followers)
        if len(set(follower_list)) != len(follower_list):
            raise ValueError("follower names must be unique")
        if "leader" in follower_list:
            raise ValueError("follower cannot be named 'leader'")

        self._scheduler = scheduler
        self._follower_names: list[str] = follower_list
        self._follower_pos: dict[str, int] = {name: 0 for name in follower_list}
        self._leader_pos: int = 0
        self._seed: dict[str, Any] = {k: copy.deepcopy(v) for k, v in (seed or {}).items()}
        self._log: list[tuple[int, str, Any]] = []
        self._leader_key_pos: dict[str, int] = {k: 0 for k in self._seed}
        self._auto_idx: int = 0

    async def _step(self) -> None:
        if self._scheduler is not None:
            sid = self._scheduler.current_session()
            if sid is not None:
                await self._scheduler.step(sid)

    def _value_at(self, key: str, pos: int) -> Any:
        for entry_pos, entry_key, entry_val in reversed(self._log):
            if entry_pos <= pos and entry_key == key:
                return copy.deepcopy(entry_val)
        if key in self._seed:
            return copy.deepcopy(self._seed[key])
        return None

    async def write(self, key: str, value: Any) -> int:
        """Append one entry on the leader and return its log position (1, 2, 3...)."""
        await self._step()
        self._leader_pos += 1
        stored = copy.deepcopy(value)
        self._log.append((self._leader_pos, key, stored))
        self._leader_key_pos[key] = self._leader_pos
        return self._leader_pos

    def replicate(self, follower: str, n: int = 1) -> int:
        """Advance `follower` by up to `n` log entries (capped at the leader position)."""
        if follower not in self._follower_pos:
            raise ValueError(f"unknown follower {follower!r}")
        if n < 0:
            raise ValueError("n must be >= 0")
        self._follower_pos[follower] = min(self._leader_pos, self._follower_pos[follower] + n)
        return self._follower_pos[follower]

    async def read(
        self,
        key: str,
        *,
        via: str = "follower",
        follower: str | None = None,
        min_position: int | None = None,
        fallback: str = "none",
    ) -> dict[str, Any]:
        """Read `key` from leader, named follower, or deterministic round-robin (`auto`)."""
        await self._step()
        if via not in ("leader", "follower", "auto"):
            raise ValueError(f"invalid read routing via={via!r}")
        if fallback not in ("none", "leader"):
            raise ValueError(f"invalid fallback={fallback!r}")

        if via == "leader":
            return {
                "value": self._value_at(key, self._leader_pos),
                "position": self._leader_pos,
                "node": "leader",
                "stale": False,
            }

        if via == "follower":
            if follower is None or follower not in self._follower_pos:
                raise ValueError(f"unknown or missing follower {follower!r}")
            target = follower
        else:
            if not self._follower_names:
                raise ValueError("no followers available for via='auto'")
            target = self._follower_names[self._auto_idx % len(self._follower_names)]
            self._auto_idx += 1

        f_pos = self._follower_pos[target]
        if min_position is not None and f_pos < min_position:
            if fallback == "leader":
                return {
                    "value": self._value_at(key, self._leader_pos),
                    "position": self._leader_pos,
                    "node": "leader",
                    "stale": False,
                }
            return {
                "value": self._value_at(key, f_pos),
                "position": f_pos,
                "node": target,
                "stale": True,
            }

        l_key_pos = self._leader_key_pos.get(key, 0)
        return {
            "value": self._value_at(key, f_pos),
            "position": f_pos,
            "node": target,
            "stale": f_pos < l_key_pos,
        }

    def positions(self) -> dict[str, int]:
        """Return applied log positions `{leader: int, <follower>: int, ...}`."""
        return {"leader": self._leader_pos, **self._follower_pos}


def promote(cluster_state: ReplicaCluster | dict[str, Any], follower: str) -> dict[str, Any]:
    """Failover helper: promote `follower` and report acknowledged leader positions not yet applied."""
    if isinstance(cluster_state, ReplicaCluster):
        if follower not in cluster_state._follower_pos:
            raise ValueError(f"unknown follower {follower!r}")
        leader_pos = cluster_state._leader_pos
        follower_pos = cluster_state._follower_pos[follower]
    elif isinstance(cluster_state, dict):
        if "leader" not in cluster_state:
            raise ValueError("cluster_state dict must include 'leader' position")
        leader_pos = int(cluster_state["leader"])
        followers_map = (
            cluster_state["followers"]
            if isinstance(cluster_state.get("followers"), dict)
            else cluster_state
        )
        if follower == "leader" or follower not in followers_map:
            raise ValueError(f"unknown follower {follower!r}")
        follower_pos = int(followers_map[follower])
    else:
        raise TypeError("cluster_state must be a ReplicaCluster or a dict")

    lost_positions = list(range(follower_pos + 1, leader_pos + 1))
    return {"new_leader": follower, "lost_positions": lost_positions}


class ClusterProxy:
    """Proxy installed as `replica.cluster` so learner imports follow the active scenario."""

    def __init__(self) -> None:
        self._target: ReplicaCluster | None = None

    def bind(self, target: ReplicaCluster) -> None:
        self._target = target

    def _current(self) -> ReplicaCluster:
        if self._target is None:
            self._target = ReplicaCluster()
        return self._target

    async def write(self, key: str, value: Any) -> int:
        return await self._current().write(key, value)

    def replicate(self, follower: str, n: int = 1) -> int:
        return self._current().replicate(follower, n)

    async def read(
        self,
        key: str,
        *,
        via: str = "follower",
        follower: str | None = None,
        min_position: int | None = None,
        fallback: str = "none",
    ) -> dict[str, Any]:
        return await self._current().read(
            key,
            via=via,
            follower=follower,
            min_position=min_position,
            fallback=fallback,
        )

    def positions(self) -> dict[str, int]:
        return self._current().positions()


cluster = ClusterProxy()
