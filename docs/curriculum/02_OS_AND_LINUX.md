# Sprint 2 — OS & Linux

> **Status:** blueprint **v2** approved 10 Dec 2026 (§ 11); building M0 → M9. It replaces the 7 Dec draft, and keeps that draft's migration tables (§ 9) with the IDs remapped.
> **Track:** `os` · **Citadel ID (kept):** `os_concurrency`, display name **"OS & Linux"**.
> **Track rule (kept):** no coding puzzles. Learning happens through simulators, flow diagrams, Command Scenario Cards (simulated output), numeric checks and interview decks.
> **Teaching method:** the same as GenAI. The 10-step arc, the two depths and the learner-psychology rules in [01_GENAI.md § 2](./01_GENAI.md) apply to every lesson here, as do the four new lesson fields (`resources`, `deck.followup`, `engineer_note`, `deeper`). Step 7 is "**Backend engineer must know**" in this track.
>
> This file holds intent, order and decisions only. Lesson text goes in `content/os/` (PEDAGOGY_GUIDE rule).

---

## 1. What the research says (10 Dec 2026)

**Who asks OS questions, and how.**
- **Backend and SRE roles** ask OS questions mostly through Linux and concurrency: processes vs threads, I/O handling, resource limits, and "the server is slow, what do you check?" Production servers run Linux, so Linux troubleshooting dominates ([DataInterview](https://www.datainterview.com/blog/linux-interview-questions), [KodeKloud](https://kodekloud.com/blog/linux-interview-questions/), [golinuxcloud](https://www.golinuxcloud.com/operating-system-interview-questions/)).
- **Campus and service-company rounds** (common for freshers in India) ask classic theory: scheduling with numbers (average waiting time), page replacement counts, semaphores, Banker's algorithm, deadlock conditions, thrashing ([Naukri](https://www.naukri.com/blog/operating-system-interview-questions/), [Unstop](https://unstop.com/blog/operating-system-interview-questions), [InterviewBit-style lists on LeetCode Discuss](https://leetcode.com/discuss/interview-question/operating-system/5873921/Top-17-OS-interview-questions-with-answers)).
- **Questions that appear in almost every list:**
  - process vs thread (and what threads share);
  - mutex vs semaphore;
  - deadlock: the 4 conditions, and prevention vs avoidance;
  - virtual memory, paging, page faults, thrashing;
  - context switch and its cost;
  - CPU scheduling algorithms;
  - zombie and orphan processes;
  - user mode vs kernel mode, system calls.
- **Applied questions that keep appearing for backend roles:**
  - "`kill -9` vs `kill`: why does graceful shutdown matter?";
  - "Too many open files: what is a file descriptor?";
  - "Python threads didn't speed up my CPU work: why?";
  - "How does one Node/asyncio process handle 10,000 connections?" (epoll);
  - "The box is slow: walk me through the first minute" ([Brendan Gregg's 60-second checklist](https://www.brendangregg.com/linuxperf.html)).

**Caveat.** These are prep sites, not hiring surveys, so the lessons say "commonly asked", never "most asked". None of them cite interviewer data.

**What the 7 Dec draft got right:** the topic list, the Tier A picks, no coding puzzles, the Linux module, and the Python bridge.

**What it missed:**
- **No teaching method.** No analogies, stories, real-life uses, interview ladders or go-deeper links.
- **No order for beginners.** It started with "kernel architectures" before the learner knows why an OS matters.
- **Missing topics:** the OOM killer and memory leaks, the page cache and `fsync`, stack vs heap, livelock, a "debug a slow server" lesson, and an interview map for both kinds of rounds.
- **Numbers.** Campus rounds ask you to *compute* things (waiting times, fault counts). The draft had no numeric practice.

---

## 2. How lessons teach

Same arc, depths, levels, routes and psychology rules as [01_GENAI § 2](./01_GENAI.md). Additions for this track:

- **Step 7 = "Backend engineer must know".** At most 2 sentences. Example: "Docker sends SIGTERM, waits 10 s, then SIGKILL. If your app ignores SIGTERM, every deploy drops in-flight requests."
- **Numeric checks.** Where campus rounds compute something (scheduling, page faults, Banker's), the check gives a tiny table and asks for the number. The explanation shows the working step by step. These are checks, not coding puzzles.
- **Command Scenario Cards** (PEDAGOGY_GUIDE § 3) in the Linux module: a situation, a command, a **simulated** output and how to read it. They are labelled "simulated output" every time.
- **Two interview flavours in the ladder.** Where they differ, the deck has one card for the theory round ("Define thrashing") and one for the backend round ("Your service gets slower as traffic grows and the disk light is on: what's happening?").

**Levels:** Beginner (understand it), Builder (job-ready), Advanced (stand out).
**Routes:** ★ fast track (21 lessons) · Builder route (all Beginner and Builder) · Full route.

---

## 3. Lesson plan, beginner to advanced

Columns:
- **Lvl:** B = Beginner, J = Builder, A = Advanced.
- **Tier:** A = flagship with a simulator; B = full arc; C = card.
- **Deeper:** keys into § 7.

★ marks the fast track.

### M0 · Start here: why an OS matters to you

| ID | Lesson | Lvl | Tier | Backend angle | Analogy | Visual | Deeper |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- |
| `os-m0-what-an-os-does` ★ | What an OS does: shares the CPU, memory and disk fairly and safely between programs | B | B | Every server bug you'll debug (slow, out of memory, too many files) is the OS saying no | A hotel manager: assigns rooms, keeps guests out of each other's rooms, runs the shared lifts | Flow: apps → OS → hardware | R1, R2 |
| `os-m0-user-kernel-mode` ★ | User mode vs kernel mode, and why one bit in the CPU protects the system | B | B | Why a crashing app doesn't crash the server | Staff-only doors in the hotel | Flow (two zones) | R3 |
| `os-m0-syscalls` ★ | System calls: how a program asks the OS for anything (`read`, `write`, `open`); library call vs syscall | B | B | `strace` shows what your app really asks for | Asking reception instead of walking into the kitchen | Flow (`print` → `write` → kernel → screen) | R15 |
| `os-m0-kernel-types` | Monolithic vs microkernel vs hybrid (Linux, macOS, Windows) | J | C | Rarely asked beyond the names | — | Table | R2 |

### M1 · Processes: programs that are running

| ID | Lesson | Lvl | Tier | Backend angle | Analogy | Visual | Deeper |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- |
| `os-m1-program-vs-process` ★ | Program vs process: the recipe vs the cooking | B | B | One app binary, many worker processes (Gunicorn, Uvicorn workers) | Recipe book vs a meal being cooked | Flow | R4 |
| `os-m1-memory-layout` | A process's memory: code, data, heap, stack; stack vs heap; stack overflow and leaks | B | B | Deep recursion crashes; a leak grows the heap until the OOM killer arrives (M5) | Desk (stack, small and tidy) vs storeroom (heap, big and messy) | Layered figure | R5 |
| `os-m1-process-states` | Process states: new, ready, running, waiting, done | B | B | "Waiting" is where I/O-bound servers spend most of their life | A clinic: waiting room, doctor's room, sent for an X-ray | Flow (state machine) | R2 |
| `os-m1-fork-exec-wait` ★ | `fork`, `exec`, `wait`: how Linux starts every process | J | B | How your shell, Docker and Gunicorn launch things | Photocopy the employee, then hand the copy a new job description | Flow | R6 |
| `os-m1-signals` ★ | Signals: SIGTERM vs SIGKILL vs SIGINT; graceful shutdown | J | B | Docker/Kubernetes send SIGTERM, wait, then SIGKILL; ignore it and deploys drop requests | Closing-time announcement vs a power cut | Flow (timeline) | R16, R17 |
| `os-m1-zombie-orphan` | Zombie and orphan processes; PID 1 in containers | J | C | A container whose PID 1 never reaps children fills up with zombies | A guest who checked out but whose bill was never closed | — | R18 |

### M2 · Threads and scheduling

| ID | Lesson | Lvl | Tier | Backend angle | Analogy | Visual | Deeper |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- |
| `os-m2-process-vs-thread` ★ | Process vs thread: what threads share (heap, files) and don't (stack, registers) | B | B | The #1 OS interview question; also why threads can corrupt each other's data | Separate kitchens vs cooks sharing one kitchen | Side-by-side figure | R7, R8 |
| `os-m2-concurrency-vs-parallelism` ★ | Concurrency vs parallelism | B | B | asyncio is concurrent on one core; multiprocessing is parallel | One cook juggling 3 dishes vs 3 cooks | Timeline figure | R8 |
| `os-m2-context-switch` | Context switch: what is saved, and why it costs (caches, TLB) | J | B | Too many threads can make a server slower | A chef swapping recipe cards and clearing the counter | Flow | R9 |
| `os-m2-scheduling` ★ | CPU scheduling: FCFS, SJF, Round Robin, priority; waiting and turnaround time | B | **B + RoundRobinSimulator** | Numeric check (campus favourite); RR quantum trade-off | A clinic queue: first come, quickest first, or 5 minutes each in turns | Simulator (Gantt strip) | R10 |
| `os-m2-starvation-aging` | Starvation and aging | J | C | — | The quiet patient who never gets called | — | R10 |
| `os-m2-linux-scheduler` | What Linux actually does: fair scheduling (CFS → EEVDF), `nice` | A | C | `nice` a batch job so it doesn't hurt the API | — | — | R19 |

### M3 · Synchronization: when threads share data

| ID | Lesson | Lvl | Tier | Backend angle | Analogy | Visual | Deeper |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- |
| `os-m3-race-conditions` ★ | Race conditions and critical sections: why `count += 1` can lose updates | B | **A** (InterleavingSimulator) | Two requests double-spend a balance or oversell the last ticket | Two people editing the same spreadsheet cell at once | Simulator (step the two threads by hand) | R11 |
| `os-m3-mutex` | Mutex (lock): one at a time | B | B | Hold it briefly; never call the network while holding a lock | The single key to a one-person washroom | Flow | R12 |
| `os-m3-semaphore` ★ | Semaphores (counting, binary); mutex vs semaphore | J | B | A semaphore caps parallel calls to a rate-limited API | A car park with a "spaces left" board | Flow | R12, R13 |
| `os-m3-condition-variables` | Condition variables and monitors: waiting for "something changed" | A | C | Busy-waiting burns CPU; wait/notify doesn't | A restaurant buzzer instead of asking "is it ready?" every 10 s | — | R2 |
| `os-m3-atomics-cas` | Atomics, compare-and-swap, spinlocks | A | B | Counters and "update only if unchanged" (also how DB optimistic locking feels) | "Change the price only if it is still ₹100" | Flow | R2 |
| `os-m3-producer-consumer` | Producer–consumer (bounded buffer) | J | **A** (reuses InterleavingSimulator) | Every job queue (Celery, Kafka consumers) is this pattern | A restaurant pass: cooks put plates up, waiters take them down, the shelf has 5 slots | Simulator (remove one primitive at a time) | R2 |
| `os-m3-readers-writers` | Readers–writers | A | C | Read-heavy caches; `RWLock` | A notice board many can read but one edits | — | R2 |

### M4 · Deadlocks

| ID | Lesson | Lvl | Tier | Backend angle | Analogy | Visual | Deeper |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- |
| `os-m4-deadlock` ★ | Deadlock: the 4 conditions; prevention, avoidance, detection; lock ordering | J | **A** (DeadlockSimulator) | Two DB transactions locking rows in opposite order (DBMS M6 picks this up) | A 4-way junction where every car waits for the one on its right | Simulator (resource graph, cycle lights up) | R13, R14 |
| `os-m4-bankers` | Banker's algorithm (safe state) with a numeric check | J | C | Campus favourite; rarely used in real systems | A bank that lends only if everyone can still be paid back | Table | R2 |
| `os-m4-dining-philosophers` | Dining philosophers | J | C | — | (the problem is the analogy) | Figure | R2 |
| `os-m4-livelock-starvation` | Livelock vs deadlock vs starvation | A | C | Retry storms without jitter are livelocks | Two people in a corridor both stepping aside, forever | — | R2 |
| `os-m4-priority-inversion` | Priority inversion and inheritance; the Mars Pathfinder resets (1997) | A | B | A low-priority job holding a lock can stall an urgent one | — | Timeline figure | R20, R21 |

The Mars Pathfinder story is a **real, cited** incident (R20, R21): the one place this track uses a named story.

### M5 · Memory

| ID | Lesson | Lvl | Tier | Backend angle | Analogy | Visual | Deeper |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- |
| `os-m5-virtual-memory` ★ | Virtual memory: every process gets its own private address space | B | B | Why one process can't read another's memory; why "memory used" numbers confuse people | Hotel room numbers on your key card vs where the room really is | Flow (virtual → page table → physical) | R5, R22 |
| `os-m5-paging-tlb` | Paging, page tables and the TLB | J | B | Numeric check: address split into page number + offset | An index card that says which shelf each chapter is on; the TLB is your speed-dial | Flow | R22 |
| `os-m5-fragmentation` | Paging vs segmentation; internal vs external fragmentation | J | C | Campus favourite | — | Table | R2 |
| `os-m5-page-replacement` ★ | Page faults, FIFO vs LRU vs Optimal, Belady's anomaly, thrashing | J | **A** (PageFaultSimulator) | Numeric check; a box that swaps is a box that is dying | A small desk: books you need go on it, others go back to the library | Simulator | R23 |
| `os-m5-copy-on-write` | Copy-on-write: why `fork` is cheap | A | B | Why Redis snapshots can double memory under heavy writes | Shared notes, photocopied only when someone writes on them | Flow | R6 |
| `os-m5-oom-and-leaks` ★ | Memory leaks, swap, and the OOM killer; container memory limits | J | B | "Killed" / exit code 137 in Docker means OOM | — | Command Cards (`free -h`, `dmesg`) | R24 |

### M6 · Files and I/O

| ID | Lesson | Lvl | Tier | Backend angle | Analogy | Visual | Deeper |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- |
| `os-m6-file-descriptors` ★ | File descriptors: "everything is a file"; stdin/stdout/stderr; "Too many open files" | B | B | Sockets are file descriptors too; `ulimit -n` | A coat-check token | Flow | R25 |
| `os-m6-inodes-links` | Inodes, hard links vs soft links; why deleting a file may not free space | J | C | A deleted log still held open keeps eating disk | — | Figure | R25 |
| `os-m6-page-cache-fsync` | Buffering, the page cache and `fsync`: when is data really saved? | A | B | Why databases call `fsync`, and why a power cut can lose "saved" data | Writing in pencil first, ink later | Flow | R2 |
| `os-m6-io-models-epoll` ★ | Blocking vs non-blocking I/O; `select` / `poll` / `epoll` | J | B | How Nginx, Node and asyncio serve 10,000 connections with one thread | A waiter checking every table vs tables with buzzers | Flow (animated) | R26 |
| `os-m6-ipc` | IPC: pipes, shared memory, message queues, sockets | J | B | Pipes in the shell; Unix sockets for local services | Passing notes vs a shared whiteboard | Flow | R27 |
| `os-m6-disk-scheduling` | Disk scheduling (SCAN, C-SCAN) and why NVMe changed it | A | C | Campus numeric; mostly history on SSDs | A lift collecting people floor by floor | — | R2 |

### M7 · Python concurrency bridge

| ID | Lesson | Lvl | Tier | Backend angle | Analogy | Visual | Deeper |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- |
| `os-m7-gil` ★ | The GIL: why threads don't speed up CPU work; free-threaded Python (`as_of`) | J | B | The classic Python interview question | One microphone passed between speakers | Timeline figure | R28, R29 |
| `os-m7-choose-model` ★ | `threading` vs `multiprocessing` vs `asyncio`: which, when | J | B | Decision table for CPU-bound vs I/O-bound | — | Decision flow | R30 |
| `os-m7-asyncio-event-loop` | How the asyncio event loop runs on `epoll` | A | B | Why one blocking call freezes the whole FastAPI app (`See also` FastAPI) | One waiter, many tables, a buzzer system | Flow (animated) | R30, R26 |

### M8 · Practical Linux

| ID | Lesson | Lvl | Tier | Backend angle | Analogy | Visual | Deeper |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- |
| `os-m8-filesystem-hierarchy` | Where things live: `/etc`, `/var/log`, `/proc`, `/tmp`, `/home` | B | C | Finding configs and logs on a server | — | Tree figure | R31 |
| `os-m8-permissions` | Permissions: `rwx`, users and groups, `chmod`, `chown`; why not `chmod 777` | B | B (Command Cards) | "Permission denied" on deploy | Keys for owner, family and visitors | Figure | R32 |
| `os-m8-pipes-redirection` | Pipes and redirection: `|`, `>`, `>>`, `2>&1` | B | C (Command Cards) | Grepping logs | Plumbing | — | R31, R33 |
| `os-m8-process-tools` | `ps`, `top`/`htop`, `kill`, `lsof` | J | B (Command Cards) | Find what's eating CPU, which process holds a port | — | Command Cards | R31 |
| `os-m8-disk-memory-tools` | `df`, `du`, `free`; reading "available" vs "free" memory | J | B (Command Cards) | Disk full is the most common outage | — | Command Cards | R24 |
| `os-m8-systemd-journalctl` | `systemd` services and `journalctl` logs | J | B (Command Cards) | Restart policies and reading service logs | — | Command Cards | R34 |
| `os-m8-cron` | `cron` and its traps (no env, overlapping runs) | J | C | — | — | — | R31 |
| `os-m8-namespaces-cgroups` | Namespaces and cgroups: what a container really is | J | B | Bridges to Infra Docker; limits behind OOM 137 | Blinkers (namespaces: what you see) and a budget (cgroups: what you can use) | Flow | R35 |
| `os-m8-slow-server-first-minute` ★ | "The server is slow": the first 60 seconds (`uptime`, `dmesg`, `vmstat`, `free`, `iostat`, `top`) | J | B (Command Cards) | The classic backend/SRE round | A doctor's first checks: pulse, temperature, blood pressure | Command Cards | R36 |

### M9 · Getting hired

| ID | Lesson | Lvl | Tier | Backend angle | Analogy | Visual | Deeper |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- |
| `os-m9-interview-map` ★ | The OS interview map: theory rounds vs backend rounds, the 15 questions that keep appearing, and how to answer with a real example | J | B | Each question links back to its lesson | — | Table | — |
| `os-m9-numericals` | Numeric practice: scheduling, page faults, Banker's, address translation (worked, then a check each) | J | B | Campus rounds | — | Tables | R2 |

**Totals:** 54 lessons.
- **By tier:** Tier A 4, Tier B 35, Tier C 15.
- **By level:** Beginner 16, Builder 28, Advanced 10.
- **Fast track:** 21 lessons (★), about a week.

---

## 4. Order and prerequisites

Modules run M0 → M9 in order. Inside a module, lessons run in table order. Key prerequisites the validator enforces:

- `os-m1-fork-exec-wait` → `os-m1-signals` → `os-m1-zombie-orphan`.
- `os-m2-process-vs-thread` → `os-m3-race-conditions` → `os-m3-mutex` → `os-m3-semaphore` → `os-m3-producer-consumer`.
- `os-m3-mutex` → `os-m4-deadlock`; `os-m2-scheduling` + `os-m3-mutex` → `os-m4-priority-inversion`.
- `os-m1-memory-layout` → `os-m5-virtual-memory` → `os-m5-paging-tlb` → `os-m5-page-replacement`.
- `os-m1-fork-exec-wait` + `os-m5-virtual-memory` → `os-m5-copy-on-write`.
- `os-m6-file-descriptors` → `os-m6-io-models-epoll` → `os-m7-asyncio-event-loop`.
- `os-m2-concurrency-vs-parallelism` + `os-m3-race-conditions` → `os-m7-gil`.
- `os-m1-signals` + `os-m6-file-descriptors` → `os-m8-process-tools`.

The fast track is a valid path on its own: each ★ lesson's prerequisites are either ★ or marked "skim" in the lesson's intro.

**Cross-track:**
- GenAI comes before OS, so OS lessons may link to GenAI only as `See also` (for example, `os-m7-choose-model` → `genai-m4-async-calls`).
- Later tracks build on these: DBMS M6 (deadlocks, isolation) → `os-m4-deadlock`, `os-m3-race-conditions`; FastAPI (`def` vs `async def`) → `os-m7-asyncio-event-loop`; Infra Docker → `os-m8-namespaces-cgroups`; Networking sockets → `os-m6-ipc`.

---

## 5. Practice

No coding puzzles (track rule). Practice is:
- the 4 Tier A simulators plus the Round Robin simulator;
- numeric checks in lessons, plus the `os-m9-numericals` lesson;
- Command Scenario Cards in M5 and M8.

The 3 Python-runtime questions move to `python_data` if Q2 approves (§ 9).

---

## 6. Interactives

All five follow the existing FlowDiagram look: runtime palette, one green accent, no violet, keyboard-operable, no animation loops under reduced motion. No new dependency (the 7 Dec draft proposed React Flow; plain SVG is enough).

- **InterleavingSimulator** (`os-m3-race-conditions`, Tier A):
  - Two threads each run `read → add 1 → write` on a shared counter. The learner steps either thread by hand.
  - *Predict:* "Both threads add 1 to 5. Can the result be 6?" → yes; the learner then finds the interleaving that loses an update.
  - A lock toggle makes the bad interleaving impossible.
- **Producer–consumer mode** (`os-m3-producer-consumer`, Tier A): same component; a buffer of N slots, `empty`/`full` semaphores and a mutex.
  - Toggles remove each primitive in turn.
  - *Predict:* "Remove the mutex: can two producers write the same slot?"
- **DeadlockSimulator** (`os-m4-deadlock`, Tier A):
  - A resource-allocation graph in SVG: 2–3 processes, 2–3 resources. The learner grants and requests; a cycle lights up and the 4 conditions tick on.
  - *Predict:* "Force lock order A before B: can the cycle still form?" → no.
- **PageFaultSimulator** (`os-m5-page-replacement`, Tier A):
  - A reference string, a frame count, and a FIFO / LRU / Optimal switch; a fault counter; a thrashing view.
  - *Predict:* "FIFO on 1,2,3,4,1,2,5,1,2,3,4,5: with 3 frames there are 9 faults. With 4 frames, fewer?" → no, 10 (Belady's anomaly). Recompute when authoring.
- **RoundRobinSimulator** (`os-m2-scheduling`, Tier B + simulator, decision D5):
  - 3–4 processes with burst times, a quantum slider and a context-switch cost toggle; a Gantt strip with average waiting and turnaround time.
  - *Predict:* "Quantum very large: which algorithm does RR become?" → FCFS.

Flow figures with moving dots (`motion: dot`) are used for data paths: syscall, epoll, asyncio. Everything else is static.

---

## 7. Go-deeper resources (links checked 10 Dec 2026)

YouTube titles were confirmed through YouTube's oEmbed API; the other URLs returned HTTP 200 unless noted. Re-check before shipping. Several picks are from **Core Dumped**, whose animated explanations suit beginners.

| Key | Resource | Kind | Level |
| :--- | :--- | :--- | :--- |
| R1 | [Neso Academy, "Introduction to Operating Systems"](https://www.youtube.com/watch?v=vBURTt97EkA) | video | Beginner |
| R2 | [OSTEP, *Operating Systems: Three Easy Pieces* (free book)](https://pages.cs.wisc.edu/~remzi/OSTEP/) | book | Beginner → Advanced |
| R3 | [Core Dumped, "How a Single Bit Inside Your Processor Shields Your Operating System's Integrity"](https://www.youtube.com/watch?v=H4SDPLiUnv4) | video | Beginner |
| R4 | [Core Dumped, "A PROGRAM is not a PROCESS."](https://www.youtube.com/watch?v=7ge7u5VUSbE) | video | Beginner |
| R5 | [Core Dumped, "Why Can't Programs Access Each Other's Memory?"](https://www.youtube.com/watch?v=Zmtxl7LZwjQ) | video | Beginner |
| R6 | [Core Dumped, "The Weird Way Linux Creates Processes"](https://www.youtube.com/watch?v=SwIPOf2YAgI) | video | Builder |
| R7 | [ByteByteGo, "Process vs Thread"](https://www.youtube.com/watch?v=4rLW7zg21gI) | video | Beginner |
| R8 | [Core Dumped, "Threads On Multicore Systems"](https://www.youtube.com/watch?v=5sw9XJokAqw) | video | Beginner |
| R9 | [Core Dumped, "How Hardware Assist Software When Multitasking"](https://www.youtube.com/watch?v=1HHeyUVz43k) | video | Builder |
| R10 | [Core Dumped, "The Fancy Algorithms That Make Your Computer Feel Smoother"](https://www.youtube.com/watch?v=O2tV9q6784k) (scheduling) | video | Beginner |
| R11 | [Core Dumped, "The Weirdest Bug in Programming - Race Conditions"](https://www.youtube.com/watch?v=bhpzTWtee2A) | video | Beginner |
| R12 | [Nutshell, "Mutex vs Semaphore Explained"](https://www.youtube.com/watch?v=iwJt6hqWfTE) | video | Builder |
| R13 | [Core Dumped, "The 80's Algorithm to Avoid Race Conditions (and Why It Failed)"](https://www.youtube.com/watch?v=QAzuAn3nFGo) | video | Advanced |
| R14 | [TechPrep, "Deadlock - Operating Systems, Simply Explained"](https://www.youtube.com/watch?v=y7DOHyBTWps) | video | Beginner |
| R15 | [explainshell.com](https://explainshell.com/): paste a command, see each part explained | tool | Beginner |
| R16 | [You Suck at Programming, "Basic Unix signals with `kill`"](https://www.youtube.com/watch?v=u9pvL2lfcvM) | video | Builder |
| R17 | [`signal(7)` man page](https://man7.org/linux/man-pages/man7/signal.7.html) | reference | Advanced |
| R18 | [Jacob Sorber, "Understanding Zombie Processes!"](https://www.youtube.com/watch?v=xJ8KenZw2ag) | video | Builder |
| R19 | [Linux kernel docs, EEVDF scheduler](https://www.kernel.org/doc/html/latest/scheduler/sched-eevdf.html) | reference | Advanced |
| R20 | [Mike Jones, "What really happened on Mars?" (Glenn Reeves' account)](https://www.cs.unc.edu/~anderson/teach/comp790/papers/mars_pathfinder_long_version.html) | article | Builder |
| R21 | [Phil Koopman, "Mars Pathfinder Incident" (lecture)](https://www.youtube.com/watch?v=pr9J0pxHI6c) | video | Builder |
| R22 | [Tech With Nikola, "But, what is Virtual Memory?"](https://www.youtube.com/watch?v=A9WLYbE0p-I) | video | Beginner |
| R23 | [BitLemon, "What is a Page Fault"](https://www.youtube.com/watch?v=eoFcFqPiPjk) | video | Builder |
| R24 | [Brendan Gregg, Linux Performance](https://www.brendangregg.com/linuxperf.html) | article | Builder → Advanced |
| R25 | [LearnITGuide, "Linux File Descriptors Explained: Fix 'Too Many Open Files'"](https://www.youtube.com/watch?v=lQ4KD2erlYE) | video | Builder |
| R26 | [Bit Shift, "Why Epoll Scales While Select Crashes"](https://www.youtube.com/watch?v=qEwRlsFwkoM) + [`epoll(7)`](https://man7.org/linux/man-pages/man7/epoll.7.html) | video + reference | Builder → Advanced |
| R27 | [Core Dumped, "IPC: To Share Memory Or To Send Messages"](https://www.youtube.com/watch?v=Y2mDwW2pMv4) | video | Builder |
| R28 | [Core Dumped, "Why Python Is Removing The GIL"](https://www.youtube.com/watch?v=UXwoAKB-SvE) | video | Builder |
| R29 | [Python docs, free-threading HOWTO](https://docs.python.org/3/howto/free-threading-python.html); [PEP 703](https://peps.python.org/pep-0703/), [PEP 779](https://peps.python.org/pep-0779/) | reference | Advanced |
| R30 | [ArjanCodes, "Asyncio Finally Explained: What the Event Loop Really Does"](https://www.youtube.com/watch?v=RIVcqT2OGPA) | video | Builder |
| R31 | [MIT Missing Semester](https://missing.csail.mit.edu/) ([Lecture 1, the shell](https://www.youtube.com/watch?v=MSgoeuMqUmU)) | course | Beginner |
| R32 | [Travis Media, "Linux File Permissions in 5 Minutes"](https://www.youtube.com/watch?v=LnKoncbQBsM) | video | Beginner |
| R33 | [TLDP, Bash Beginner's Guide](https://tldp.org/LDP/Bash-Beginners-Guide/html/) | book | Beginner |
| R34 | [systemd.service](https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html) + [journalctl](https://www.freedesktop.org/software/systemd/man/latest/journalctl.html) (freedesktop.org) | reference | Builder |
| R35 | [Julia Evans, "What even is a container"](https://jvns.ca/blog/2016/10/10/what-even-is-a-container/) + [`cgroups(7)`](https://man7.org/linux/man-pages/man7/cgroups.7.html) | article + reference | Builder |
| R36 | [Brendan Gregg, "Linux Performance Analysis in 60s" (video post)](https://brendangregg.com/blog/2015-12-03/linux-perf-60s-video.html) | video + article | Builder |

**Not used:** the Netflix Tech Blog and linuxjourney.com refuse automated checks (HTTP 403). They are probably fine in a browser, but R24 and R36 cover the same material.

---

## 8. Fact-check list (verify while authoring)

| Claim | Source | Notes |
| :--- | :--- | :--- |
| Coffman's 4 necessary conditions | Coffman, Elphick & Shoshani 1971; OSTEP ch. 32 | |
| `SIGKILL` and `SIGSTOP` cannot be caught or ignored; `SIGTERM` can | `signal(7)` (R17) | |
| Docker `stop` sends SIGTERM, then SIGKILL after a grace period (default 10 s); Kubernetes default grace is 30 s | Docker and Kubernetes docs | Check both defaults |
| Exit code 137 = 128 + 9 (killed by SIGKILL, often the OOM killer) | Docker docs, `signal(7)` | Say "often", not "always" |
| Zombie = exited child not yet reaped by `wait`; orphan = parent exited, reparented to init or a subreaper | `wait(2)`, `prctl(2)` | |
| Round Robin: large quantum → FCFS; tiny quantum → switch overhead dominates | OSTEP ch. 7 | |
| Linux's default fair scheduler is EEVDF since 6.6 (2023), replacing CFS | R19 | One sentence only |
| Priority inversion on Mars Pathfinder (1997), fixed by enabling priority inheritance | R20 | The only named story in the track |
| Belady's anomaly: FIFO on 1,2,3,4,1,2,5,1,2,3,4,5 gives 9 faults with 3 frames, 10 with 4 | OSTEP ch. 22 | Recompute in the simulator test |
| `fork` uses copy-on-write | `fork(2)` | |
| A deleted file still open by a process keeps using disk until it's closed | `unlink(2)` | |
| `epoll` is Linux-only (kqueue on BSD/macOS); Python's `selectors.DefaultSelector` picks epoll on Linux | `epoll(7)`, Python docs | |
| GIL and free-threading | PEP 703, PEP 779, Python "What's New" | Stamp `as_of: 2026-12`. Check the current Python release before writing: the default build still has the GIL; free-threaded builds (`python3.14t` and later) are officially supported. |
| `x += 1` is not atomic even under the GIL | Python docs / CPython FAQ | |
| Namespaces limit what a process sees; cgroups limit what it can use | `namespaces(7)`, `cgroups(7)` | |

---

## 9. Migration (old content → new IDs)

> **Status: done 10 Dec 2026.** § 9.1 and § 9.2: 11 questions archived (their worlds set to `archived`), 3 moved to `python_data` as W28 "Python Concurrency Labs". § 9.3: the 10 concept lessons replaced through `legacy_ids`, with the one mastered row (`os-process`) carried to `os-m1-program-vs-process`. See MASTER_PLAN for the mechanism.

Data checked 7 Dec 2026: no `os_concurrency` question has any progress, submission or draft row. Lesson `os-process` has a **mastered** progress row, so it migrates by alias. Re-check with the `--dry-run` before running.

### 9.1 Questions (all 14)

| old_id | World | Action |
| :--- | :--- | :--- |
| `deterministic-interleaving-counter` | W26 | archive → replaced by InterleavingSimulator |
| `hierarchical-lock-order-resolver` | W27 | archive → DeadlockSimulator (lock ordering) |
| `deadlock-cycle-detector` | W27 | archive → DeadlockSimulator |
| `processes-vs-threads-memory` | W19 | archive → `os-m3-race-conditions`, `os-m2-process-vs-thread` |
| `memory-isolation-threads-vs-processes` | W19 | archive → `os-m2-process-vs-thread` |
| `context-switch-cost-model` | W19 | archive → `os-m2-context-switch` |
| `mutex-protected-counter` | W26 | archive → InterleavingSimulator lock toggle |
| `concurrency-vs-parallelism-cores` | W26 | archive → `os-m2-concurrency-vs-parallelism` |
| `bounded-semaphore-simulator` | W27 | archive → producer–consumer mode |
| `virtual-memory-page-replacement` | W42 | archive → PageFaultSimulator |
| `python-gil-contention` | W28 | **migrate → `python_data`** "Python Concurrency Labs" (Q2), else archive |
| `thread-vs-process-pool-advisor` | W28 | same (Q2) |
| `asyncio-event-loop-semaphore` | W29 | same (Q2) |
| `single-flight-cache-lock` | W30 | archive (duplicate of `redis-cache-stampede-mutex`, kept in DBMS M6) |

### 9.2 Worlds

W19, W26, W27, W28, W29, W30 and W42 are archived once empty. The OS citadel becomes **lessons-only** (no practice worlds); its track page shows modules, like GenAI.

### 9.3 Concept lessons → new IDs

| old_id | new_id |
| :--- | :--- |
| `os-process` (**mastered progress**) | `os-m1-program-vs-process` |
| `os-thread` | `os-m2-process-vs-thread` |
| `os-race` | `os-m3-race-conditions` |
| `os-mutex` | `os-m3-mutex` |
| `os-semaphore` | `os-m3-semaphore` |
| `os-scheduling` | `os-m2-scheduling` |
| `os-virtual-memory` | `os-m5-virtual-memory` |
| `os-deadlock` | `os-m4-deadlock` |
| `os-files` | `os-m6-file-descriptors` |
| `os-async` | `os-m7-asyncio-event-loop` |

Old modules `os-foundations`, `os-systems` and `os-coordination-and-io` are archived after the move. Cross-track edges are rewritten by alias: `db-isolation → os-race` becomes `→ os-m3-race-conditions`; `db-pages → os-files` becomes `→ os-m6-file-descriptors`.

---

## 10. Definition of Done

- Every Tier A and B lesson follows the arc, has at least 1 checked resource and an interview ladder with a follow-up.
- Numeric checks show their working.
- Command Cards say "simulated output".
- `as_of: 2026-12` on the GIL, scheduler and container-default lessons.
- All 14 old questions archived or migrated; old URLs redirect; counters come from data.
- Browser checks for every simulator at 1440 px and 390 px, with reduced motion and a clean console.
- Build order: one module per commit, M0 → M9.

---

## 11. Owner decisions (10 Dec 2026)

1. **Size:** keep all 54 lessons, with the 21-lesson ★ fast track.
2. **Python questions:** the 3 Python concurrency questions move to `python_data` as optional labs (done at the migration step).
3. **No pilot stop:** the GenAI teaching style is already approved, so OS is built straight through, M0 → M9, one module per commit. It stops early only if something new needs a decision.
