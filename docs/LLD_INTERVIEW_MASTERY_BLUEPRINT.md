# ApexCaliber — LLD & Machine-Coding Interview Mastery Blueprint

> **Curriculum v3 note (7 Dec 2026):** LLD/System Design and the Python OOP track are **unscheduled** in the v3 sprint plan ([MASTER_PLAN D7](./curriculum/MASTER_PLAN.md)). This blueprint stays the reference for that work. When it is scheduled, its lessons must adopt the v3 schema (Tier A/B/C, illustrative-scenario labels, flashcards with weak / 15 s / 45 s answers), and System Design content should move from `frontend/src/lib/systemDesign*.ts` into `content/system_design/`.


> **Document Purpose:** Detailed specification for ApexCaliber's **LLD & Clean-Architecture Interview Track** (OOP Scenarios → SOLID Refactoring → Core & Tier-2 Design Patterns → 90-Minute Games & Company Machine-Coding Systems).
> **Status:** **Planned — Implement Later** (linked from [APEXCALIBER_UNIFIED_LEARNING_BLUEPRINT.md](./APEXCALIBER_UNIFIED_LEARNING_BLUEPRINT.md) so zero details are lost before implementation).
> **Pedagogical Contract:** Obeys every ApexCaliber rule ([AGENTS.md](../AGENTS.md), [apex-digestible-ux](../.agents/skills/apex-digestible-ux/SKILL.md), [apex-story-and-curriculum](../.agents/skills/apex-story-and-curriculum/SKILL.md)) — *Why Before What*, plain English, `<StoryDeck/>` 4-card production stories, runnable Python coding drills, and honest *"When NOT to over-engineer"* guardrails.

---

## 0. Non-Negotiable Core Philosophy for Every LLD Topic

Every OOP pillar, SOLID principle, and Design Pattern in this track MUST teach in one repeatable **3-lens loop** (never encyclopedia definitions):

1. **Why is this needed?** *(What concrete production bug, merge conflict, or brittle change breaks teams without it?)*
2. **How is it implemented?** *(Write and test actual working Python classes/protocols — never stop at passive UML diagrams or memorized definitions.)*
3. **Real-Life Examples (`<StoryDeck/>`):**
   - Where real engineering teams use it in production.
   - **Why this specific pattern fits this exact situation better than alternatives.**
   - **When NOT to use it** *(explicitly naming the boilerplate/indirection over-engineering trap).*

---

## 1. Track Progression Map (4 Progressive Stages)

```text
[ Stage 1: Scenario-Driven OOPs ]   -> 24 hands-on class-design drills (4 pillars x 3 sessions)
               |
               v
[ Stage 2: Practical SOLID ]        -> S, O, L, I, D messy-to-clean refactors + anti-boilerplate rules
               |
               v
[ Stage 3: High-Freq Patterns ]     -> Core 4 (Strategy, Factory, Singleton, Observer) -> Tier 2 (State, Decorator, Builder, Command)
               |
               v
[ Stage 4: Machine-Coding Systems ] -> 90-min interview playbook: Tier A (Games) -> Tier B (Uber, Zerodha, Swiggy, BookMyShow...)
```

