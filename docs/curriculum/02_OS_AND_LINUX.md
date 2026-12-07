# Sprint 2A/2B — OS & Linux

> **Status:** blueprint drafted (7 Dec 2026). **STOP: needs owner approval.** Sprint 2A (M1–M3) runs and is verified before 2B (M4–M6) starts.
> **Track:** `os` · **Citadel ID (kept):** `os_concurrency` → display name **"OS & Linux"**.
> **Track rule:** **no coding puzzles.** Learning happens through simulators, Mermaid diagrams, Command Scenario Cards (simulated output), and interview decks.
> **Depends on:** Sprint 0 (renderer, `InterleavingSimulator`, the `os-m3-race-conditions` slice).

---

## 1. Module & lesson plan

### Sprint 2A

| Module | Lesson ID | Concept | Tier | Prereqs |
| :--- | :--- | :--- | :---: | :--- |
| **M1 Kernel Foundations** | `os-m1-role-of-os` | What an OS does (resource manager, abstraction, protection) | B | — |
| | `os-m1-kernel-architectures` | Monolithic vs micro vs hybrid (1 card) | C | `os-m1-role-of-os` |
| | `os-m1-user-kernel-mode` | User vs kernel mode, privilege rings, mode switch | B | `os-m1-role-of-os` |
| | `os-m1-syscalls` | System calls vs library calls (`write` vs `printf`) | B | `os-m1-user-kernel-mode` |
| | `os-m1-interrupts-traps` | Interrupts, traps, exceptions | B | `os-m1-user-kernel-mode` |
| | `os-m1-fork-exec` | `fork` / `exec` / `wait` | B | `os-m1-syscalls` |
| | `os-m1-signals` | Signals; `SIGTERM` vs `SIGKILL` (graceful shutdown) | B | `os-m1-fork-exec` |
| **M2 Processes, Threads & Scheduling** | `os-m2-program-vs-process` | Program vs process | B | `os-m1-fork-exec` |
| | `os-m2-memory-layout` | Process memory layout: text, data, heap, stack; leaks; stack overflow | B | `os-m2-program-vs-process` |
| | `os-m2-process-states` | Process states & transitions | B | `os-m2-program-vs-process` |
| | `os-m2-zombie-orphan` | Zombie vs orphan processes | C | `os-m2-process-states`, `os-m1-signals` |
| | `os-m2-context-switch` | Context-switch cost (registers, TLB/cache effects) | B | `os-m2-process-states` |
| | `os-m2-process-vs-thread` | Process vs thread (shared heap, separate stacks) | B | `os-m2-memory-layout` |
| | `os-m2-scheduling` | FCFS, SJF, Round Robin (quantum trade-offs), Priority | B **+ RoundRobinSimulator** (D5) | `os-m2-context-switch` |
| | `os-m2-starvation-aging` | Starvation & aging | C | `os-m2-scheduling` |
| **M3 Sync, Deadlocks & IPC** | `os-m3-race-conditions` | Race conditions & critical sections (**Sprint 0 slice**) | **A** | `os-m2-process-vs-thread` |
| | `os-m3-mutex-semaphore-monitor` | Mutex vs semaphore vs monitor (condition variables) | B | `os-m3-race-conditions` |
| | `os-m3-spinlocks-atomics-cas` | Spinlocks, atomics, compare-and-swap | B | `os-m3-mutex-semaphore-monitor` |
| | `os-m3-producer-consumer` | Producer–Consumer (bounded buffer) | **A** | `os-m3-mutex-semaphore-monitor` |
| | `os-m3-reader-writer` | Readers–Writers (quick card) | C | `os-m3-mutex-semaphore-monitor` |
| | `os-m3-dining-philosophers` | Dining Philosophers (quick card) | C | `os-m3-deadlock` |
| | `os-m3-deadlock` | Deadlock: 4 Coffman conditions; prevention vs avoidance vs detection | **A** | `os-m3-mutex-semaphore-monitor` |
| | `os-m3-bankers` | Banker's algorithm (1 card) | C | `os-m3-deadlock` |
| | `os-m3-priority-inversion` | Priority inversion & inheritance | B | `os-m2-scheduling`, `os-m3-mutex-semaphore-monitor` |
| | `os-m3-ipc` | IPC: pipes, shared memory, message queues | B | `os-m2-process-vs-thread` |
| | `os-m3-sockets` | Sockets (one-liner) → `See also` Networking M3 | C | `os-m3-ipc` |

