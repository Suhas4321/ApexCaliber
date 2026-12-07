# OS & Concurrency Study Notes (Including Python Runtime Model)

> **Curriculum v3 note (7 Dec 2026):** these are background study notes, not rendered lesson content. The owning plan is [02_OS_AND_LINUX.md](../curriculum/02_OS_AND_LINUX.md). Concept homes follow the Concept Ownership Matrix in [MASTER_PLAN § 2](../curriculum/MASTER_PLAN.md#2-concept-ownership-matrix). Version-sensitive claims here (GIL, HTTP/3, MCP, OWASP, etc.) must be re-checked against the sprint fact-check lists before they go into a lesson.


> **Purpose:** Dedicated topic reference for ApexCaliber's Operating Systems, Concurrency, and Python Execution curriculum — connecting low-level OS execution directly to why single-server backends hit CPU, RAM, lock, and I/O bottlenecks in System Design.
> **System Design Bridge:** Connects directly to Piyush Garg's Single-Server SPOF / Worker Pool model (`https://youtu.be/lFeYU31TnQ8`) and ByteByteGo async producer/consumer decoupling (`https://youtube.com/playlist?list=PLCRMIe5FDPsd0gVs500xeOewfySTsmEjf`).

---

## 1. Visual Execution Model: Process vs. Thread vs. Coroutine

ByteByteGo-style clarity works for OS too — show memory ownership visually before introducing primitives:

```text
+---------------- Process A (Own Virtual Address Space / Heap) ----------------+
|  Code  |  Globals  |  Heap  |  [Thread 1: Stack]   [Thread 2: Stack]        |
+------------------------------------------------------------------------------+
                                     ^ shares Heap & File Descriptors (fast, needs locks!)

+---------------- Process B (Isolated Address Space) --------------------------+
|  Separate Heap -> Must use IPC (Pipes, Sockets, Redis, Queues) to share data |
+------------------------------------------------------------------------------+
```

| Execution Unit | Memory Space | Switch Cost | Best Production Workload | Main Trap |
| :--- | :--- | :--- | :--- | :--- |
| **Process** | Isolated virtual memory per process | Heavy (page tables, TLB, kernel switch) | CPU-heavy parallel tasks, crash-isolated workers (`Gunicorn/Uvicorn` workers) | High RAM footprint; IPC serialization overhead |
| **OS Thread** | Shared heap + per-thread stack | Medium (kernel scheduler) | Blocking C/JVM/Go multi-core shared-state work (or Python C-released I/O) | Race conditions, deadlocks, memory visibility bugs |
| **Coroutine (`async/await`)** | Single-threaded user-space stack frames on an Event Loop | Tiny (no kernel context switch) | Thousands of concurrent network/DB I/O connections (`FastAPI`, Node, chat/WS servers) | **Blocking the Event Loop:** One synchronous `time.sleep()` or heavy CPU loop freezes all 5,000 connected users |

---

## 2. Core OS Mechanics Every Backend Engineer Hits in Production

### 2.1 CPU Scheduling, Context Switching & Thrashing
- **Thread-per-Request Limit:** Spawning 10,000 OS threads wastes GBs of stack memory and burns CPU cores in kernel **context switching** instead of running application code.
- **Fix:** Bound worker pools (`ThreadPoolExecutor`, DB connection pools, bounded event loops) so overload creates clean backpressure instead of OOM/thrashing.

### 2.2 Synchronization Primitives (Mutex vs. Semaphore vs. Condition Variable)
- **Race Condition (Lost Update):** Two threads read `balance = 100`, both add `10`, both write `110` instead of `120`.
- **Mutex (Binary Mutual Exclusion Lock):** Strict single owner; only the thread that locked it unlocks it. Guards critical memory regions.
- **Semaphore (`N` Permits):** Counters controlling concurrent access slots (e.g., max 16 DB connections or max 4 concurrent PDF renders).

### 2.3 Deadlocks (The 4 Coffman Conditions)
Deadlock requires **all 4** simultaneously — breaking **any one** prevents it:
1. **Mutual Exclusion** — resource cannot be shared concurrently.
2. **Hold and Wait** — thread holds Resource A while waiting for Resource B.
3. **No Preemption** — OS cannot forcibly yank Resource A away.
4. **Circular Wait** — Thread 1 holds `Lock A` wants `Lock B`; Thread 2 holds `Lock B` wants `Lock A`.

**Deterministic Fix (Lock Ordering / Breaking Circular Wait):**
- Always acquire locks in a canonical global order (e.g., sort account IDs `lock(min(a, b))` before `lock(max(a, b))`), and attach lock acquisition timeouts.

---

## 3. Python Execution Model (Why Single-Process Python Scales or Stalls)

Directly powers ApexCaliber's **Python Foundations & Runtime** track:

### 3.1 The GIL (Global Interpreter Lock) in Plain English
- Standard CPython reference counting (`Py_INCREF` / `Py_DECREF`) is not lock-free across OS threads, so CPython guards Python bytecode execution with a single interpreter mutex: **only one thread executes Python bytecode at a time per process**.
- **Critical Distinction:**
  - **CPU-Bound Python (`sum(i*i ...)` / matrix math / compression):** `threading` gives **zero** speedup (often slightly slower from lock contention). Use **`multiprocessing` / separate worker processes** across CPU cores.
  - **I/O-Bound Python (HTTP calls, SQL queries, reading files):** CPython releases the GIL while waiting on OS sockets/disk — so `threading` *or* `asyncio` scales concurrently across thousands of I/O waits.

### 3.2 `asyncio` Event Loop Pitfalls (Real FastAPI Bug)
- **Trap:** Declaring `async def endpoint():` and calling blocking `requests.get(...)` or `time.sleep(2)` inside it stops the **entire Uvicorn event loop** — unrelated requests queue up and time out.
- **Rule:** Inside `async def`, every wait must be `await`ed (`httpx.AsyncClient`, `asyncpg`, `asyncio.sleep`), or offloaded via `asyncio.to_thread(...)` / a background queue worker.

---

## 4. Connection to ApexCaliber DSA & System Design

- **OS -> System Design Bridge:**
  - Why does Piyush Garg's Single-Server Monolith break at 10k connections? Exhausted file descriptors, worker threads/event loop starvation, and unpooled DB connections.
  - Why does ByteByteGo push heavy video transcoding or image resizing out of the API server? CPU-bound work starves request threads and breaches API timeouts; isolated worker processes pulled from a message queue keep API latency flat.
- **OS -> `<StoryDeck/>` 4-Card Production Incidents (Checkpoint 7):**
  1. **The Frozen Async Server (`Event Loop Blocked`)** — Adding one synchronous `requests.post()` inside an `async def` webhook froze 2,000 live users until replaced with async I/O.
  2. **Money Transfer Deadlock (`Lock Order Inversion`)** — Concurrent transfers `A -> B` and `B -> A` froze Postgres/threads until sorted lock ordering (`min(id), max(id)`) was enforced.
  3. **GIL Surprise (`8-Core VM at 12% CPU`)** — Python `ThreadPoolExecutor` for CPU-bound CSV parsing stayed stuck at 1 core throughput until swapped to `ProcessPoolExecutor` / queue workers.