*(Note: At the UI level, each module reuses ApexCaliber's existing progressive 4-step studio stepper and `<StoryDeck/>` — keeping learners focused on one problem, one drill, or one architecture slice at a time.)*

---

## 2. Stage 1 — Scenario-Driven OOPs Implementation (24 Hands-On Scenarios)

Modern LLD interviewers do **not** ask *"Define encapsulation or polymorphism."* They hand you a broken requirement and ask you to **model safe boundaries and clean extension points in live code**.

Each of the **4 OOP pillars** opens with a 30-second plain-English *Why Engineers Need It* card, then drops straight into **3 focused practice sessions × 2 bite-sized coding scenarios = 24 runnable drills**:

### Pillar 1 — Encapsulation *(Protect Invariants & Prevent Illegal State)*
- **Why needed in production:** Exposing raw public fields lets distant callers mutate balances, skip validation, or break invariants silently (`wallet.balance = -500`), causing audit corruption that only surfaces days later.
- **Sessions & Hands-On Coding Scenarios (6 Scenarios):**
  - *Session 1 — Guarding Domain Invariants:*
    1. **Bank Ledger Deposit/Withdraw Guard:** Reject negative amounts and overdrafts inside controlled methods rather than letting external code decrement `account.balance` directly.
    2. **Seat Hold Expiry Vault:** Ensure `SeatHold` checks TTL expiration inside `confirm(user_id)` so callers cannot flip `seat.status = "BOOKED"` directly after timeout.
  - *Session 2 — Defensive Copies & Aliasing Leaks:*
    3. **Checkout Cart Snapshot:** Return a shallow/defensive copy of `cart.items` so external UI formatting cannot mutate internal line items without recomputing taxes/totals.
    4. **Coupon & Price Lock Invoice:** Freeze applied discount terms inside an immutable order snapshot once payment begins.
  - *Session 3 — Legal State Transitions Only:*
    5. **Swiggy Order Lifecycle Enforcer:** Encapsulate transitions (`CREATED -> CONFIRMED -> PICKED_UP -> DELIVERED`) inside domain methods so illegal jumps (`CREATED -> DELIVERED`) raise clear domain errors.
    6. **Token Bucket Refill Meter:** Encapsulate token refill timestamp arithmetic inside `try_consume()` so callers can never read stale tokens without refilling first.

### Pillar 2 — Abstraction *(Hide Volatile Details Behind Stable Contracts)*
- **Why needed in production:** Coupling business workflows directly to Stripe HTTP payloads or Twilio client calls means every vendor outage or API version bump forces edits across 20 files.
- **Sessions & Hands-On Coding Scenarios (6 Scenarios):**
  - *Session 1 — Hiding Vendor SDK Quirks:*
    7. **Unified `PaymentGateway` Contract:** Wrap mismatched Stripe/Razorpay charge schemas behind one `.charge(order_id, paise)` protocol.
    8. **Storage Port (`BlobStore`):** Abstract local filesystem writes vs. S3 object keys behind `put()`/`get_url()` so invoice generation never imports `boto3`.
  - *Session 2 — Swappable External Channels:*
    9. **`AlertDispatcher` Boundary:** Isolate OTP delivery behind `send(recipient, text)` so tests swap in a zero-cost `InMemoryDispatcher` without mocking HTTP.
    10. **`RateCounterStore` Port:** Hide whether sliding-window counters live in local dict or Redis behind `increment_and_check()`.
  - *Session 3 — Capabilities Without Storage Leaks:*
    11. **`SeatLockRepository` Contract:** Hide `SELECT ... FOR UPDATE` vs. Redis lock implementation behind `acquire_hold()` / `release_hold()`.
    12. **`VectorRetriever` Interface:** Hide cosine similarity / hybrid BM25 math behind `search(query, top_k)` so RAG orchestration stays 15 lines clean.

### Pillar 3 — Inheritance vs. Composition *(Avoid Fragile Deep Class Trees)*
- **Why needed in production:** Deep inheritance (`LoggedRetryEncryptedHttpClient(LoggedHttpClient)`) explodes combinatorially and breaks when a child violates parent assumptions. Composing small capabilities keeps behavior modular.
- **Sessions & Hands-On Coding Scenarios (6 Scenarios):**
  - *Session 1 — Fixing Broken Hierarchies:*
    13. **Stop the Subclass Explosion:** Refactor a combinatorial notification matrix (`EmailUrgent`, `SmsUrgent`, `SlackUrgent`...) using composition (`Channel` + `PriorityPolicy`).
    14. **Break the Square/Rectangle & Bird Trap:** Split flyable/non-flyable behaviors (`Movable`, `FlyBehavior`) instead of inheriting broken stubs.
  - *Session 2 — Composing Stackable Policies:*
    15. **Food Order Add-Ons (Decorator-Style Composition):** Compose base dish + dynamic toppings (`ExtraCheese`, `ComboDrink`) instead of exploding menu subclasses.
    16. **Resilient API Client Wrapper:** Compose `TimeoutClient` + `RetryPolicy` around any HTTP sender without subclassing per endpoint.
  - *Session 3 — When Shallow Inheritance Actually Fits:*
    17. **Parking Spot Identity + Composed Pricing:** Keep minimal shared entity data (`Spot(id, floor)`) while composing `PricingPolicy` instead of subclassing `CompactHolidaySurgeSpot`.
    18. **Uber Vehicle + Dispatch Capability:** Compose `Driver(profile, vehicle, matching_eligibility)` rather than rigid multi-level `SedanAirportPoolDriver`.

### Pillar 4 — Polymorphism *(Eliminate Brittle `if/elif` Dispatch Chains)*
- **Why needed in production:** Adding one new payment mode, expense split rule, or delivery tier should mean adding **one small class**, not hunting down 7 `if kind == ... elif ...` chains across the codebase.
- **Sessions & Hands-On Coding Scenarios (6 Scenarios):**
  - *Session 1 — Deleting Giant Conditionals:*
    19. **Payout Engine Dispatch:** Replace `if method == 'upi': ... elif method == 'card': ...` inside `CheckoutService` with polymorphic `.process(amount)`.
    20. **Courier Shipping Calculator:** Compute parcel fees across `Standard`, `Express`, `ColdChain` uniformly via `ShippingCalculator.quote(parcel)`.
  - *Session 2 — Uniform Pipelines & Rule Evaluators:*
    21. **Multi-Rule Checkout Coupons:** Run heterogeneous rules (`FlatDiscount`, `PercentWithCap`, `CategoryOffer`) in one loop without `isinstance()` checks.
    22. **Splitwise Expense Calculators:** Handle `EqualSplit`, `ExactSplit`, and `PercentageSplit` via one uniform `.compute_shares(total, participants)` interface.
  - *Session 3 — Runtime Plugin Extension:*
    23. **Chess Piece Movement Validators:** Check legal moves for `King`, `Knight`, `Rook`, `Pawn` via `piece.is_valid_move(board, src, dst)`.
    24. **Rate-Limit Algorithm Swap:** Swap `TokenBucket` vs. `SlidingWindowLog` behind one uniform `allow(user_id, now_ms) -> bool` call.

---

## 3. Stage 2 — SOLID Principles (Practical Refactoring)

All 5 SOLID principles use **Why It Matters in Production -> `<StoryDeck/>` (including when NOT to force it) -> Interactive Messy-to-Clean Python Refactor**:

| Principle | Production Pain Prevented | Messy-to-Clean Refactor Drill | When NOT to Over-Engineer (`Anti-Boilerplate`) |
| :--- | :--- | :--- | :--- |
| **S — Single Responsibility** | One "God Class" (`OrderManager` handling tax math, SQL commits, and SMTP email) breaks checkout whenever an email template changes. | Split monolithic `OrderService` into cohesive collaborators (`OrderCalculator`, `OrderRepository`, `OrderNotifier`). | Don't split a crisp 30-line script into 6 single-method classes with 1 caller each. |
| **O — Open/Closed** | Adding a new UPI/Crypto tender edits battle-tested card-processing functions and risks regression in existing payments. | Refactor branching `if/elif` fee & payment evaluator into pluggable rule protocols. | Don't build plugin registries when a problem genuinely has 2 fixed enum values that never vary (`Debit` / `Credit`). |
| **L — Liskov Substitution** | A `ReadOnlyCache` subclass inherits `set()` from `Cache` and raises `NotImplementedError`, crashing callers mid-request. | Segregate writable vs. read-only contracts cleanly so every substitutable type honors parent guarantees. | Don't force unrelated abstractions into a shared parent just because two classes happen to share a method name. |
| **I — Interface Segregation** | Forcing lightweight SMS webhooks to implement `generate_html_attachment()` creates dead mock stubs everywhere. | Split bloated `Worker` / `Channel` base contracts into focused small protocols (`Printable`, `Refundable`). | Don't create 12 single-method interfaces unless different consumers actually depend on distinct subsets. |
| **D — Dependency Inversion** | High-level domain workflow instantiates `StripeHTTPClient()` directly inside `__init__`, making offline unit tests impossible. | Inject abstractions (`PaymentGateway`, `Clock`) via constructor instead of hardcoding `datetime.now()` or SDK imports. | Don't wrap trivial pure utility helpers (`slugify`, `clamp`) in DI interfaces; inject at **I/O and policy boundaries** only. |

---

## 4. Stage 3 — High-Frequency Design Patterns

Learners master the **Core 4** first (these solve ~80% of machine-coding interviews cleanly), then unlock **Tier 2**.

### 4.1 Core 4 (Master First)

1. **Strategy** *(Swappable Algorithms Behind One Contract)*
   - **Code Smell:** Growing `if/elif` chains selecting pricing, matching, eviction, sorting, or splitting formulas based on a `mode` parameter.
   - **Why Best Here:** Isolates business rules so new rules (`SurgePricing`, `NightPricing`) drop in cleanly with zero changes to the caller (`RideService`).
   - **Real-Life Production Uses (`<StoryDeck/>`):** Uber surge & ETA pricing rules, Splitwise split modes, Parking Lot hourly/weekend rates, Multi-LLM routing.
   - **When NOT to Use It:** A single fixed rule or 2-branch conditional that will never swap dynamically at runtime.
   - **Hands-On Drill:** Refactor a `DiscountService` with 3 nested `if/elif` branches into injectable `PricingStrategy` implementations.

2. **Factory** *(Centralized Creation Without Spreading `if/elif` Constructors)*
   - **Code Smell:** Multiple endpoints repeating identical setup boilerplate (`if channel == "email": EmailSender(host, port, tls) elif ...`).
   - **Why Best Here:** Keeps wiring/config validation in one place (`NotificationFactory.create(channel)`) while returning an abstract interface.
   - **Real-Life Production Uses (`<StoryDeck/>`):** Payment provider construction, Notification channel builder, Multi-cloud storage adapter creation.
   - **When NOT to Use It:** Creating a simple value object (`User(id, name)`) with no subclass/variant selection — use a direct constructor or `@dataclass`.
   - **Hands-On Drill:** Build a `NotificationFactory` supporting runtime channel registration without modifying the factory `if/elif` block.

3. **Singleton** *(Single Shared Coordinated Instance — With Testability Warning)*
   - **Code Smell:** Every handler creates a brand-new DB connection pool or config loader, exhausting TCP sockets and RAM under load.
   - **Why Best Here:** Guarantees one shared pool/config registry per worker process. Includes explicit Python reality check: **module-level import singletons (`config = Settings()`) vs. thread-safe lock-guarded `__new__`**.
   - **Real-Life Production Uses (`<StoryDeck/>`):** Thread-safe DB pool manager, Metrics registry, Application config store.
   - **When NOT to Use It (Critical Warning!):** Never store **mutable per-request user state** in a Singleton (causes cross-user data leaks!), and avoid global singletons that cannot be swapped cleanly during pytest dependency overrides.
   - **Hands-On Drill:** Implement a thread-safe connection pool / config holder and contrast it with constructor-injected shared instances.

4. **Observer** *(Push Events to Decoupled Subscribers)*
   - **Code Smell:** Core business operations (`execute_trade`, `complete_order`) hardcode 5 unrelated side-effect calls (`send_email`, `update_analytics`, `trigger_alert`, `write_audit`).
   - **Why Best Here:** Core domain emits one event (`PriceUpdated` / `OrderPlaced`); independent subscribers react cleanly without bloating the emitter.
   - **Real-Life Production Uses (`<StoryDeck/>`):** Zerodha watchlist price alerts, Order confirmation email/push/analytics fan-out, Internal event buses.
   - **When NOT to Use It:** Strict synchronous pipelines where exact step order matters (`validate -> charge -> write ledger`) or where an explicit queue worker with retries (`Kafka`/`SQS`) is needed instead of in-memory callbacks.
   - **Hands-On Drill:** Build a `StockTicker` publisher notifying registered price-alert observers only when thresholds cross (including clean `unsubscribe` + failure isolation).

### 4.2 Tier 2 Patterns *(High-Value Machine-Coding Follow-Ups)*

- **State:** *Code smell:* giant status `if status == "IDLE": ... elif status == "DISPENSING": ...` scattered across every action (`insert_coin`, `cancel`). *Best fit:* Elevator controller, Vending machine, Ride/Order lifecycle. *Avoid when:* Entity has only a 2-state boolean toggle (`is_active`).
- **Decorator:** *Code smell:* creating subclass combinations (`PizzaWithCheeseAndOlives`, `RetryingCompressedStream`). *Best fit:* Dynamic coffee/food billing add-ons, middleware wrappers (logging + rate-limit + auth). *Avoid when:* Order of wrapping creates confusing invisible side effects across >3 layers.
- **Builder:** *Code smell:* telescoping constructors with 8 optional parameters (`SearchQuery(q, None, True, None, 20, ...)`). *Best fit:* Validating multi-part immutable configurations (`HttpRequestBuilder`, `FilterQueryBuilder`). *Avoid in Python when:* Clean keyword defaults or a `@dataclass` solve the setup in 5 lines.
- **Command:** *Code smell:* needing Undo/Redo stacks, delayed task execution, or audit logs for user operations. *Best fit:* Text editor undo/redo, Smart home remote queues, Transaction replay logs. *Avoid when:* Direct synchronous method calls don't need queuing, undo, or replay.

---

## 5. Stage 4 — Real LLD & Machine-Coding Problems (Games → Company Systems)

### 5.1 The 90-Minute Machine-Coding Execution Playbook
Every Stage 4 challenge walks learners explicitly through the exact clock interviewers score on:

| Phase | Time Budget | Exact Deliverable | Common Trap Avoided |
| :--- | :---: | :--- | :--- |
| **1. Clarify & Scope MVP** | `0–10m` | Core entities, happy path, thread-safety/concurrency scope, out-of-scope cuts | Coding 15 nice-to-have features and running out of time |
| **2. Model Entities & Invariants** | `10–25m` | Clean classes, enums, ID ownership, state constraints | Anemic dict bags or circular imports |
| **3. Choose Patterns Sparingly** | `25–35m` | Attach Strategy / State / Observer **only** where variation was requested | Forcing 6 GoF patterns onto simple CRUD |
| **4. Implement Runnable Flow** | `35–75m` | End-to-end working driver + deterministic test assertions | Pseudocode that fails edge cases (`invalid move`, `double booking`) |
| **5. Mid-Interview Extensibility Twist** | `75–90m` | Inject a sudden requirement change and solve cleanly via clean interfaces | Rewriting 4 files instead of adding 1 cohesive class |

### 5.2 Structured Problem Ladder (Tier A Warm-Up -> Tier B Company Systems)

#### Tier A — Classic Game LLD *(Warm-Up: Clean Object Modeling & Game Loop)*
1. **Tic-Tac-Toe (`Easy -> Med`)**
   - *Key Entities & Patterns:* `Board(n)`, `Player`, `Piece`, `WinDetectionStrategy` (`O(1)` row/col/diag counters), `Game` facade.
   - *Live Drills & Mid-Interview Twist:* Expand cleanly from `3x3` to `N×N` with `3` players (`Strategy` win rule + move validation).
2. **Snake & Ladder (`Easy -> Med`)**
   - *Key Entities & Patterns:* `Board`, `JumpEntity` (`Snake`/`Ladder` bounds validation — prevent infinite cycles!), `DiceStrategy`, `TurnQueue` (`deque`).
   - *Live Drills & Mid-Interview Twist:* Add multi-dice roll rule + consecutive-6 penalty cleanly without rewriting game loop.
3. **Chess (`Medium -> Hard`)**
   - *Key Entities & Patterns:* `Piece` hierarchy / movement polymorphism (`can_move`), `Spot(r, c)`, `Board` path-clear helper, `Move` command history (`undo`), `GameStatus` state.
   - *Live Drills & Mid-Interview Twist:* Support castling / pawn promotion or full move-undo replay without corrupting capture state.

#### Tier B — Company-Style LLD *(Production Systems & Concurrency Safety)*
4. **Parking Lot (`Medium`)**
   - *Targets:* **Spot Allocation Strategy** (nearest-to-entry vs. compact-fit), **Vehicle/Spot Factory**, **Pricing Strategy** (hourly vs. flat weekend), thread-safe atomic ticket issuance.
   - *Twist:* Add multi-floor EV charging spots with per-kWh surcharge cleanly.
5. **Splitwise (`Medium`)**
   - *Targets:* **Split Strategy** (`Equal`, `Exact`, `Percentage`), Expense ledger balancing, net debt simplification graph (`min transactions`), group isolation invariants.
   - *Twist:* Add `"Split by shares"` (`[2, 1, 1]`) and validate rounding pennies remain exact (`sum == total`).
6. **Uber / Ride-Hailing LLD (`Medium -> Hard`)**
   - *Targets:* **Driver Matching Strategy** (nearest driver vs. rating-weighted), **Fare / Surge Pricing Strategy**, **Ride State Machine** (`REQUESTED -> DRIVER_ASSIGNED -> IN_PROGRESS -> COMPLETED / CANCELLED`), race guard so 2 drivers never accept the same ride.
   - *Twist:* Introduce `Auto/Premier/XL` ride tiers + rain-zone surge multiplier without editing `RideService`.
7. **Zerodha / Stock Brokerage LLD (`Hard`)**
   - *Targets:* **Order Book Matching Engine** (price-time priority heaps / `Order` states `OPEN -> PARTIAL -> FILLED / CANCELLED`), atomic **Account Cash & Holdings Invariants** (reserve funds on buy order creation; release on cancel), **Price Alert Observer**.
   - *Twist:* Add Limit + Stop-Loss order trigger observer without breaking existing Market order execution.
8. **BookMyShow (`Medium -> Hard`)**
   - *Targets:* **Concurrent Seat Locking** with `HELD` + TTL (`expires_at`), `SeatLockProvider` abstraction (in-memory mutex / Redis TTL / SQL `FOR UPDATE`), **Booking State Transitions**, double-booking race test.
   - *Twist:* Handle group partial failure (all requested seats lock atomically or none lock) cleanly.
9. **Food Ordering System — Swiggy / Flipkart Style (`Medium`)**
   - *Targets:* Restaurant menu/cart snapshots, **Coupon / Discount Strategy** (`Percent`, `FirstOrder`, `RestaurantPromo`), **Order State Lifecycle**, **Notification Observer** (Customer + Rider + Restaurant).
   - *Twist:* Reject stale cart checkout cleanly when item price or stock changes mid-checkout.
10. **Rate Limiter & In-Memory Message Queue (`Medium`)**
    - *Targets:* **Rate Limiter:** `TokenBucket` vs. `SlidingWindow` via `RateLimiterStrategy` + thread safety per `user_id`. **In-Memory Queue:** Topic/Partition + Pub-Sub **Observer** workers + offset tracking + Dead-Letter fallback.
    - *Twist:* Swap per-user sliding window limits dynamically by user tier (`Free` vs. `Pro`) without dropping in-flight traffic.

---

## 6. Future Implementation Alignment (When We Reach This Track)

- **UI Reuse:** Stage 1–4 challenges plug directly into ApexCaliber's existing progressive workspace, `<StoryDeck/>`, and Python sandbox (`sys.settrace` / `pytest`-style multi-step scenario assertions), plus progressive system-design/LLD steppers.
- **No Schema Churn Today:** Backend schema updates (`content_schema.py` / multi-file LLD scenarios) wait cleanly until the dedicated schema-extension checkpoint.