### Sprint 2B

| Module | Lesson ID | Concept | Tier | Prereqs |
| :--- | :--- | :--- | :---: | :--- |
| **M4 Memory, I/O & Storage** | `os-m4-virtual-memory` | Virtual memory & address translation | B | `os-m2-memory-layout` |
| | `os-m4-paging-vs-segmentation` | Paging vs segmentation (1 contrast card) | C | `os-m4-virtual-memory` |
| | `os-m4-fragmentation` | Internal vs external fragmentation | C | `os-m4-paging-vs-segmentation` |
| | `os-m4-page-tables-tlb` | Page tables & TLB | B | `os-m4-virtual-memory` |
| | `os-m4-page-faults` | Demand paging, page faults, FIFO vs LRU, thrashing | **A** (**LRUPageFaultSimulator**) | `os-m4-page-tables-tlb` |
| | `os-m4-copy-on-write` | Copy-on-write (why `fork` is cheap) | B | `os-m4-virtual-memory`, `os-m1-fork-exec` |
| | `os-m4-fd-select-poll-epoll` | File descriptors; `select` / `poll` / `epoll` (bridge to asyncio & Nginx) | B | `os-m3-ipc` |
| | `os-m4-disk-scheduling` | Disk scheduling (1 card) + NVMe reality check | C | `os-m4-fd-select-poll-epoll` |
| **M5 Python Concurrency Bridge** | `os-m5-concurrency-vs-parallelism` | Concurrency vs parallelism | B | `os-m2-process-vs-thread` |
| | `os-m5-gil-free-threading` | The GIL: CPU-bound vs I/O-bound; free-threaded builds (**as of Dec 2026**) | B | `os-m5-concurrency-vs-parallelism`, `os-m3-race-conditions` |
| | `os-m5-threading-multiprocessing-asyncio` | `threading` vs `multiprocessing` vs `asyncio` (event loop on `epoll`) | B | `os-m5-gil-free-threading`, `os-m4-fd-select-poll-epoll` |
| **M6 Practical Linux** | `os-m6-filesystem-hierarchy` | FHS: `/etc`, `/var`, `/proc`, `/tmp`… | C | `os-m1-role-of-os` |
| | `os-m6-permissions` | `chmod`, `chown`, rwx bits, users/groups | B (Command Cards) | `os-m6-filesystem-hierarchy` |
| | `os-m6-inodes-links` | Inodes, hard vs soft links | B | `os-m6-filesystem-hierarchy` |
| | `os-m6-process-tools` | `ps`, `top`/`htop`, `kill`, `lsof`, `grep` | B (Command Cards) | `os-m1-signals`, `os-m4-fd-select-poll-epoll` |
| | `os-m6-pipes-redirection` | Pipes & redirection (`|`, `>`, `2>&1`) | C | `os-m3-ipc` |
| | `os-m6-systemd-journalctl` | `systemd` units, `journalctl` | B (Command Cards) | `os-m6-process-tools` |
| | `os-m6-disk-memory-tools` | `df`, `du`, `free`, swap | B (Command Cards) | `os-m4-page-faults` |
| | `os-m6-cron` | `cron` scheduling | C | `os-m6-systemd-journalctl` |
| | `os-m6-namespaces-cgroups` | Namespaces & cgroups (1 card bridging to Docker) | B | `os-m6-process-tools`, `os-m4-virtual-memory` |

**No** `curl/dig/ss/ssh/tcpdump/ping` in this track; Networking owns those.

**Proposed Tier A (4):** `os-m3-race-conditions` (Sprint 0), `os-m3-producer-consumer`, `os-m3-deadlock`, `os-m4-page-faults`. **Round Robin** is Tier B with an optional simulator (decision D5), so the cap holds.

### Simulator intent

- **RoundRobinSimulator** (2A): 3–4 processes with burst times; quantum slider; context-switch cost toggle; Gantt strip plus average waiting/turnaround. *Predict:* "Quantum → very large: which algorithm does RR become?" → FCFS. *Predict 2:* "Quantum → tiny with switch cost 1: does throughput go up or down?"
- **Producer–Consumer** (Tier A): reuses `InterleavingSimulator` mechanics. Buffer of N slots; `empty`/`full` semaphores plus a mutex; a toggle removes each primitive in turn. *Predict:* "Remove the mutex; can two producers write the same slot?"
- **DeadlockSimulator** (2A, Tier A): a resource-allocation graph in React Flow; the learner grants/requests; cycle detection highlights the 4 Coffman conditions with icons and labels. *Predict:* "Impose lock ordering A before B; can the cycle form?" (This **replaces** the archived `deadlock-cycle-detector` and `hierarchical-lock-order-resolver` puzzles.)
- **LRUPageFaultSimulator** (2B, Tier A): a reference string, frame count, and FIFO/LRU switch; a fault counter; a thrashing view when the working set exceeds the frames. *Predict:* "FIFO with 3 → 4 frames on string 1,2,3,4,1,2,5,1,2,3,4,5: do faults go down?" → no; Belady's anomaly (9 → 10). Verify the numbers when authoring.

---

## 2. Migration Table (real data, 7 Dec 2026)

Progress check: **no `os_concurrency` question has any progress/submission/draft row** in the local DB. Lesson `os-process` has a **mastered** progress row, so it must migrate via alias.

### 2.1 Questions (all 14). Directive: archive the LeetCode-style OS puzzles; no coding puzzles in this track.

| old_id | world | title | action | reason |
| :--- | :--- | :--- | :--- | :--- |
| `deterministic-interleaving-counter` | W26 | Deterministic Interleaving Counter | **archive** | Named by directive. Replaced by `InterleavingSimulator` (Sprint 0) |
| `hierarchical-lock-order-resolver` | W27 | Hierarchical Lock Order Resolver | **archive** | Named by directive. Replaced by DeadlockSimulator lock-ordering mode |
| `deadlock-cycle-detector` | W27 | Resource Allocation Graph Deadlock Detection | **archive** | Named by directive. Replaced by DeadlockSimulator |
| `processes-vs-threads-memory` | W19 | Thread Race Conditions & Mutex Locks | archive | Coding puzzle; covered by `os-m3-race-conditions` + `os-m2-process-vs-thread` |
| `memory-isolation-threads-vs-processes` | W19 | Thread Shared Heap vs Process Memory Isolation | archive | Coding puzzle; covered by `os-m2-process-vs-thread` |
| `context-switch-cost-model` | W19 | Thread vs Process Context Switch Cost Model | archive | Coding puzzle; covered by `os-m2-context-switch` + RoundRobinSimulator switch cost |
| `mutex-protected-counter` | W26 | Mutex-Protected Atomic Counter | archive | Coding puzzle; covered by the slice's lock toggle |
| `concurrency-vs-parallelism-cores` | W26 | Concurrency vs Parallelism Multi-Core Model | archive | Coding puzzle; covered by `os-m5-concurrency-vs-parallelism` |
| `bounded-semaphore-simulator` | W27 | Bounded Semaphore Permit Management | archive | Coding puzzle; covered by Producer–Consumer |
| `virtual-memory-page-replacement` | W42 | Virtual Memory Page Replacement & Thrashing | archive | Coding puzzle; replaced by LRUPageFaultSimulator |
| `python-gil-contention` | W28 | Python GIL: CPU-Bound vs I/O Workloads | **migrate → `python_data`** (new world "Python Concurrency Labs") | Real Python practice; keeps hands-on value outside the OS track. **Needs owner OK (Q2)**; otherwise archive |
| `thread-vs-process-pool-advisor` | W28 | ThreadPool vs ProcessPool Workload Advisor | migrate → `python_data` (same world) | Same reasoning (Q2) |
| `asyncio-event-loop-semaphore` | W29 | Asyncio Concurrency Throttling with Semaphores | migrate → `python_data` (same world) | Same reasoning (Q2) |
| `single-flight-cache-lock` | W30 | Single-Flight Lock & Stampede Prevention | archive | Duplicate of `redis-cache-stampede-mutex` (kept as a DBMS M6 lab); stampede is owned by DBMS M6 |

### 2.2 Worlds

| old_id | title | action | reason |
| :--- | :--- | :--- | :--- |
| W19 `os-concurrency` | Processes & Threads | archive | Empty after § 2.1 |
| W26 `concurrency-race-conditions` | Concurrency vs Parallelism | archive | Empty |
| W27 `locks-deadlocks` | Locks, Semaphores & Deadlocks | archive | Empty |
| W28 `gil-thread-pools` | GIL & Thread/Process Pools | archive | Questions move to `python_data` |
| W29 `asyncio-event-loop` | Asyncio Event Loop | archive | Question moves to `python_data` |
| W30 `production-concurrency-boss` | Production Concurrency Boss | archive | Its only question is archived |
| W42 `virtual-memory-paging` | Virtual Memory & Paging | archive | Empty |

**Consequence:** the OS citadel becomes **lessons-only** (no practice worlds). `citadels[os_concurrency].tiers/edges` become empty. The citadel and track pages must render modules instead of a world map; this is flagged for the UI pass. Counters become lesson counts.

### 2.3 Concept lessons (all 10)

| old_id | title | action | reason |
| :--- | :--- | :--- | :--- |
| `os-process` | What is a process? | migrate → `os-m2-program-vs-process` | **Has mastered progress** → alias required |
| `os-thread` | What is a thread? | migrate → `os-m2-process-vs-thread` | Same concept |
| `os-race` | Why can two increments become one? | migrate → `os-m3-race-conditions` | Done in Sprint 0 |
| `os-mutex` | What does a mutex protect? | migrate → `os-m3-mutex-semaphore-monitor` | Merged with semaphore (many-to-one alias) |
| `os-semaphore` | What if several workers may enter, but not everyone? | migrate → `os-m3-mutex-semaphore-monitor` | Merged; its 2-permit model feeds Producer–Consumer |
| `os-scheduling` | How can one CPU run many apps? | migrate → `os-m2-scheduling` | Upgraded with RoundRobinSimulator |
| `os-virtual-memory` | Why does each process see its own memory? | migrate → `os-m4-virtual-memory` | Same concept (2B) |
| `os-deadlock` | How can two workers wait forever? | migrate → `os-m3-deadlock` | Upgraded to Tier A |
| `os-files` | What does saving a file actually involve? | migrate → `os-m4-fd-select-poll-epoll` | Descriptor half kept; durability/`fsync` becomes a Tier C note in the same lesson |
| `os-async` | When should one task let another run? | migrate → `os-m5-threading-multiprocessing-asyncio` | Same concept, now tied to `epoll` |

Modules `os-foundations`, `os-systems`, and `os-coordination-and-io` are archived after migration.

**Cross-track edges to rewrite** (via alias): `db-isolation → os-race` becomes `→ os-m3-race-conditions`; `db-pages → os-files` becomes `→ os-m4-fd-select-poll-epoll`. Both still respect the track order (DBMS is after OS).

---

## 3. Concept ownership (this track)

Owns: `kernel-modes`, `syscalls`, `signals`, `process`, `thread`, `scheduling`, `race-condition`, `critical-section`, `mutex-semaphore-monitor`, `atomics-cas`, `producer-consumer`, `deadlock`, `priority-inversion`, `ipc`, `virtual-memory`, `paging`, `page-faults`, `copy-on-write`, `select-poll-epoll`, `event-loop-mechanism`, `gil-free-threading`, `cli-os-tools`, `namespaces-cgroups`.
`See also`: Sockets → Networking M3; DB deadlocks and isolation → DBMS M6; `def` vs `async def` → FastAPI; Docker → Infra.

---

## 4. Definition of Done

Sprint 0 gates, plus: 2A has 2 new Tier A lessons (Producer–Consumer, Deadlock) plus the RR simulator; 2B has the LRU simulator · all 14 OS questions archived or migrated and their URLs redirect · OS citadel shows modules (no dangling world nodes) · `as_of: 2026-12` on the GIL lesson and any scheduler-version claim · Command Cards clearly say "simulated output" · browser checks for every simulator (1440/390, reduced motion, console clean).

---

## 5. Sources & fact-check list

| Claim | Source | Notes / as of Dec 2026 |
| :--- | :--- | :--- |
| Coffman's four necessary conditions | Coffman, Elphick & Shoshani 1971; OSTEP ch. 32 | |
| Banker's algorithm (avoidance) | Dijkstra; Silberschatz ch. 8 | 1 card only |
| `SIGKILL` and `SIGSTOP` cannot be caught or ignored; `SIGTERM` can | `signal(7)` man page | |
| Zombie = exited child not yet reaped by `wait`; orphan = parent exited, reparented to init/subreaper | `wait(2)`, `prctl(2)` (`PR_SET_CHILD_SUBREAPER`) | |
| Round-robin: large quantum → FCFS; small quantum → switch overhead dominates | OSTEP ch. 7 | |
| Linux default scheduler | Kernel docs | **EEVDF replaced CFS as the default fair scheduler in Linux 6.6 (2023).** Verify before stating; keep it to one sentence |
| Priority inversion; Mars Pathfinder (1997) | Mike Jones, "What really happened on Mars?" (Glenn Reeves' account) | A **real, citable public incident**: the one place in this track where a `cited` scenario is appropriate |
| Belady's anomaly (FIFO can fault more with more frames) | Belady, Nelson & Shedler 1969; OSTEP ch. 22 | Verify the example string's numbers |
| `fork` uses copy-on-write | `fork(2)` | |
| `epoll` is Linux-specific (kqueue on BSD/macOS); readiness-based; level- vs edge-triggered | `epoll(7)` | Python `selectors.DefaultSelector` picks epoll on Linux |
| NVMe uses many deep hardware queues; Linux multi-queue block layer (`none`/`mq-deadline`) | Kernel block-layer docs | Reality check: classic elevator algorithms matter less on SSD/NVMe |
| GIL / free-threading | PEP 703, PEP 779, Python 3.14/3.15 "What's New" | **As of Dec 2026:** free-threaded CPython is **officially supported but not the default** (PEP 779, accepted for 3.14, Jun 2025). **Python 3.15 (released Oct 2026)** keeps the GIL in the default build, adds a stable ABI for free-threaded builds, and the official macOS installer now installs free-threading support by default. Teach: "the standard `python` still has a GIL; `python3.14t`/`3.15t` builds don't; C extensions must opt in." |
| `x += 1` is not atomic even under the GIL | Python docs / CPython FAQ | See 00_FOUNDATION § 9 |
| Namespaces isolate *what a process sees*; cgroups limit *what it can use* | `namespaces(7)`, `cgroups(7)` | Bridges to Infra Docker |

---

## 6. Open questions

1. Approve the 4 Tier A picks and Round Robin as Tier B + simulator?
2. The 3 Python-runtime questions (`python-gil-contention`, `thread-vs-process-pool-advisor`, `asyncio-event-loop-semaphore`): migrate to a `python_data` "Python Concurrency Labs" world, or archive?
3. OS citadel becoming lessons-only: OK for now (the UI pass will design the module view)?
