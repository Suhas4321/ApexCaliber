import type { StoryCase } from '../api/types'

export interface SolidPrinciple {
  letter: string
  name: string
  tagline: string
  analogy: string
  companyScenario: string
  whenToUse: string[]
  whenNotToUse: string[]
  badCode: string
  goodCode: string
  stories?: StoryCase[]
}

export interface LldProblem {
  id: string
  tier?: 'A' | 'B'
  timeBudget?: string
  title: string
  patterns: string[]
  analogy?: string
  coreChallenge: string
  classes: { name: string; role: string }[]
  invariant: string
  codeSnippet: string
  twist?: { prompt: string; solution: string }
  rubricChecklist?: string[]
  stories?: StoryCase[]
}

export interface HldProblem {
  id: string
  tier: 1 | 2 | 3
  title: string
  difficulty: 'Medium' | 'Hard'
  companies: string[]
  scale: { dau: string; peakRps: string; latency: string; ratio: string }
  naiveFailure: {
    setup: string
    breakingPoint: string
    crashes: string[]
  }
  architectureNodes: { id: string; label: string; role: string; metric: string; color: string }[]
  chaosScenarios: {
    id: string
    name: string
    trigger: string
    brokenWithoutDefense: string
    defenseMechanism: string
  }[]
  seniorPitch: {
    hook: string
    flow: string
    tradeoffs: string
    defense: string
  }
  references: { title: string; author: string; url: string; takeaway: string }[]
  stories?: StoryCase[]
}

export const SOLID_PLAYBOOK: SolidPrinciple[] = [
  {
    letter: 'S',
    name: 'Single Responsibility Principle (SRP)',
    tagline: 'A module should have one reason to change (one team/actor who owns it).',
    analogy: 'Restaurant Kitchen: The Chef cooks, the Cashier bills, and the Rider delivers. If one person does all three, a menu tweak breaks the cash register.',
    companyScenario: 'A 900-line OrderService God Class validates carts, charges Stripe, runs SQL INSERTs, and sends SendGrid emails. When Finance updates tax rounding, they accidentally break email retries.',
    whenToUse: [
      'When two different teams (e.g. Billing vs. Notifications) keep editing the same class.',
      'When unit-testing business logic requires mocking 6 unrelated services.',
    ],
    whenNotToUse: [
      'Do NOT split a cohesive 40-line function into 8 tiny 5-line classes where engineers must jump across 8 files.',
    ],
    badCode: `class OrderService:\n    def checkout(self, cart):\n        # Charge Stripe + SQL INSERT + SendGrid SMTP`,
    goodCode: `class CheckoutOrchestrator:\n    def __init__(self, payment: PaymentGateway, repo: OrderRepo, mailer: Mailer):\n        self.payment, self.repo, self.mailer = payment, repo, mailer`,
    stories: [
      {
        id: 'srp-tax-email-bug',
        kind: 'production-bug',
        tag: '2 AM BUG',
        title: 'Tax Rounding Patch Silently Broke Order Emails',
        context:
          'A fintech OrderService class handled cart validation, Stripe charging, PostgreSQL writes, and SendGrid receipts inside one 900-line checkout() method.',
        trap:
          'Finance shipped an urgent GST rounding fix with an early return on zero-tax promo carts—inadvertently bypassing the SendGrid block 60 lines below and colliding with Notifications PRs.',
        resolution:
          'Separating TaxCalculator, OrderRepository, and ReceiptMailer gave each team one owner module so tax rules could evolve without touching email delivery.',
        takeaway:
          'Split modules along team and actor boundaries—one owner per reason to change.',
      },
      {
        id: 'srp-over-splitting',
        kind: 'wrong-pattern',
        tag: 'WRONG PATTERN',
        title: 'Over-Splitting 40 Lines Into 9 Micro-Classes',
        context:
          'Taking SRP literally as "one method per class," an engineer broke a cohesive 40-line CSV parser into HeaderReader, TrimHelper, CellValidator, and 6 tiny wrappers.',
        trap:
          'Every minor field addition required editing 6 files, tracing 9 indirection hops, and mocking 8 helpers in unit tests with zero isolation benefit.',
        resolution:
          'Merging the single-owner parsing steps back into one cohesive CsvInvoiceParser (while keeping external DB/mailer I/O separate) restored clarity without losing modularity.',
        takeaway:
          'SRP means one reason to change, never "one function per file."',
      },
      {
        id: 'srp-pure-billing-refactor',
        kind: 'architecture-win',
        tag: 'CLEAN REFACTOR',
        title: 'Testing Usage Math Without Mocking 6 SDKs',
        context:
          'An AI SaaS UsageBillingJob queried Snowflake directly, calculated tiered token overages, charged Stripe, and fired Slack alerts inside a single loop.',
        trap:
          'Testing edge cases like leap-day prorations required stubbing Snowflake cursors, Stripe HTTP mocks, and Slack clients—causing engineers to skip unit tests.',
        resolution:
          'Extracting pure calculate_overage_cents(usage) from the I/O orchestrator let the team run 200 deterministic billing cases in milliseconds with zero mocks.',
        takeaway:
          'Separating pure domain calculations from external I/O orchestration is the highest-leverage SRP split.',
      },
    ],
  },
  {
    letter: 'O',
    name: 'Open / Closed Principle (OCP)',
    tagline: 'Open for extension (new behavior), closed for modification (do not edit tested core code).',
    analogy: 'USB-C Port: You do not solder the motherboard to plug in a new monitor or SSD—you build a device that fits the port (Strategy Pattern).',
    companyScenario: 'A payment router has if/elif chains for stripe, razorpay, paypal across 10 files. Adding UPI requires editing tested checkout code right before a flash sale.',
    whenToUse: ['When you hit >= 3 variants of an algorithm/provider (Payment gateways, LLM providers, Pricing rules).'],
    whenNotToUse: ['Rule of Three (YAGNI): Do NOT build an abstract plugin registry on Day 1 when you only have 1 implementation.'],
    badCode: `def pay(kind, amt):\n    if kind == "stripe": ...\n    elif kind == "razorpay": ...`,
    goodCode: `REGISTRY = {"stripe": StripeStrategy(), "razorpay": RazorpayStrategy()}\ndef pay(kind: str, amt: int):\n    return REGISTRY[kind].charge(amt)`,
    stories: [
      {
        id: 'ocp-flash-sale-branch-bug',
        kind: 'production-bug',
        tag: '2 AM BUG',
        title: 'Editing Shared Checkout `if/elif` Broke Existing Gateways During Peak Sale',
        context:
          'Hours before a festival sale, a developer inserted a new UPI branch inside an existing 8-branch `process_payment()` function.',
        trap:
          'A mistyped indentation inside the new `elif` silently caused Stripe card payments to fall into the fallback error branch.',
        resolution:
          'Moving each gateway behind a `PaymentStrategy` registry let the team ship UPI as an isolated file without touching tested Stripe code.',
        takeaway:
          'Extend multi-variant routing via Strategy maps (`REGISTRY[kind]`), never by editing stable core switch/elif trees.',
      },
      {
        id: 'ocp-premature-plugin-wrong',
        kind: 'wrong-pattern',
        tag: 'WRONG PATTERN',
        title: 'Building Dynamic Plugin Discovery for One Single Exporter',
        context:
          'Anticipating future formats, an engineer added dynamic importlib scanning and 4 abstract base classes when only CSV export existed.',
        trap:
          'Onboarding engineers spent days tracing indirection for one 30-line serializer that never gained a second format.',
        resolution:
          'Follow the Rule of Three (YAGNI): keep concrete code simple until >= 3 real variants prove the extension point.',
        takeaway:
          'Open/Closed pays off at 3+ real variants; speculative abstractions for 1 case create dead complexity.',
      },
      {
        id: 'ocp-llm-router-win',
        kind: 'architecture-win',
        tag: 'CLEAN WIN',
        title: 'Adding Gemini & Claude Fallback Adapters Zero-Touch',
        context:
          'An AI gateway routed requests through a shared `ModelAdapter` registry keyed by provider slug.',
        trap:
          'Adding a new model vendor previously required auditing retry, token-counting, and streaming code across 6 modules.',
        resolution:
          'Registering one new adapter entry enabled zero-downtime provider rollout with all circuit breakers automatically inherited.',
        takeaway:
          'Clear interface boundaries + strategy dispatch let teams add new providers strictly by addition.',
      },
    ],
  },
  {
    letter: 'L',
    name: 'Liskov Substitution Principle (LSP)',
    tagline: 'Subclasses must honor the parent contract without throwing unexpected errors.',
    analogy: 'Universal Wall Socket: Any 240V plug must work safely without needing a secret switch for one specific brand.',
    companyScenario: 'CloudStorage has .upload() and .delete(). AuditArchiveStorage(CloudStorage) raises NotImplementedError on .delete(), crashing a nightly cleanup loop at 2 AM.',
    whenToUse: ['Whenever designing base classes or interfaces consumed by polymorphic loops.'],
    whenNotToUse: ['Never inherit from a class just to reuse 5 lines of helper code if your subclass disables parent methods (use Composition!).'],
    badCode: `class ReadOnlyStore(Storage):\n    def delete(self, key): raise NotImplementedError()`,
    goodCode: `class ReadableStore(Protocol):\n    def get(self, key: str) -> bytes: ...\nclass WritableStore(ReadableStore, Protocol):\n    def delete(self, key: str) -> None: ...`,
    stories: [
      {
        id: 'lsp-readonly-crash-bug',
        kind: 'production-bug',
        tag: '2 AM BUG',
        title: 'ReadOnlyArchive Subclass Crashed Nightly Bucket Cleanup at 2 AM',
        context:
          'An `AuditArchiveStore(CloudStorage)` subclass overrode `.delete()` to raise `NotImplementedError` because compliance buckets are immutable.',
        trap:
          'A retention cron iterating `stores: list[CloudStorage]` called `store.delete(expired)` blindly—crashing before processing downstream tenants.',
        resolution:
          'Splitting `ReadableStore` from `DeletableStore` `Protocol` ensured retention workers only accept stores guaranteeing `.delete()`.',
        takeaway:
          'If a subtype must disable or throw on a parent method, split the base capability interface instead of inheriting.',
      },
      {
        id: 'lsp-silent-noop-wrong',
        kind: 'wrong-pattern',
        tag: 'WRONG PATTERN',
        title: 'Returning Empty Success (`return None`) When Violation Fails Silently',
        context:
          'To avoid raising exceptions, a `DryRunPaymentGateway` returned `{status: "ok"}` on `.refund()` without issuing a charge reversal.',
        trap:
          'Callers trusted the parent post-condition ("refund completed") and marked invoices Settled despite zero funds moving.',
        resolution:
          'Separate `SimulationGateway` cleanly or enforce post-conditions via typed capability protocols.',
        takeaway:
          'Liskov covers behavioral promises too—a silent no-op breaks caller assumptions worse than an explicit type mismatch.',
      },
      {
        id: 'lsp-composition-win',
        kind: 'architecture-win',
        tag: 'CLEAN WIN',
        title: 'Swapping Redis vs. In-Memory Cache Doubles Without Branching',
        context:
          'Integration tests and production workers share a uniform `CacheProtocol` (`get`/`set`/`delete`) contract.',
        trap:
          'Custom test mocks previously diverged on TTL semantics, forcing `if isinstance(cache, RedisCache)` hacks in handlers.',
        resolution:
          'Enforcing identical expiration and return invariants across both implementations removed every `isinstance` guard.',
        takeaway:
          'True Liskov substitutability means callers never check concrete subtypes with `isinstance()`.',
      },
    ],
  },
  {
    letter: 'I',
    name: 'Interface Segregation Principle (ISP)',
    tagline: 'Clients should not be forced to implement methods they do not use.',
    analogy: 'Separate Breakfast, Dinner, and Drinks menus instead of forcing an espresso kiosk to stock 50 steak ingredients.',
    companyScenario: 'A fat NotificationClient interface requires send_text(), attach_pdf(), and register_push_token(). Adding TwilioSMS forces dummy attach_pdf() stubs.',
    whenToUse: ['When implementing an interface forces you to write `pass` or `return None` for irrelevant methods.'],
    whenNotToUse: ['Do not split cohesive 2-method interfaces (like `get`/`set` on a Cache) into single-method micro-interfaces.'],
    badCode: `class Notifier(ABC):\n    @abstractmethod def send_sms(self): ...\n    @abstractmethod def attach_pdf(self): ...`,
    goodCode: `class TextSender(Protocol):\n    def send_text(self, to: str, msg: str) -> None: ...`,
    stories: [
      {
        id: 'isp-fat-notifier-bug',
        kind: 'production-bug',
        tag: '2 AM BUG',
        title: 'Fat `DocumentStore` Interface Broke S3 Deploy With Unused SQL Methods',
        context:
          'Every storage adapter implemented a single 12-method `DataRepository` ABC combining vector search, SQL transactions, and blob streaming.',
        trap:
          'Adding a required `.begin_txn()` method for Postgres forced S3 and Redis adapters to ship stub `pass` methods that masked a live checkout bug.',
        resolution:
          'Narrowing capabilities into small Protocols (`BlobReader`, `TransactionalStore`, `VectorSearchable`) eliminated stub code completely.',
        takeaway:
          'When subclasses implement unused methods with `pass` or `NotImplementedError`, split the interface immediately.',
      },
      {
        id: 'isp-micro-split-wrong',
        kind: 'wrong-pattern',
        tag: 'WRONG PATTERN',
        title: 'Fragmenting Cohesive Cache Methods Into Single-Method Roles',
        context:
          'An engineer split `CacheClient` (`get`, `set`, `delete`) into three separate files: `CacheGetter`, `CacheSetter`, and `CacheDeleter`.',
        trap:
          'Every service constructor swelled to 6 injected dependencies just to read and write a single session key.',
        resolution:
          'Keep tightly paired operations (`get`/`set`/`delete`) together while separating genuinely independent roles (`AdminPurger`, `MetricsReader`).',
        takeaway:
          'Segregate interfaces along distinct client needs—do not shred cohesive 3-method tools into single-method confetti.',
      },
      {
        id: 'isp-python-protocol-win',
        kind: 'architecture-win',
        tag: 'CLEAN WIN',
        title: 'Structural `Protocol` Typing Shrinks FastAPI Route Coupling',
        context:
          'Billing endpoints originally accepted a giant `AppContainer` object carrying DB pools, Kafka producers, and S3 clients.',
        trap:
          'Unit testing a simple promo endpoint required mocking 14 unrelated container attributes.',
        resolution:
          'Typing route dependencies with narrow `Protocol` interfaces (`PromoStore`, `AuditLogger`) cut test setup to 3 lines.',
        takeaway:
          'Functions should ask only for the minimal `Protocol` slice they actually invoke.',
      },
    ],
  },
  {
    letter: 'D',
    name: 'Dependency Inversion Principle (DIP)',
    tagline: 'High-level business logic should depend on abstractions, not hardcoded low-level SDKs.',
    analogy: 'A desk lamp plugs into a standard wall outlet; it is not wired directly into a coal or solar power plant.',
    companyScenario: 'RAGService instantiates PineconeClient(api_key="prod") inside __init__. Unit tests on CI fail because they cannot swap in an in-memory fake.',
    whenToUse: ['Always inject external I/O boundaries (Database, Redis, HTTP API, LLM SDK, Clock) via __init__.'],
    whenNotToUse: ['Do NOT inject pure stateless helpers (json.dumps, math.sqrt)—call them directly.'],
    badCode: `class BillingService:\n    def __init__(self): self.stripe = StripeSDK("sk_live_...")`,
    goodCode: `class BillingService:\n    def __init__(self, gateway: PaymentGateway): self.gateway = gateway`,
    stories: [
      {
        id: 'dip-ci-pinecone-bug',
        kind: 'production-bug',
        tag: '2 AM BUG',
        title: 'Hardcoded SDK Constructor Charged Staging Cards During CI Run',
        context:
          '`RAGRetriever.__init__()` directly instantiated `PineconeClient()` and read environment keys globally inside business classes.',
        trap:
          'A developer running tests locally with stale `.env` variables accidentally cleared live sandbox vector indexes.',
        resolution:
          'Injecting a `VectorIndex` abstraction through `__init__` made CI bind a deterministic `InMemoryVectorFake` by default.',
        takeaway:
          'Never instantiate remote SDKs (`DB`, `Redis`, `Stripe`, `OpenAI`, `Pinecone`) directly inside domain `__init__`.',
      },
      {
        id: 'dip-overinject-wrong',
        kind: 'wrong-pattern',
        tag: 'WRONG PATTERN',
        title: 'Wrapping `json.dumps` and `math.sqrt` Behind Abstract Factories',
        context:
          'Taking "depend on abstractions" dogmatically, a codebase injected `JsonSerializerInterface` and `ClockMath` into every helper.',
        trap:
          'Pure deterministic utilities gained zero testability benefit while constructors doubled in boilerplate.',
        resolution:
          'Inject side-effecting I/O boundaries (databases, HTTP clients, queues, non-deterministic clocks); call pure utilities directly.',
        takeaway:
          'Reserve Dependency Inversion for volatile I/O boundaries and policy swap points—not pure functions.',
      },
      {
        id: 'dip-clock-inject-win',
        kind: 'architecture-win',
        tag: 'CLEAN WIN',
        title: 'Injecting `clock()` Eliminated Flaky Rate-Limit & JWT Expiry Tests',
        context:
          'Token-bucket rate limiters and JWT validators originally called `time.time()` directly inside core algorithms.',
        trap:
          'CI suites relied on `time.sleep(1.1)` and flaked under slow shared runners.',
        resolution:
          'Injecting `now_fn: Callable[[], float] = time.time` let tests simulate 24 hours of token refill and expiry in <1ms.',
        takeaway:
          'Treating `clock()` as an injected dependency turns slow flaky time tests into instant deterministic unit checks.',
      },
    ],
  },
]
export const LLD_PROBLEMS: LldProblem[] = [
  {
    id: 'lld-06-tic-tac-toe',
    tier: 'A',
    timeBudget: '45 min',
    title: '1. Extensible Tic-Tac-Toe (O(1) Win Check & N×N)',
    patterns: ['Strategy Pattern (WinRule)', 'Command Pattern (Undo)', 'O(1) Tally Counters'],
    analogy: 'Instead of re-reading the entire chalkboard after every X or O, each player keeps a tally card per row, column, and two diagonals—winning the instant any tally hits N.',
    coreChallenge: 'Support arbitrary N×N boards and K players cleanly with O(1) per-move win detection and deterministic move validation.',
    classes: [
      { name: 'Board', role: 'Owns N×N grid bounds, occupancy check, and row/col/diag tally counters.' },
      { name: 'WinDetectionStrategy', role: 'Checks O(1) row/col/diag counters (or swappable K-in-a-row rule).' },
      { name: 'Game', role: 'Drives turn deque, validates bounds, and records MoveCommand history.' },
    ],
    invariant: 'Every valid move updates row[r], col[c], diag, and anti_diag in O(1); win occurs immediately when abs(counter) == N.',
    codeSnippet: `self.rows[r] += sign\nself.cols[c] += sign\nif abs(self.rows[r]) == self.n or abs(self.cols[c]) == self.n:\n    return True`,
    twist: {
      prompt: '60-Min Twist: Expand from 3×3 (2 players) to 5×5 with 3 players, custom symbols, and full Undo.',
      solution: 'Key per-player tally maps inside WinDetectionStrategy and push Move(player, r, c) onto an undo stack—Game loop stays completely unchanged.',
    },
    rubricChecklist: [
      'Win detection runs in O(1) per move rather than scanning O(N²) cells.',
      'Invalid bounds or already-occupied cells reject safely without advancing the turn.',
      'Turn order uses a clean deque rotating players dynamically.',
    ],
    stories: [
      {
        id: 'ttt-on2-bug',
        kind: 'production-bug',
        tag: '2 AM BUG',
        title: 'Full-Board O(N²) Scan Timed Out When Scaled to a 1,000×1,000 Connect-N Board',
        context: 'A game engine re-scanned every row, column, and diagonal from scratch after every single tap.',
        trap: 'Scanning N² cells per move made replay simulations O(N⁴), stalling backend tournament verifiers!',
        resolution: 'Tracking per-player row, column, and diagonal counters turned every move check into O(1) arithmetic.',
        takeaway: 'Maintain incremental row/col/diagonal counters (`O(1)` per move) instead of rescanning the board.',
      },
      {
        id: 'ttt-turnflip-wrong',
        kind: 'wrong-pattern',
        tag: 'WRONG PATTERN',
        title: 'Advancing Turn Before Validating Occupancy Skipped Player Turns on Misclicks',
        context: 'A game loop popped the active player first, then checked if cell `(r, c)` was empty.',
        trap: 'Tapping an occupied square raised an error AND handed the turn straight to the opponent!',
        resolution: 'Validating coordinates and occupancy before mutating board state or rotating the turn queue kept turns fair.',
        takeaway: 'Validate all move preconditions atomically before mutating board state or advancing turn queues.',
      },
      {
        id: 'ttt-cmd-win',
        kind: 'architecture-win',
        tag: 'CLEAN WIN',
        title: 'Parametric Board(n) + Turn Deque Handled 3-Player 5×5 Twist in 10 Lines',
        context: 'Using `deque(players)` and per-player count maps instead of hardcoded `player == "X"` booleans.',
        trap: 'Boolean `is_x_turn` flags break immediately when interviewers ask for 3 or 4 players.',
        resolution: 'Queue-based turn rotation + `Player(name, piece)` objects passed the 3-player extension cleanly.',
        takeaway: 'Model turns with a `deque` of `Player` objects from minute 1—never a hardcoded `is_player_one` boolean.',
      },
    ],
  },
  {
    id: 'lld-07-snake-and-ladder',
    tier: 'A',
    timeBudget: '45 min',
    title: '2. Snake & Ladder (Cycle Guard & Multi-Dice)',
    patterns: ['DiceStrategy', 'Setup Cycle Validation', 'Deque Turn Queue'],
    analogy: 'Think of snakes and ladders as one-way teleporters on a numbered track—you validate at board setup that two teleporters never trap players in an infinite loop.',
    coreChallenge: 'Prevent infinite jump cycles during setup, enforce exact-100 finish rules, and swap multi-dice or consecutive-6 rules cleanly.',
    classes: [
      { name: 'Board', role: 'Stores size and validated jump map (snakes head>tail, ladders start<end).' },
      { name: 'DiceStrategy', role: 'Supports SingleDice, MultiDice, or deterministic rigged test dice.' },
      { name: 'Game', role: 'Rotates Player turn deque until first player lands strictly on size.' },
    ],
    invariant: 'No cell may have both a snake and a ladder, and following jumps from any cell must terminate without cycles.',
    codeSnippet: `nxt = pos + roll\nif nxt <= self.size:\n    pos = self.jumps.get(nxt, nxt)`,
    twist: {
      prompt: '60-Min Twist: Roll 2 dice per turn, grant bonus turns on a 6, and forfeit all 3 moves if a player rolls three consecutive 6s.',
      solution: 'Swap in MultiDiceStrategy and enforce the 3-sixes streak rollback inside TurnManager without editing Board jump resolution.',
    },
    rubricChecklist: [
      'Setup rejects invalid jumps (snake going up, ladder going down, or cycles).',
      'Rolls overshooting board_size keep player safely at current position.',
      'Dice injected via Strategy/Protocol for deterministic unit tests (no untestable raw random calls).',
    ],
    stories: [
      {
        id: 'snk-cycle-bug',
        kind: 'production-bug',
        tag: '2 AM BUG',
        title: 'Chained Ladder 14->42 + Snake 42->14 Froze Game Server in Infinite `while` Loop',
        context: 'A user-created custom board allowed placing a snake head on the exact landing square of a ladder.',
        trap: 'Resolving chained jumps in `while pos in jumps:` hung the game worker at 100% CPU forever!',
        resolution: 'Adding cycle detection + enforcing one jump per cell at board initialization prevented infinite loops completely.',
        takeaway: 'Validate snake/ladder invariants (`head > tail`, `start < end`, zero cycles) at construction time.',
      },
      {
        id: 'snk-rand-wrong',
        kind: 'wrong-pattern',
        tag: 'WRONG PATTERN',
        title: 'Hardcoding `random.randint(1, 6)` Inside `Game.play()` Made Tests Flaky',
        context: 'Every automated test rolled random dice and asserted the game eventually finished.',
        trap: 'Rare runs hit consecutive snake streaks and timed out CI pipelines randomly!',
        resolution: 'Injecting a `DiceStrategy` interface let unit tests pass scripted sequences while prod runs `RandomDice`.',
        takeaway: 'Always inject randomness (`Dice`, `Clock`, `IdGenerator`) behind a tiny interface so tests stay 100% deterministic.',
      },
      {
        id: 'snk-deque-win',
        kind: 'architecture-win',
        tag: 'CLEAN WIN',
        title: 'Exact-Finish Guard + Clean Turn Deque Passed Flipkart Twist in 15 Minutes',
        context: 'Decoupling jump lookup from turn rotation made bonus-roll rules trivial to plug in.',
        trap: 'Monolithic loops mixed dice rolling, board bounds, and winner announcements in one 90-line function.',
        resolution: 'Small `Board.resolve(pos)` + `DiceStrategy.roll()` kept the core loop under 20 lines.',
        takeaway: 'Separate Board geometry/jumps from Turn rotation and Dice rules.',
      },
    ],
  },
  {
    id: 'lld-08-chess',
    tier: 'A',
    timeBudget: '90 min',
    title: '3. Chess Engine (Polymorphic Pieces & Move Undo)',
    patterns: ['Polymorphism (Piece.can_move)', 'Command Pattern (MoveCommand Undo)', 'Factory'],
    analogy: 'Each chess piece carries its own movement rulebook, while every turn writes a reversible receipt (`MoveCommand`) so undoing restores both board position and captured pieces.',
    coreChallenge: 'Validate distinct piece moves without giant `if piece == "KNIGHT"` blocks on `Board`, block friendly fire/path collisions, and support clean Undo.',
    classes: [
      { name: 'Piece (ABC)', role: 'Subclasses King, Queen, Rook, Bishop, Knight, Pawn each owning can_move(board, src, dst).' },
      { name: 'Board', role: '8×8 cell matrix, path-clear check for sliding pieces, and apply/undo execution.' },
      { name: 'MoveCommand', role: 'Records (src, dst, moved_piece, captured_piece) for exact O(1) Undo.' },
    ],
    invariant: 'Sliding pieces (Rook/Bishop/Queen) verify unobstructed intermediate squares; destination cannot hold a same-color piece.',
    codeSnippet: `if not piece or piece.color != self.turn:\n    raise ValueError("Invalid turn")\nif piece.can_move(self.board, src, dst): ...`,
    twist: {
      prompt: '60-Min Twist: Support Pawn Promotion + Multi-Move Undo without corrupting captured piece history.',
      solution: 'Store `replaced_piece` inside `MoveCommand.undo()` so undoing a promoted move restores the original Pawn cleanly.',
    },
    rubricChecklist: [
      'Piece movement rules live on Piece subclasses (no giant type-switch inside Board).',
      'Sliding pieces verify intermediate squares are empty; Knights jump freely.',
      'MoveCommand restores captured pieces and turn color cleanly on Undo.',
    ],
    stories: [
      {
        id: 'chs-if-wrong',
        kind: 'wrong-pattern',
        tag: 'WRONG PATTERN',
        title: 'Putting All 6 Piece Rules Inside `Board.move()` Created a 450-Line Monolith',
        context: 'A candidate checked `if piece.type == "ROOK": ... elif piece.type == "BISHOP": ...` inside `Board`.',
        trap: 'Adding castling and promotion logic broke pawn captures and exceeded readability limits during review!',
        resolution: 'Moving `can_move(board, src, dst)` onto each `Piece` subclass kept every class clean and testable.',
        takeaway: 'Delegate piece-specific movement math via polymorphism (`piece.can_move(...)`).',
      },
      {
        id: 'chs-jump-bug',
        kind: 'production-bug',
        tag: '2 AM BUG',
        title: 'Rook & Queen Teleported Through Blocking Pawns Due to Missing Path-Clear Loop',
        context: 'A validator checked only row/column alignment (`r1 == r2 or c1 == c2`) for Rooks.',
        trap: 'Rooks jumped straight over friendly pieces on row 2 to capture the enemy King on row 8!',
        resolution: 'Adding a shared `board.is_path_clear(src, dst)` stepper for sliding pieces stopped illegal jumps.',
        takeaway: 'Factor shared straight/diagonal path-clear traversal onto `Board` for sliding pieces.',
      },
      {
        id: 'chs-cmd-win',
        kind: 'architecture-win',
        tag: 'CLEAN WIN',
        title: 'Lightweight `MoveCommand` Stack Enabled Instant Undo & PGN Replay Without Board Clones',
        context: 'Recording `(src, dst, moved, captured)` per move instead of deep-copying 64-square boards.',
        trap: 'Deep-copying 64 objects on every search ply slowed game tree evaluation 12x.',
        resolution: 'Command-based `execute()` and `undo()` made move rollbacks instantaneous and zero-allocation.',
        takeaway: 'Use `MoveCommand` deltas for fast, exact Chess undo and replay.',
      },
    ],
  },
  {
    id: 'lld-01-parking-lot',
    tier: 'B',
    timeBudget: '90 min',
    title: '4. Multi-Floor Parking Lot & EV Charging Billing',
    patterns: ['Factory Pattern', 'Strategy Pattern (Pricing)', 'Per-Floor Thread Lock'],
    analogy: 'Think of each floor + vehicle size as its own express toll lane with a ticket booth—bikes entering Floor 1 never queue behind a payment receipt printing on Floor 4.',
    coreChallenge: 'Assign nearest available spot for Bike/Car/Truck/EV concurrently without double-booking when 2 cars enter at the same millisecond.',
    classes: [
      { name: 'ParkingLot', role: 'Orchestrates floors, entry/exit gates, and active Ticket registry.' },
      { name: 'ParkingSpot', role: 'Holds spot_id, vehicle_type, is_free, and atomic lock.' },
      { name: 'PricingStrategy (ABC)', role: 'HourlyPricing, WeekendSurgePricing, EVKilowattPricing.' },
    ],
    invariant: 'Lock per floor/spot-type bucket (not a single global lock) so Car entry on Floor 1 never blocks Bike entry on Floor 2.',
    codeSnippet: `class PricingStrategy(Protocol):\n    def calculate(self, hours: float, kwh: float = 0) -> float: ...`,
    twist: {
      prompt: '60-Min Twist: Add multi-floor EV charging bays with per-kWh surcharge + idle penalty after full charge without touching Gate entry code.',
      solution: 'Attach an optional MeteredCharger capability onto ParkingSpot and plug in EvKilowattPricing(PricingStrategy)—zero edits to entry gate allocation.',
    },
    rubricChecklist: [
      'Spot allocation uses min-heap / O(log N) lookup rather than full-lot linear scan.',
      'Locks are partitioned per (floor, spot_type), never one global mutex.',
      'Pricing rules swap via Strategy without editing ParkingLot.',
    ],
    stories: [
      {
        id: 'prk-global-lock-bug',
        kind: 'production-bug',
        tag: '2 AM BUG',
        title: 'Single Global Lock Backed Up Airport Entry Gates Across 5 Floors',
        context:
          'A multi-level garage wrapped all spot assignment queries under one shared `threading.Lock()` inside `ParkingLot`.',
        trap:
          'When Gate 4 stalled waiting for a payment receipt on Floor 4, motorcycle riders on Floor 1 timed out at the barrier.',
        resolution:
          'Partitioning locks per `(floor_id, spot_type)` bucket isolated contention cleanly across floors and vehicle sizes.',
        takeaway:
          'Shard concurrency locks to the smallest independent invariant (`floor + vehicle_type`), never global system state.',
      },
      {
        id: 'prk-ev-fallback-wrong',
        kind: 'wrong-pattern',
        tag: 'WRONG PATTERN',
        title: 'Mixing Spot Assignment With Charger Metering Inside `ParkingSpot`',
        context:
          'An early design hard-coded EV kilowatt-hour pricing formulas inside `Spot.release()`.',
        trap:
          'Adding weekend surge rates and tiered EV fast-charger tariffs forced invasive changes to core concurrency assignment code.',
        resolution:
          'Separating spot allocation from pluggable `PricingStrategy` objects kept availability locking completely decoupled from billing rules.',
        takeaway:
          'Keep concurrency-critical allocation logic cleanly separate from extensible pricing policies.',
      },
      {
        id: 'prk-heap-spot-win',
        kind: 'architecture-win',
        tag: 'CLEAN WIN',
        title: 'Nearest-to-Gate Min-Heaps Cut Dispatch Assignment From O(N) to O(log N)',
        context:
          'A 10,000-spot stadium lot previously scanned every floor spot sequentially on car arrival.',
        trap:
          'Evening event rush caused 400ms linear scan spikes on nearly full lots.',
        resolution:
          'Maintaining per-type min-heaps keyed by `(distance_to_gate, spot_id)` assigned the closest open bay in microseconds.',
        takeaway:
          'Pair a `min-heap` of free bays per vehicle class with an `O(1)` ticket lookup map for instant park and vacate.',
      },
    ],
  },
  {
    id: 'lld-02-splitwise',
    tier: 'B',
    timeBudget: '90 min',
    title: '5. Splitwise Group Expense & Debt Simplifier',
    patterns: ['Strategy Pattern (Equal / Exact / Percent Split)', 'Min-Max Heap Debt Settlement'],
    analogy: 'Instead of paying three circular restaurant IOUs among friends, sum everyone’s net tab in integer pennies and pair the biggest lender with the biggest borrower.',
    coreChallenge: 'Validate split rules cleanly and minimize total wire transfers among N friends from O(N²) edges down to at most N-1 transactions.',
    classes: [
      { name: 'SplitValidator (Strategy)', role: 'Verifies sum(splits) == total_amount and percentages == 100%.' },
      { name: 'DebtSimplifier', role: 'Greedily matches max creditor with max debtor using two heaps in O(V log V).' },
    ],
    invariant: 'Conservation of money: sum of all net user balances in any group must strictly equal 0 after every expense.',
    codeSnippet: `creditors = [(-amt, u) for u, amt in balances.items() if amt > 0]\ndebtors = [(amt, u) for u, amt in balances.items() if amt < 0]`,
    twist: {
      prompt: '60-Min Twist: Support "Split by Shares" ([2, 1, 1]) while guaranteeing zero phantom penny drift on $100 / 3.',
      solution: 'Implement SharesSplit(SplitStrategy) using integer floor division in cents + deterministic remainder distribution to the first rem participants.',
    },
    rubricChecklist: [
      'All currency stored in integer cents/paise (zero float drift).',
      'Equal/Exact/Percent splits share one polymorphic SplitStrategy contract.',
      'Net group balances strictly sum to 0 after every expense.',
    ],
    stories: [
      {
        id: 'spl-float-penny-bug',
        kind: 'production-bug',
        tag: '2 AM BUG',
        title: 'Floating-Point `100 / 3` Split Broke Zero-Sum Group Conservation',
        context:
          'Three friends split a `$100` dinner equally using `float(100 / 3) = 33.33` per share without remainder allocation.',
        trap:
          'Balances summed to `$99.99` instead of `$100.00`, causing settlement ledgers to hang with a permanent `$0.01` phantom debt.',
        resolution:
          'Storing all amounts as integer `cents` (`10000`) and assigning `total_cents % n` remainder cents deterministically preserved zero-sum invariants.',
        takeaway:
          'Never store split currency in floats—use integer minor units (`cents`/`paise`) and explicitly assign division remainders.',
      },
      {
        id: 'spl-pairwise-n2-wrong',
        kind: 'wrong-pattern',
        tag: 'WRONG PATTERN',
        title: 'Executing Every Raw Peer-to-Peer IOU Instead of Netting First',
        context:
          'A group tracker billed A -> B, B -> C, and C -> A as three separate bank transfers at trip end.',
        trap:
          'Cyclic IOUs inflated UPI/bank settlement fees and confused users seeing circular notifications.',
        resolution:
          'Reducing each user to one net group balance (`net[u]`) and greedily matching max creditor against max debtor cuts transfers to <= `N - 1`.',
        takeaway:
          'Always compute net member balances first; greedy creditor/debtor heap pairing minimizes settlement hops.',
      },
      {
        id: 'spl-strategy-split-win',
        kind: 'architecture-win',
        tag: 'CLEAN WIN',
        title: 'Validating Equal, Exact & Percent Splits Behind One Common Interface',
        context:
          'Users split itemized bills with percentages, fixed overrides, and shares across trips.',
        trap:
          'If/else UI handlers previously persisted unvalidated splits whose totals silently mismatched the bill.',
        resolution:
          'Enforcing `SplitStrategy.compute_shares(total_cents, metadata)` atomically guaranteed zero-sum conservation before commit.',
        takeaway:
          'Convert every split mode (`Equal`, `Exact`, `Percent`) into exact integer share vectors validated against total before saving.',
      },
    ],
  },
  {
    id: 'lld-03-bookmyshow',
    tier: 'B',
    timeBudget: '90 min',
    title: '6. BookMyShow Movie Seat Locking Engine',
    patterns: ['State Pattern (Available -> Held -> Booked)', 'Optimistic Concurrency / Redis TTL'],
    analogy: 'Like placing a 7-minute reserved tag on concert chairs during UPI checkout—if the buyer vanishes, the timer automatically releases the chairs without stalling other shoppers.',
    coreChallenge: 'Hold selected seats for 5 minutes during payment checkout without deadlocking or allowing two users to book Seat A12.',
    classes: [
      { name: 'SeatLockManager', role: 'Uses Redis SET NX EX 300 or DB version column to grant 5-min exclusive hold.' },
      { name: 'BookingState (State)', role: 'Transitions Created -> PaymentPending -> Confirmed / Expired.' },
    ],
    invariant: 'UPDATE show_seats SET status="HELD", version=version+1 WHERE seat_id=:id AND status="AVAILABLE" AND version=:v.',
    codeSnippet: `def hold_seat(redis_conn, show_id: str, seat_id: str, user_id: str) -> bool:\n    return bool(redis_conn.set(f"lock:{show_id}:{seat_id}", user_id, nx=True, ex=420))`,
    twist: {
      prompt: '60-Min Twist: A group selects 4 adjacent seats [A1..A4], and A4 gets grabbed concurrently. Guarantee all-or-nothing atomic group locking with zero deadlocks.',
      solution: 'Sort seat_ids canonically before acquiring locks (deadlock prevention), and roll back previously held seats in a finally block if any seat in the batch fails.',
    },
    rubricChecklist: [
      'Temporary checkout locks expire automatically via TTL (never permanent DB holds).',
      'Group seat locks acquire in canonical sorted order to prevent deadlocks.',
      'Final booking confirmation verifies both owner and unexpired hold atomically.',
    ],
    stories: [
      {
        id: 'bms-double-book-bug',
        kind: 'production-bug',
        tag: '2 AM BUG',
        title: 'Two Buyers Charged for Seat B12 on Opening Night',
        context:
          'At 7:00 PM Friday premiere traffic, two customers selected Seat B12 at the same millisecond while Checkout ran `SELECT status FROM seats` then `UPDATE seats SET status = "BOOKED"`.',
        trap:
          'Without a row lock or optimistic version check, both threads read `AVAILABLE` before either committed—charging both cards and assigning two tickets to one chair.',
        resolution:
          'Adding an atomic optimistic check (`WHERE seat_id = :id AND version = :expected`) or Redis `SET NX EX` lock ensured only the first committer won while the second received HTTP 409.',
        takeaway:
          'Read-then-write without CAS (`version`) or row locking always fails under concurrent checkout spikes.',
      },
      {
        id: 'bms-stale-hold-wrong',
        kind: 'wrong-pattern',
        tag: 'WRONG PATTERN',
        title: 'Indefinite DB Holds Without TTL or Using Read Caches as Locks',
        context:
          'A team held seats indefinitely in PostgreSQL when clicking "Proceed to Pay" and relied on background crons or Cache-Aside reads to decide availability.',
        trap:
          'Users who closed their browser tab mid-UPI prompt locked 30% of prime center seats forever, while stale read caches showed already-taken seats as purchasable.',
        resolution:
          'Pairing a strict 5-to-7 minute Redis TTL (`EX 420`) temporary hold with an ACID primary-DB confirmation guarantees automatic release on abandonment.',
        takeaway:
          'Temporary reservation locks belong in TTL-expiring stores (`Redis SET NX EX`) plus DB state guards—never read caches.',
      },
      {
        id: 'bms-pessimistic-vs-optimistic',
        kind: 'system-map',
        tag: 'PRODUCTION MAP',
        title: 'Optimistic Version CAS vs. Pessimistic `SELECT ... FOR UPDATE`',
        context:
          'Booking engines balance high throughput when browsing seats with zero double-sales during final payment capture.',
        trap:
          'Holding pessimistic database locks across external 2-minute payment redirects starves connection pools under high traffic.',
        resolution:
          'Seat maps stay lock-free during browsing, short TTL holds serialize checkout entry, and final ACID commit checks owner + unexpired lease atomically.',
        takeaway:
          'Use Redis TTL leases for human checkout windows and transactional version/ownership guards for permanent DB writes.',
      },
      {
        id: 'bms-webhook-idempotent-win',
        kind: 'architecture-win',
        tag: 'CLEAN WIN',
        title: 'Idempotent Payment Callback Handled Late Gateways Safely',
        context:
          'A slow bank webhook confirmed payment at minute 7:05 just after the checkout lease timer expired and released Seat B12.',
        trap:
          'Blindly forcing `status = BOOKED` on webhook arrival risks overwriting another buyer who claimed the newly released seat.',
        resolution:
          'Verifying `held_by == user_id AND expires_at >= now()` inside the confirmation transaction cleanly triggers an automatic refund instead of double-booking.',
        takeaway:
          'Always re-check hold ownership inside the final booking transaction rather than trusting stale UI state.',
      },
    ],
  },
  {
    id: 'lld-04-elevator',
    tier: 'B',
    timeBudget: '90 min',
    title: '7. Smart Multi-Elevator Dispatcher (SCAN / LOOK)',
    patterns: ['State Pattern (MovingUp / MovingDown / Idle)', 'Observer Pattern', 'LOOK Scheduling'],
    analogy: 'Like a train clearing every station along its northbound track before flipping tracks southbound—avoiding endless U-turns around busy middle stations.',
    coreChallenge: 'Avoid starvation and minimize wait time by serving all requests in the current travel direction before reversing.',
    classes: [
      { name: 'ElevatorCar', role: 'Maintains up_stops (min-heap) and down_stops (max-heap).' },
      { name: 'DispatchStrategy', role: 'Scores each car by distance + direction alignment.' },
    ],
    invariant: 'An UP-moving elevator services all requested floors >= current_floor in ascending order before flipping state to DOWN.',
    codeSnippet: `if self.direction == "UP" and self.up_heap:\n    return heapq.heappop(self.up_heap)`,
    twist: {
      prompt: '60-Min Twist: Add Express/VIP priority calls and Out-Of-Service maintenance lockdown cleanly.',
      solution: 'Introduce MaintenanceState (rejecting new assignments while draining existing passengers) and pluggable DispatchStrategy weighting.',
    },
    rubricChecklist: [
      'Dual up_min_heap / down_max_heap avoids directional starvation.',
      'Hall call matching checks both distance and travel direction alignment.',
      'State transitions isolate Idle, MovingUp, MovingDown, and Maintenance.',
    ],
    stories: [
      {
        id: 'elv-nearest-starve-bug',
        kind: 'production-bug',
        tag: '2 AM BUG',
        title: 'Greedy Nearest-Floor Scheduling Starved Top-Floor Passengers',
        context:
          'An office tower dispatcher always reversed toward whichever external button sat nearest `current_floor`.',
        trap:
          'Busy mid-building traffic (Floors 4–8) kept ping-ponging every car in the middle—leaving Floor 20 riders waiting 9+ minutes.',
        resolution:
          'Adopting LOOK scheduling forced each car to finish all queued stops in its travel direction before reversing.',
        takeaway:
          'Greedy nearest-request scheduling causes directional starvation; use LOOK (`up_min_heap` + `down_max_heap`).',
      },
      {
        id: 'elv-wrong-direction-wrong',
        kind: 'wrong-pattern',
        tag: 'WRONG PATTERN',
        title: 'Ignoring Request Direction When Matching Moving Cars',
        context:
          'A dispatcher assigned an UP-bound elevator at Floor 3 to a passenger at Floor 5 pressing DOWN.',
        trap:
          'The car stopped at Floor 5 heading UP to Floor 18 while the rider waited through a full round-trip.',
        resolution:
          'Scoring direction alignment (`car.direction == req.direction` and ahead of car) prevents wasted round-trip detours.',
        takeaway:
          'Match hall calls only to cars traveling *toward* the floor *and* continuing in the passenger’s requested direction.',
      },
      {
        id: 'elv-state-heap-win',
        kind: 'architecture-win',
        tag: 'CLEAN WIN',
        title: 'Dual Min/Max Heaps + Explicit State Machine Eliminated Lock Bugs',
        context:
          'Separate `up_stops` (min-heap) and `down_stops` (max-heap) replaced ad-hoc sorted arrays inside each `ElevatorCar`.',
        trap:
          'Inserting new button presses mid-trip previously re-sorted arrays incorrectly across direction flips.',
        resolution:
          'Storing directional stops cleanly in dual heaps with a `MovingUp / MovingDown / Idle` State pattern kept dispatch deterministic.',
        takeaway:
          'Separate directional `min-heap` / `max-heap` queues make LOOK elevator reversal an `O(1)` empty-heap check.',
      },
    ],
  },
  {
    id: 'lld-05-notification-router',
    tier: 'B',
    timeBudget: '60 min',
    title: '8. Pluggable Notification & Retry Router (SOLID Showcase)',
    patterns: ['ISP', 'DIP', 'Decorator Pattern (Retry + RateLimit)', 'Factory'],
    analogy: 'Like slipping a waterproof sleeve and shock-absorber over any phone—Retry and RateLimit wrap any NotificationSender without rewriting SMS or Email code.',
    coreChallenge: 'Send OTPs and alerts across Email, SMS, and Push with composable retry backoff without modifying channel classes.',
    classes: [
      { name: 'NotificationSender (Protocol)', role: 'Focused send(recipient, payload) interface.' },
      { name: 'RetryDecorator', role: 'Wraps any NotificationSender with exponential backoff.' },
    ],
    invariant: 'Decorators wrap the same interface they implement, allowing Retry(RateLimit(TwilioSender())) composition.',
    codeSnippet: `class RetrySender:\n    def __init__(self, inner: Sender, retries: int = 3):\n        self.inner, self.retries = inner, retries`,
    twist: {
      prompt: '60-Min Twist: Add WhatsApp channel + per-user quiet-hours suppression without touching Email/SMS or RetryDecorator.',
      solution: 'Register WhatsAppSender implementing NotificationSender in ChannelFactory and wrap with a QuietHoursDecorator.',
    },
    rubricChecklist: [
      'Zero combinatorial subclasses (RetrySmsSender, etc.).',
      'Vendor channels depend strictly on minimal NotificationSender Protocol.',
      'Retries apply jittered backoff rather than tight inline blocking loops.',
    ],
    stories: [
      {
        id: 'ntf-subclass-explosion-bug',
        kind: 'production-bug',
        tag: '2 AM BUG',
        title: 'Cross-Product Inheritance (`RetryRateLimitedTwilioSMS`) Broke Deployments',
        context:
          'An alert service used inheritance to combine channels (`SMS`, `Email`, `Push`) with cross-cutting concerns (`Retry`, `RateLimit`, `AuditLog`).',
        trap:
          'Adding Slack alerts required writing 6 redundant subclasses (`RetriedSlackSender`, `RateLimitedRetriedSlackSender`, ...).',
        resolution:
          'Replacing subclassing with composable `Decorator` wrappers around one minimal `NotificationSender` Protocol reduced classes from 18 to 5.',
        takeaway:
          'Prefer Decorator composition (`Retry(RateLimit(SlackSender()))`) over combinatorial inheritance hierarchies.',
      },
      {
        id: 'ntf-sync-vendor-wrong',
        kind: 'wrong-pattern',
        tag: 'WRONG PATTERN',
        title: 'Retrying Twilio Inline Without Exponential Backoff or Jitter',
        context:
          'A decorator retried failed SMS webhooks 3 times in a tight `for` loop with 0ms wait.',
        trap:
          'When Twilio rate-limited for 2 seconds, tight retries hammered the vendor API and stalled checkout API worker threads.',
        resolution:
          'Offloading async retries to background workers with exponential backoff + random jitter stabilized both checkout and vendor recovery.',
        takeaway:
          'Always pair `RetryDecorator` with jittered backoff and idempotency keys—never tight inline loops on external HTTP APIs.',
      },
      {
        id: 'ntf-protocol-swap-win',
        kind: 'architecture-win',
        tag: 'CLEAN WIN',
        title: 'Clean Protocol Swaps Enabled Chaos Testing With Zero SMS Spend',
        context:
          'Staging load tests wrapped a local `ChaosFailSender` inside the exact production `Retry(RateLimit(...))` chain.',
        trap:
          'Testing retry storms against live SMS providers previously leaked real messages and burned vendor quotas.',
        resolution:
          'Because `ChaosFailSender` satisfied `NotificationSender`, every retry and fallback path ran locally in CI at zero cost.',
        takeaway:
          'Decorating a tiny structural `Protocol` lets you stack behaviors cleanly and chaos-test pipelines in-memory.',
      },
    ],
  },
  {
    id: 'lld-09-uber',
    tier: 'B',
    timeBudget: '90 min',
    title: '9. Uber Ride-Sharing Dispatch & Surge Pricing',
    patterns: ['Strategy Pattern (Matching & Surge Fare)', 'State Machine (RideLifecycle)', 'Atomic CAS Accept'],
    analogy: 'Like an air-traffic controller where two nearby drivers tapping "Accept" race against one atomic switch—the first flips `REQUESTED -> ASSIGNED`, and the second gets a clean "already taken" reply.',
    coreChallenge: 'Match nearby drivers safely, guarantee two drivers never accept the same ride concurrently, and swap vehicle tiers + surge pricing dynamically.',
    classes: [
      { name: 'Ride', role: 'Encapsulates RideStatus state machine (REQUESTED -> ASSIGNED -> IN_PROGRESS -> COMPLETED).' },
      { name: 'DriverMatcher (Strategy)', role: 'NearestDriverStrategy or RatingWeightedStrategy.' },
      { name: 'FareStrategy (Strategy)', role: 'Base + distance + surge multiplier + minimum fare floor.' },
    ],
    invariant: 'Accepting a ride acquires a per-ride lock and verifies `status == REQUESTED` atomically before assigning `driver_id`.',
    codeSnippet: `with ride.lock:\n    if ride.status != RideStatus.REQUESTED:\n        return False\n    ride.assign(driver_id)\n    return True`,
    twist: {
      prompt: '60-Min Twist: Add Auto / Premier / XL tiers, rain-zone surge caps, and automatic fallback re-dispatch if Driver 1 cancels.',
      solution: 'Compose `VehicleTier` fare coefficients inside `FareStrategy` and reset `REQUESTED` cleanly (excluding declined drivers) inside `RideService`.',
    },
    rubricChecklist: [
      'Per-ride lock (never global service lock) prevents two drivers accepting the same ride.',
      'Fare calculation and driver matching inject via Strategy.',
      'Ride state transitions reject starting or completing cancelled/unassigned rides.',
    ],
    stories: [
      {
        id: 'ubr-double-bug',
        kind: 'production-bug',
        tag: '2 AM BUG',
        title: 'Two Drivers Both Confirmed Pickup for the Same Ride Request During Peak Hour',
        context: 'Driver A and Driver B tapped Accept simultaneously while `accept()` checked `if ride.driver is None` outside a lock.',
        trap: 'Both drivers drove toward the same rider while Driver B later overwrote Driver A mid-trip!',
        resolution: 'Adding per-ride CAS / `ride.lock` atomic check-and-set ensured strictly one driver won the ride.',
        takeaway: 'Protect ride acceptance with a per-ride atomic transition (`REQUESTED -> ASSIGNED`)—never global locks.',
      },
      {
        id: 'ubr-tier-wrong',
        kind: 'wrong-pattern',
        tag: 'WRONG PATTERN',
        title: 'Creating `RainyAirportPremierDriver` Subclasses When Adding Ride Tiers',
        context: 'Developers subclassed `Driver` per vehicle tier and surge zone.',
        trap: 'Drivers eligible for both Sedan and XL Airport rides couldn’t dynamically switch modes without recreating objects!',
        resolution: 'Composing `Driver` with `Vehicle` metadata and injectable `FareStrategy` handled multi-tier eligibility cleanly.',
        takeaway: 'Compose vehicle specs and pricing policies instead of subclassing drivers.',
      },
      {
        id: 'ubr-surge-win',
        kind: 'architecture-win',
        tag: 'CLEAN WIN',
        title: 'Pluggable `SurgeFareStrategy` + Driver-Exclude Set Handled Cancellations Smoothly',
        context: 'Tracking `declined_drivers: set[str]` per ride request so re-dispatch skips drivers who already passed.',
        trap: 'Re-matching previously pinged the exact same declining driver in a loop!',
        resolution: 'Filtering candidate pools through `declined_drivers` and isolating surge math in `FareStrategy` kept UX snappy.',
        takeaway: 'Track declined/timed-out drivers per ride attempt so re-dispatch converges immediately.',
      },
    ],
  },
  {
    id: 'lld-10-zerodha',
    tier: 'B',
    timeBudget: '90 min',
    title: '10. Zerodha Stock Order Book & Matching Engine',
    patterns: ['Dual Heaps (Max-Bid / Min-Ask)', 'FIFO Time Priority', 'Observer (Price Alerts)'],
    analogy: 'Think of a stock exchange as two sorted queues facing each other: buyers line up highest-price-first, sellers lowest-price-first, and money is locked in escrow *before* the trade matches.',
    coreChallenge: 'Match Limit/Market orders by Price-Time priority without overspending user cash, while tracking partial fills and weighted-average portfolio P&L.',
    classes: [
      { name: 'OrderBook', role: 'Maintains buy max-heap (-price, seq, order) and sell min-heap (price, seq, order).' },
      { name: 'WalletLedger', role: 'Reserves cash upfront on Buy order creation and settles/refunds price-improvement delta.' },
      { name: 'PriceObserver', role: 'Notifies watchlist alert subscribers when Last Traded Price crosses thresholds.' },
    ],
    invariant: 'Buy matches Ask iff `buy.price >= ask.price`; trade executes at resting order price and reserves funds before entering the book.',
    codeSnippet: `while buy.remaining > 0 and asks and asks[0][0] <= buy.price:\n    ask_price, seq, ask = asks[0]\n    qty = min(buy.remaining, ask.remaining)`,
    twist: {
      prompt: '60-Min Twist: Add Stop-Loss trigger orders and price-improvement cash refunds when Buy @ 105 matches Ask @ 100.',
      solution: 'Attach a StopLossObserver watching Last Traded Price to promote triggered orders into the book, and refund `(limit_price - exec_price) * qty` back to buyer cash.',
    },
    rubricChecklist: [
      'Price-time priority breaks equal prices strictly by monotonic sequence number.',
      'Funds/shares lock upfront on order submission (never post-match) to stop negative cash.',
      'Partial fills update remaining quantities cleanly and notify watchlist observers.',
    ],
    stories: [
      {
        id: 'zer-margin-bug',
        kind: 'production-bug',
        tag: '2 AM BUG',
        title: 'Checking Cash Only at Match Time Let One User Place Ten Concurrent Buy Orders on ₹1,000',
        context: 'A matching demo checked `user.cash >= order_total` only when an order finally matched against a seller.',
        trap: 'One user submitted 10 open Limit Buy orders of ₹1,000 each on a ₹1,000 balance—driving account cash to -₹9,000 when all filled!',
        resolution: 'Moving `cash -= reserved` upfront into `locked_cash` on order submission (and releasing on cancel) preserved solvency invariants.',
        takeaway: 'Reserve buyer cash (and seller holdings) atomically at order placement—never after matching.',
      },
      {
        id: 'zer-scan-wrong',
        kind: 'wrong-pattern',
        tag: 'WRONG PATTERN',
        title: 'Sorting All Open Orders With `list.sort()` on Every Tick Bottlenecked Throughput',
        context: 'An order book stored orders in a flat list and sorted by price + timestamp on every incoming order.',
        trap: 'At 50,000 resting orders, O(N log N) re-sorts per order tanked exchange throughput!',
        resolution: 'Using a max-heap for Bids and min-heap for Asks keyed by `(price, sequence_id)` made best-quote lookup O(1) and match O(log N).',
        takeaway: 'Always model order books with dual price-time priority heaps (`(-bid, seq)` and `(ask, seq)`).',
      },
      {
        id: 'zer-improve-win',
        kind: 'architecture-win',
        tag: 'CLEAN WIN',
        title: 'Resting-Price Execution + Price-Improvement Refund Matched Real Exchange Semantics',
        context: 'Buyer limits at ₹105 while resting Ask sits at ₹100; execution settles at ₹100 and unlocks ₹5 × qty back to buyer.',
        trap: 'Charging buyer limit price instead of resting price leaked phantom cash imbalance between buyer and seller ledgers!',
        resolution: 'Settling at `resting.price` and releasing exact `(limit - exec) * qty` reserve kept cash conservation exact.',
        takeaway: 'Execute at the resting order price and refund any excess reserved limit cash immediately.',
      },
    ],
  },
  {
    id: 'lld-11-swiggy',
    tier: 'B',
    timeBudget: '90 min',
    title: '11. Swiggy / FoodKart Multi-Restaurant Ordering',
    patterns: ['Immutable Order Snapshot', 'State Machine (OrderLifecycle)', 'Coupon Strategy Chain'],
    analogy: 'Like locking menu prices onto a printed receipt the instant you tap Checkout—even if the restaurant edits biryani price 10 seconds later, your confirmed order stays immune.',
    coreChallenge: 'Manage restaurant serviceability by pincode, snapshot prices immutably at checkout, enforce strict order lifecycle states, and apply stacked coupons safely.',
    classes: [
      { name: 'RestaurantCatalog', role: 'Tracks serviceable pincodes, dish stock/prices, and user ratings.' },
      { name: 'Order', role: 'Freezes immutable LineItem price snapshots and guards PLACED -> PREPARING -> OUT_FOR_DELIVERY -> DELIVERED.' },
      { name: 'CouponRule (Strategy)', role: 'Composable Flat, PercentWithCap, and Category rules.' },
    ],
    invariant: 'Orders freeze item prices at checkout (never live-referencing mutable menu prices) and reject out-of-order lifecycle jumps.',
    codeSnippet: `payable = max(0, subtotal - flat_discount)\npct_off = min(cap, (payable * pct) // 100)\nreturn max(0, payable - pct_off)`,
    twist: {
      prompt: '60-Min Twist: A restaurant raises dish prices or marks an item out-of-stock while sitting in the user’s cart, plus add dine-in/takeaway order types.',
      solution: 'Validate live stock and compare `cart_item.quoted_price == menu_item.current_price` at checkout (rejecting stale carts cleanly), and compose delivery vs takeaway fulfillment policies.',
    },
    rubricChecklist: [
      'Line items snapshot price at checkout rather than mutating if menu prices change later.',
      'Order lifecycle rejects skipping stages (e.g. PLACED -> DELIVERED).',
      'Restaurant discovery filters by serviceable pincode and sorts cleanly by rating/price.',
    ],
    stories: [
      {
        id: 'swg-stale-bug',
        kind: 'production-bug',
        tag: '2 AM BUG',
        title: 'Referencing Live `MenuItem.price` Inside `Order` Changed Past Customer Receipts',
        context: 'Completed `Order` objects held pointers to `MenuItem` instead of copying unit prices at checkout.',
        trap: 'When a restaurant raised dosa prices by ₹30 the next morning, historical order receipts retroactively showed the wrong total!',
        resolution: 'Freezing an immutable `OrderLineItem(name, unit_price, qty)` snapshot on order creation protected historical accuracy.',
        takeaway: 'Always copy/freeze unit prices into immutable order line items at checkout time.',
      },
      {
        id: 'swg-session-wrong',
        kind: 'wrong-pattern',
        tag: 'WRONG PATTERN',
        title: 'Mixing Pincode Delivery Routing, Coupon Math, and Rating Sorts Into One `FoodKartManager`',
        context: 'A 600-line manager handled user login, restaurant filtering, coupons, and order tracking in one file.',
        trap: 'Adding a new coupon rule broke pincode delivery filtering tests!',
        resolution: 'Splitting `RestaurantRepo`, `CouponPipeline`, and `OrderService` kept every responsibility under 80 lines.',
        takeaway: 'Separate catalog lookup, coupon evaluation, and order lifecycle states cleanly—Flipkart graders penalize God classes.',
      },
      {
        id: 'swg-coupon-win',
        kind: 'architecture-win',
        tag: 'CLEAN WIN',
        title: 'Deterministic Integer Coupon Chain + Stale-Cart Price Check Passed 2026 Twists Cleanly',
        context: 'Validating cart price drift at checkout and applying ordered coupon discounts floored at `0`.',
        trap: 'Stacking two flat discounts previously produced negative totals (`-₹40` payable)!',
        resolution: 'Clamping payable amounts at `max(0, ...)` and verifying cart prices before payment guaranteed zero negative invoices.',
        takeaway: 'Clamp stacked discounts at `0` and verify cart price/stock freshness atomically at checkout.',
      },
    ],
  },
  {
    id: 'lld-12-rate-limiter-queue',
    tier: 'B',
    timeBudget: '90 min',
    title: '12. Atlassian Rate Limiter & In-Memory Pub-Sub Queue',
    patterns: ['Strategy (TokenBucket / SlidingWindow)', 'Partitioned Pub-Sub', 'Dead-Letter Queue (DLQ)'],
    analogy: 'Think of a nightclub bouncer with a stopwatch (Rate Limiter) paired with numbered kitchen order rails (Queue Partitions) where burnt tickets go to a side tray (DLQ) instead of jamming the whole line.',
    coreChallenge: 'Enforce per-user request quotas with O(1) amortized eviction and run an in-memory multi-topic queue with consumer offsets and DLQ fallback.',
    classes: [
      { name: 'RateLimiter (Strategy)', role: 'Swappable SlidingWindowLimiter vs TokenBucketLimiter sharded per user_id.' },
      { name: 'TopicPartition', role: 'Append-only log with consumer group offset pointer and bounded retry tracking.' },
      { name: 'DeadLetterQueue', role: 'Captures poison-pill messages exceeding max_retries so healthy partitions stay fast.' },
    ],
    invariant: 'Each user’s quota state is isolated; poison-pill messages exceeding `max_retries` move to DLQ rather than blocking subsequent offsets forever.',
    codeSnippet: `if attempts > max_retries:\n    dlq.append(msg)\nelse:\n    processed.append(msg)`,
    twist: {
      prompt: '60-Min Twist: Dynamically switch user tier (`Free` -> `Pro`) mid-flight and prevent poison-pill messages from stalling queue partitions.',
      solution: 'Resolve RateLimiterStrategy dynamically by `user_tier` on check, and cap per-message retries before moving failures to a Dead-Letter Queue.',
    },
    rubricChecklist: [
      'Rate limiter handles boundary bursts cleanly (no 2x fixed-window spikes).',
      'Locks/state shard per user_id or topic partition (zero global bottleneck).',
      'Poison-pill messages route to DLQ after max_retries without dropping healthy events.',
    ],
    stories: [
      {
        id: 'rlq-poison-bug',
        kind: 'production-bug',
        tag: '2 AM BUG',
        title: 'One Malformed UTF-8 Payload Infinite-Retried at Partition Offset 42, Freezing All Downstream Events',
        context: 'An in-memory queue consumer retried failed messages immediately at the head of the queue without a retry limit.',
        trap: 'One bad payload crashed on every retry forever, stalling 100,000 valid events behind offset 42!',
        resolution: 'Tracking `retry_count` per message and routing `failures > max_retries` to a Dead-Letter Queue restored full queue flow.',
        takeaway: 'Every reliable message queue needs bounded retries + a Dead-Letter Queue (DLQ) for poison pills.',
      },
      {
        id: 'rlq-fixed-wrong',
        kind: 'wrong-pattern',
        tag: 'WRONG PATTERN',
        title: 'Using Fixed-Minute Counters Allowed 2x Burst Spikes Across `:59` and `:00`',
        context: 'An Atlassian-style API limiter bucketed counts by `timestamp // 60000`.',
        trap: 'Bursty bots fired full quota at `00:59.9` and full quota again at `01:00.1`, crashing backend search nodes!',
        resolution: 'Swapping in `SlidingWindowLimiter` / `TokenBucketLimiter` capped rolling burst rates smoothly.',
        takeaway: 'Use Sliding Window for strict rolling quotas or Token Bucket for controlled bursts—avoid naive fixed buckets.',
      },
      {
        id: 'rlq-shard-win',
        kind: 'architecture-win',
        tag: 'CLEAN WIN',
        title: 'Per-User Sharded Limiters + Partitioned Pub-Sub Hit Sub-Millisecond Dispatch',
        context: 'Isolating mutexes per user key and topic partition cleanly.',
        trap: 'A single coarse lock serialized all topics and tenants onto one thread.',
        resolution: 'Fine-grained key/partition locking + strategy-based tier configs passed concurrency stress tests cleanly.',
        takeaway: 'Shard locks by user/partition key and inject rate policies via Strategy.',
      },
    ],
  },
]
export const HLD_PROBLEMS: HldProblem[] = [
  {
    id: 'sys-01-code-execution',
    tier: 1,
    title: '1. Remote Code Execution Sandbox (LeetCode / Judge0 — 1,000+ Concurrent Runs)',
    difficulty: 'Medium',
    companies: ['Google', 'Uber', 'HackerRank', 'Amazon'],
    scale: { dau: '1,000,000', peakRps: '1,000 runs/sec (Contest Spike)', latency: '< 25ms API (HTTP 202) · < 2.0s Verdict', ratio: '1:10 Heavy Compute' },
    naiveFailure: {
      setup: 'Single FastAPI web server executes `subprocess.run(["python3", "solution.py"])` synchronously inside the HTTP handler.',
      breakingPoint: '1,000 contest participants click Run simultaneously at 8:00 PM.',
      crashes: [
        'Memory OOM Crash: 1,000 × 50MB Python interpreters = 50GB RAM spike; Linux OOM Killer terminates the web server.',
        'Gateway Timeout (504): 1,000 blocked HTTP workers starve the event loop; Nginx drops connections after 30s.',
        'Host Takeover: Untrusted user code runs `while True: os.fork()` or reads environment secrets.',
      ],
    },
    architectureNodes: [
      { id: 'client', label: '1,000+ Contest Clients', role: 'Submits code via POST /runs and listens for live verdict via SSE stream.', metric: '1,000 RPS', color: '#38BDF8' },
      { id: 'gateway', label: 'Stateless API Gateway', role: 'Validates payload, checks SHA-256 dedup cache, enqueues job, returns 202 Accepted.', metric: '12ms (HTTP 202)', color: '#34D399' },
      { id: 'cache', label: 'Redis Dedup & Pub/Sub', role: 'Caches identical (problem_id, lang, code_hash) verdicts & broadcasts SSE events.', metric: '22% Cache Hit', color: '#FBBF24' },
      { id: 'queue', label: 'Redis Streams / RabbitMQ', role: 'Buffers 1,000+ burst jobs with consumer-group visibility timeouts & DLQ.', metric: 'Zero Dropped Jobs', color: '#818CF8' },
      { id: 'workers', label: 'Cgroup v2 / isolate Workers', role: 'Pulls 1 job per CPU core; runs inside network-disabled Linux namespace (pids.max=32, memory.max=256M).', metric: 'Isolated Sandbox', color: '#FB7185' },
    ],
    chaosScenarios: [
      {
        id: 'loop',
        name: 'Chaos 1: User Submits `while True: pass`',
        trigger: 'Infinite CPU loop inside user submission.',
        brokenWithoutDefense: 'Worker thread spins at 100% CPU forever; eventually all worker slots permanently freeze.',
        defenseMechanism: 'Per-sandbox hardware watchdog (`SIGALRM` / `ITIMER_REAL` + cgroup `cpu.max`) issues `SIGKILL` to the process group at 2.0s and returns `TimeLimitExceeded`.',
      },
      {
        id: 'fork',
        name: 'Chaos 2: Fork Bomb `while True: os.fork()`',
        trigger: 'Exponential process creation attempting to exhaust host PID table.',
        brokenWithoutDefense: 'Host OS runs out of PIDs in <150ms; SSH and container daemon crash.',
        defenseMechanism: 'Linux cgroups v2 `pids.max = 32` (`RLIMIT_NPROC`) + seccomp-bpf syscall filter immediately blocks `clone`/`fork` beyond 32 processes.',
      },
      {
        id: 'crash',
        name: 'Chaos 3: Worker Node Loses Power Mid-Run',
        trigger: 'Spot instance termination while grading Job #4092.',
        brokenWithoutDefense: 'User spinner hangs in `RUNNING` state forever.',
        defenseMechanism: 'Redis Streams `XPENDING` visibility lease (10s): unacknowledged job is reclaimed by a healthy worker (max 2 retries, then Dead-Letter Queue).',
      },
    ],
    seniorPitch: {
      hook: 'We decouple untrusted code execution from the HTTP API using an asynchronous Redis Streams job queue and ephemeral cgroup-isolated worker sandboxes—guaranteeing <20ms API ingestion latency even during a 1,000-user contest spike.',
      flow: 'When a user clicks Run, the API gateway checks a SHA-256 submission cache, writes a PENDING state, enqueues the job, and returns HTTP 202 Accepted. Stateless workers pull jobs at bounded concurrency, execute inside a network-disabled Linux namespace with strict CPU/RAM/PID cgroups, and publish results over Redis Pub/Sub to an SSE gateway.',
      tradeoffs: 'This trades a ~120ms queue-hop overhead for 100% API availability; we cap PIDs at 32 via RLIMIT_NPROC to kill fork bombs and use SSE instead of polling to eliminate 2,000 wasted status RPS.',
      defense: 'We rejected synchronous in-process execution because 1,000 concurrent runs would exhaust worker threads, trigger 504 Gateway Timeouts, and allow one OOM or malicious import to crash the web tier.',
    },
    references: [
      { title: 'ByteByteGo — How Does LeetCode Execute Code Safely?', author: 'Alex Xu', url: 'https://blog.bytebytego.com/', takeaway: 'Visualizing queue decoupling and isolated sandbox worker pools.' },
      { title: 'Judge0 Architecture & IOI isolate Sandbox', author: 'Herman Zvonimir Došilović', url: 'https://github.com/judge0/judge0', takeaway: 'Production open-source code execution using Linux namespaces and cgroups.' },
      { title: 'Hussein Nasser — SSE vs WebSockets vs Long Polling', author: 'Hussein Nasser', url: 'https://www.youtube.com/@hnasr', takeaway: 'Why Server-Sent Events (SSE) + Pub/Sub beats polling for one-way job status streams.' },
    ],
    stories: [
      {
        id: 'exec-sync-subprocess-bug',
        kind: 'production-bug',
        tag: '2 AM BUG',
        title: 'Inline `subprocess.run()` Inside FastAPI Crashed Contest Web Tiers With 504s',
        context:
          'Early judge APIs ran submitted Python scripts directly inside synchronous HTTP handler pods during a live hiring challenge.',
        trap:
          'At 8:00 PM peak burst, 1,000 concurrent runs saturated Uvicorn workers, exhausted RAM (`OOMKilled`), and dropped paying candidates with 504 Timeouts.',
        resolution:
          'Decoupling ingestion via Redis Streams (`HTTP 202 Accepted` in 12ms) and bounding worker pools kept the gateway stable under 10x burst spikes.',
        takeaway:
          'Never execute untrusted or CPU-heavy user workloads synchronously inside web-tier request handlers.',
      },
      {
        id: 'exec-forkbomb-wrong',
        kind: 'wrong-pattern',
        tag: 'WRONG PATTERN',
        title: 'Docker Containers Without `pids.max` Let Fork Bombs Freeze Host Kernels',
        context:
          'A sandbox launched plain Python Docker containers with memory limits but left cgroup PID limits unconfigured.',
        trap:
          'A three-line `while True: os.fork()` submission spawned thousands of processes in 150ms, starving host SSH and kubelet.',
        resolution:
          'Enforcing Linux cgroups v2 (`pids.max=32`, `memory.max=256M`), read-only rootfs, and seccomp-bpf syscall filters neutralized fork bombs instantly.',
        takeaway:
          'Container isolation requires PID caps (`pids.max`), memory limits, disabled networking, and seccomp filters—not memory flags alone.',
      },
      {
        id: 'exec-graceful-k8s-win',
        kind: 'architecture-win',
        tag: 'CLEAN WIN',
        title: 'Redis `XPENDING` Visibility Leases Recovered Grading Jobs Across Spot Reclaims',
        context:
          'Kubernetes spot worker pods running judge sandboxes frequently caught termination notices mid-contest.',
        trap:
          'Pods terminating abruptly left user UI spinners frozen forever on `RUNNING` with orphaned queue payloads.',
        resolution:
          'Pairing K8s `preStop` `SIGTERM` draining with Redis Streams 10s `XPENDING` visibility reclaims ensured failed jobs re-ran automatically on healthy pods.',
        takeaway:
          'Queue visibility leases + graceful Kubernetes shutdown hooks eliminate stranded `RUNNING` states during pod autoscaling.',
      },
    ],
  },
  {
    id: 'sys-02-rate-limiter',
    tier: 1,
    title: '2. Scalable Distributed Rate Limiter (Token Bucket / Sliding Window)',
    difficulty: 'Medium',
    companies: ['Stripe', 'Cloudflare', 'Atlassian', 'Uber'],
    scale: { dau: '50,000,000', peakRps: '100,000 checks/sec', latency: '< 2ms per check', ratio: '1:1 Atomic Read-Write' },
    naiveFailure: {
      setup: 'In-memory Python dict counter per web server instance.',
      breakingPoint: '10 load-balanced servers receive burst traffic from a scraper bot.',
      crashes: [
        'Inconsistent State: Bot gets 10x the allowed quota across 10 servers.',
        'Race Condition: Concurrent GET then INCR in Redis allows 50 requests through a 10-req limit.',
      ],
    },
    architectureNodes: [
      { id: 'client', label: 'API Clients', role: 'Sends HTTP requests with API key / IP.', metric: '100k RPS', color: '#38BDF8' },
      { id: 'edge', label: 'API Gateway Middleware', role: 'Executes atomic Redis Lua script before hitting app controllers.', metric: '< 1.5ms RTT', color: '#34D399' },
      { id: 'redis', label: 'Redis Cluster (Lua EVAL)', role: 'Atomically refills token bucket & decrements tokens in single thread.', metric: 'Atomic 1-Hop', color: '#FBBF24' },
    ],
    chaosScenarios: [
      {
        id: 'race',
        name: 'Chaos 1: 100 Parallel Requests at T=0.001s',
        trigger: 'Concurrent threads read `tokens = 1` simultaneously.',
        brokenWithoutDefense: 'All 100 threads pass the check before any write completes.',
        defenseMechanism: 'Single Redis Lua script (`EVAL`) runs atomically on Redis single-threaded event loop.',
      },
      {
        id: 'outage',
        name: 'Chaos 2: Redis Cluster Node Outage',
        trigger: 'Cache network partition.',
        brokenWithoutDefense: 'Gateway throws 500 error and blocks 100% of legitimate paying customers.',
        defenseMechanism: 'Fail-Open circuit breaker falls back to a local in-memory Token Bucket per gateway pod.',
      },
    ],
    seniorPitch: {
      hook: 'We enforce distributed rate limiting at the API Gateway using a Redis-backed Token Bucket executed inside a single atomic Lua script—delivering sub-2ms overhead at 100k RPS.',
      flow: 'On each request, the gateway hashes the user key to a Redis shard and invokes an EVAL Lua script that calculates elapsed time since last_refill, adds accrued tokens up to capacity, and decrements 1 token or returns HTTP 429 with Retry-After.',
      tradeoffs: 'Token Bucket supports legitimate short bursts while bounding average rate; executing in Lua eliminates GET/SET race conditions and cuts network round-trips to 1.',
      defense: 'We avoided Fixed Window counters due to the 2x boundary spike problem at minute edges, and avoided Sliding Window Logs because storing every timestamp in a sorted set consumes O(N) memory.',
    },
    references: [
      { title: 'Stripe Engineering — Scaling Rate Limiters with Redis', author: 'Stripe Eng', url: 'https://stripe.com/blog/rate-limiters', takeaway: 'Production Token Bucket and load-shedding strategies.' },
    ],
    stories: [
      {
        id: 'rl-boundary-spike-bug',
        kind: 'production-bug',
        tag: '2 AM BUG',
        title: 'Fixed-Window Boundary Burst Let Bots Double Allowed Quota',
        context:
          'An API gateway enforced a 100 req/min limit using simple minute-bucket keys (`rate:user:12:04`).',
        trap:
          'Scrapers sent 100 requests at 12:04:59 and another 100 requests at 12:05:01—delivering 200 hits in 2 seconds and knocking over upstream search.',
        resolution:
          'Switching to continuous Token Bucket refill tracked smoothed quota accrual across time without arbitrary minute-edge cliffs.',
        takeaway:
          'Fixed time windows permit 2x boundary bursts; use Token Bucket or Sliding Window Counter for smooth throttling.',
      },
      {
        id: 'rl-race-get-incr-wrong',
        kind: 'wrong-pattern',
        tag: 'WRONG PATTERN',
        title: 'Checking `GET count` Then Writing `INCR count` Over Two Calls',
        context:
          'A backend service fetched current remaining tokens from Redis, computed refill math in Python, and wrote back the updated value over two separate network calls.',
        trap:
          'Fifty parallel requests read `tokens = 1` simultaneously before any write updated Redis, letting burst concurrency breeze straight past the limit.',
        resolution:
          'Moving refill + decrement logic into one atomic Redis Lua `EVAL` script guaranteed single-threaded read-modify-write atomicity in 1 round-trip.',
        takeaway:
          'Never implement rate-limiter check-and-decrement as two separate Redis calls under concurrency.',
      },
      {
        id: 'rl-fail-open-win',
        kind: 'architecture-win',
        tag: 'CLEAN WIN',
        title: 'Fail-Open Local Fallback Prevented Total Payment Outage',
        context:
          'When a regional Redis shard experienced a brief packet-loss spike, gateway health timeouts threatened to block 100% of checkout API calls.',
        trap:
          'Strict fail-closed enforcement turned a minor cache blip into a complete revenue blackout across unaffected tenants.',
        resolution:
          'Tripping a short fail-open circuit breaker fell back to per-pod in-memory Token Buckets until Redis health probes recovered.',
        takeaway:
          'Decide explicitly between fail-open (preserve checkout revenue) and fail-closed (protect fragile downstream DBs).',
      },
      {
        id: 'rl-sliding-log-memory-map',
        kind: 'system-map',
        tag: 'PRODUCTION MAP',
        title: 'Token Bucket vs. Sorted-Set Request Logs at 50M Users',
        context:
          'High-scale gateways track limits for tens of millions of API keys across multi-region clusters.',
        trap:
          'Storing every individual timestamp in a Redis `ZSET` allocates O(requests) memory per key, exhausting cluster RAM during high-RPS tiers.',
        resolution:
          'Token Bucket stores only two scalar numbers per active user (`tokens`, `last_refill_ms`) with a short idle TTL.',
        takeaway:
          'Two scalars per key (`Token Bucket`) scale to tens of millions of users where raw timestamp logs run out of RAM.',
      },
    ],
  },
  {
    id: 'sys-03-url-shortener',
    tier: 1,
    title: '3. Scalable URL Shortener with Real-Time Click Analytics (TinyURL / Bitly)',
    difficulty: 'Medium',
    companies: ['Atlassian', 'Amazon', 'Microsoft', 'Flipkart'],
    scale: { dau: '100,000,000', peakRps: '50,000 redirects/sec', latency: '< 10ms redirect', ratio: '100:1 Read-Heavy' },
    naiveFailure: {
      setup: 'Random 7-char string + synchronous SQL `UPDATE urls SET clicks = clicks + 1` on every redirect.',
      breakingPoint: 'A celebrity tweets a short link; 50,000 users click it in 1 second.',
      crashes: [
        'Row Lock Contention: 50,000 concurrent UPDATEs on the same row lock PostgreSQL.',
        '301 Redirect Trap: Using 301 Moved Permanently causes browsers to cache the redirect locally, blinding analytics.',
      ],
    },
    architectureNodes: [
      { id: 'keygen', label: 'Snowflake / Range ID Server', role: 'Generates collision-free 64-bit integer encoded in Base62 (7 chars = 3.5T URLs).', metric: 'Zero Collisions', color: '#818CF8' },
      { id: 'cache', label: 'Redis Cache-Aside', role: 'Serves 99% of hot short_code -> long_url lookups in <2ms with HTTP 302.', metric: '99% Hit Rate', color: '#34D399' },
      { id: 'stream', label: 'Kafka -> ClickHouse Analytics', role: 'Asynchronously batches click events so redirects never wait on DB writes.', metric: 'Async Analytics', color: '#FBBF24' },
    ],
    chaosScenarios: [
      {
        id: 'stampede',
        name: 'Chaos 1: Viral Link Cache Expiry Stampede',
        trigger: 'Hot key TTL expires while 20,000 requests are in flight.',
        brokenWithoutDefense: '20,000 cache misses hit PostgreSQL simultaneously.',
        defenseMechanism: 'Single-Flight request coalescing + logical TTL extension on hot keys.',
      },
    ],
    seniorPitch: {
      hook: 'With a 100:1 read-to-write ratio, we decouple ultra-fast HTTP 302 redirects (via Redis Cache-Aside and Base62 Snowflake IDs) from asynchronous click analytics (via Kafka and ClickHouse).',
      flow: 'On write, a range-allocated counter generates a unique integer encoded in Base62. On read, the gateway looks up the short code in Redis, immediately returns 302 Found, and fires a non-blocking click event to Kafka.',
      tradeoffs: 'We intentionally use HTTP 302 (Temporary) instead of 301 (Permanent) when analytics are enabled so browsers do not bypass our tracking gateway.',
      defense: 'We rejected MD5/SHA truncation because collision-resolution DB retries degrade write latency as the table fills up.',
    },
    references: [
      { title: 'System Design Primer — Designing Pastebin & Bitly', author: 'Donne Martin', url: 'https://github.com/donnemartin/system-design-primer', takeaway: 'Base62 math, Cache-Aside, and 301 vs 302 trade-offs.' },
    ],
    stories: [
      {
        id: 'url-301-blind-bug',
        kind: 'production-bug',
        tag: '2 AM BUG',
        title: 'Returning HTTP 301 Permanently Blinded Campaign Click Analytics',
        context:
          'A marketing team launched a 10M-click product drop using standard `HTTP 301 Moved Permanently` redirects.',
        trap:
          'Browsers and Edge CDNs cached the destination locally after the first hit—meaning millions of repeat clicks bypassed the tracking gateway entirely.',
        resolution:
          'Switching analytics-tracked short links to `HTTP 302 Found` (`Cache-Control: private, no-store`) kept redirects flowing cleanly through Redis counters.',
        takeaway:
          'Use `301` only to offload permanent traffic to CDNs; use `302` whenever per-click telemetry or dynamic routing rules apply.',
      },
      {
        id: 'url-sync-sql-update-wrong',
        kind: 'wrong-pattern',
        tag: 'WRONG PATTERN',
        title: 'Running Synchronous `UPDATE urls SET clicks = clicks + 1` Inside Redirects',
        context:
          'Every click executed a PostgreSQL write lock on the viral link row before sending the redirect header.',
        trap:
          '50,000 clicks/sec serialized onto ONE database row lock, exhausting connection pools across the whole platform.',
        resolution:
          'Returning the cached Redis redirect immediately and emitting non-blocking click telemetry into Kafka -> ClickHouse decoupled reads from analytical writes.',
        takeaway:
          'Never place high-contention `UPDATE count + 1` SQL queries in the synchronous hot path of a 100:1 read endpoint.',
      },
      {
        id: 'url-base62-snowflake-win',
        kind: 'system-map',
        tag: 'PRODUCTION MAP',
        title: 'Why Redis Cache + Kafka -> ClickHouse Beats Putting Clicks in MongoDB/Postgres',
        context:
          'Shorteners juggle `< 10ms` key-value lookups alongside billions of immutable analytical click events.',
        trap:
          'Storing hot redirects strictly in PostgreSQL or writing high-frequency click logs to row-based OLTP tables hits IOPS ceilings quickly.',
        resolution:
          'Serving hot redirects from Redis, storing canonical short-URL ownership in PostgreSQL, and batching analytical logs into columnar ClickHouse assigns each DB what it wins at.',
        takeaway:
          'Match storage to workload: Redis for `< 2ms` key lookup, Postgres for relational metadata, columnar stores (ClickHouse) for billion-row click scans.',
      },
    ],
  },
  {
    id: 'sys-04-collab-doc',
    tier: 2,
    title: '4. Real-Time Collaborative Document / Whiteboard (Google Docs / Excalidraw)',
    difficulty: 'Hard',
    companies: ['Google', 'Figma', 'Notion', 'Atlassian'],
    scale: { dau: '20,000,000', peakRps: '500,000 WebSocket ops/sec', latency: '< 50ms keystroke sync', ratio: '1:1 Bidirectional Stream' },
    naiveFailure: {
      setup: 'Clients POST the entire document JSON every 2 seconds (`Last-Write-Wins`).',
      breakingPoint: 'Two users type on the same paragraph simultaneously.',
      crashes: ['Lost Updates: User B overwrites User A paragraph.', 'Bandwidth Explosion: Sending 2MB JSON on every keystroke.'],
    },
    architectureNodes: [
      { id: 'ws', label: 'Stateful WebSocket Gateway', role: 'Maintains persistent TCP connections grouped by document_id.', metric: '< 30ms Hop', color: '#38BDF8' },
      { id: 'crdt', label: 'OT / CRDT Engine', role: 'Merges character-level delta operations commutatively without locks.', metric: 'Conflict-Free', color: '#34D399' },
      { id: 'snap', label: 'Operation Log + S3 Snapshots', role: 'Appends deltas to WAL and compacts full snapshots every 100 ops.', metric: 'Fast Replay', color: '#818CF8' },
    ],
    chaosScenarios: [
      {
        id: 'concurrent',
        name: 'Chaos 1: Simultaneous Insert at Index 10',
        trigger: 'User A inserts "X" at index 10 while User B deletes index 8.',
        brokenWithoutDefense: 'User A character lands at wrong offset, corrupting document text.',
        defenseMechanism: 'Operational Transformation (OT) shifts index 10 -> 9, or CRDT assigns immutable fractional Lamport IDs.',
      },
    ],
    seniorPitch: {
      hook: 'We replace full-document overwrites with a WebSocket delta-streaming architecture powered by CRDTs (Conflict-Free Replicated Data Types) and periodic snapshot compaction.',
      flow: 'Keystrokes emit tiny character operations over WebSockets to a room gateway, which broadcasts via Redis Pub/Sub and appends to an append-only op-log compacted into S3 snapshots.',
      tradeoffs: 'CRDTs add per-character metadata memory overhead in exchange for peer-to-peer offline resilience and lock-free eventual consistency.',
      defense: 'Pessimistic section locking ruins real-time UX, and Last-Write-Wins silently drops concurrent edits.',
    },
    references: [
      { title: 'Figma Engineering — How Figma Multiplayer Technology Works', author: 'Evan Wallace', url: 'https://www.figma.com/blog/how-figmas-multiplayer-technology-works/', takeaway: 'Pragmatic CRDTs and WebSocket room architecture.' },
    ],
    stories: [
      {
        id: 'collab-lww-wipe-bug',
        kind: 'production-bug',
        tag: '2 AM BUG',
        title: 'Naive `Last-Write-Wins` Document Saves Silently Deleted Co-Worker Paragraphs',
        context:
          'A team notes app autosaved the entire JSON document payload via HTTP `PUT` every 2 seconds.',
        trap:
          'When Priya edited Paragraph 1 while Rohan fixed a typo in Paragraph 4, Priya’s save two milliseconds later silently overwrote Rohan’s entire document.',
        resolution:
          'Streaming granular character/node CRDT operations over WebSockets preserved concurrent edits across separate paragraphs without overwrites.',
        takeaway:
          'Whole-document `Last-Write-Wins` breaks multiplayer editing—you need operation deltas (`OT` or `CRDT`) at element granularity.',
      },
      {
        id: 'collab-pessimistic-lock-wrong',
        kind: 'wrong-pattern',
        tag: 'WRONG PATTERN',
        title: 'Locking Paragraphs Across the Network Killed Typing Fluidity',
        context:
          'An editor tried acquiring distributed Redis section locks whenever a cursor entered a paragraph.',
        trap:
          'A user on subway Wi-Fi who disconnected locked that paragraph for collaborators until lease expiry, freezing team standups.',
        resolution:
          'Adopting lock-free CRDT fractional positioning lets every offline or online client type at 0ms local latency and merge cleanly on reconnect.',
        takeaway:
          'Collaborative editors prioritize local 0ms typing + deterministic conflict convergence (CRDT) over distributed pessimistic locks.',
      },
      {
        id: 'collab-snapshot-compact-win',
        kind: 'architecture-win',
        tag: 'CLEAN WIN',
        title: 'WAL Op-Log + Periodic S3 Snapshots Cut Room Load Times 15x',
        context:
          'Long-lived design boards accumulated over 200,000 tiny movement and keystroke deltas in the database.',
        trap:
          'Replaying 200,000 raw ops from scratch stalled cold document opening to 8+ seconds.',
        resolution:
          'Checkpointing compacted JSON snapshots to S3 every 100 deltas kept document load times under 180ms (`1 snapshot + tiny WAL tail`).',
        takeaway:
          'Always pair append-only delta logs with background snapshot compaction so document reload latency stays bounded.',
      },
    ],
  },
  {
    id: 'sys-05-notification-engine',
    tier: 2,
    title: '5. High-Throughput Multi-Channel Notification Service (OTP / Push / Email)',
    difficulty: 'Medium',
    companies: ['Uber', 'Razorpay', 'Swiggy', 'Amazon'],
    scale: { dau: '100,000,000', peakRps: '200,000 notifications/sec', latency: 'P0 OTP < 1s · P2 Promo < 5m', ratio: '1:50 Fan-Out' },
    naiveFailure: {
      setup: 'Single FIFO queue shared by Marketing blasts and 2FA Login OTPs.',
      breakingPoint: 'Marketing enqueues 10 million festival push notifications at 6:00 PM.',
      crashes: ['Head-of-Line Blocking: Login OTP SMS sits behind 10M promo messages for 45 minutes.', 'Duplicate Retries: Timeout retry sends 3 duplicate SMS charges.'],
    },
    architectureNodes: [
      { id: 'idem', label: 'Idempotency & Preference Gate', role: 'Deduplicates notification_id in Redis and checks user opt-out settings.', metric: 'Zero Duplicates', color: '#34D399' },
      { id: 'queues', label: 'Isolated Priority Queues (P0/P1/P2)', role: 'Physically separates P0_OTP, P1_ORDER, and P2_MARKETING Kafka topics.', metric: 'OTP < 800ms', color: '#38BDF8' },
      { id: 'workers', label: 'Channel Workers + DLQ', role: 'Dispatches to Twilio/FCM/SES with exponential backoff + jitter.', metric: '99.99% Delivery', color: '#FBBF24' },
    ],
    chaosScenarios: [
      {
        id: 'promo',
        name: 'Chaos 1: 10M Marketing Blast During Peak Checkout',
        trigger: 'Bulk campaign floods ingestion API.',
        brokenWithoutDefense: 'OTP login codes time out, locking users out of the app.',
        defenseMechanism: 'Strict physical queue isolation: P0_OTP has dedicated worker pods that never read from P2_MARKETING.',
      },
    ],
    seniorPitch: {
      hook: 'We guarantee sub-second delivery for critical 2FA OTPs even during 10-million-user marketing blasts by physically isolating priority queues (P0/P1/P2) behind an idempotent ingestion gateway.',
      flow: 'Requests pass through a Redis idempotency check and user-preference cache, route to priority-specific Kafka topics, and are consumed by channel-specific workers with exponential backoff and Dead-Letter Queues.',
      tradeoffs: 'At-least-once queue delivery requires strict idempotency keys at the worker boundary to prevent duplicate SMS billing.',
      defense: 'Synchronous 3rd-party Twilio/SendGrid calls inside checkout APIs cause cascading latency spikes whenever an external vendor degrades.',
    },
    references: [
      { title: 'ByteByteGo — Notification System Design', author: 'Alex Xu', url: 'https://blog.bytebytego.com/', takeaway: 'Priority queue isolation, deduplication, and retry pipelines.' },
    ],
    stories: [
      {
        id: 'ntfy-shared-fifo-bug',
        kind: 'production-bug',
        tag: '2 AM BUG',
        title: '10M Marketing Blast Trapped 2FA Login OTPs Behind a Shared Queue for 45 Min',
        context:
          'A single Kafka topic fed SMS workers for both festive discount promos and login 2FA OTP verification.',
        trap:
          'At 6:00 PM campaign launch, 10 million promotional messages sat ahead of login OTPs—locking customers completely out of checkout.',
        resolution:
          'Isolating physical Kafka topics (`P0_OTP` vs `P1_TXN` vs `P2_PROMO`) with dedicated `P0` worker pools kept OTPs under 800ms regardless of promo floods.',
        takeaway:
          'Never mix latency-critical `P0` transactional OTPs with high-volume `P2` marketing blasts on one shared FIFO queue.',
      },
      {
        id: 'ntfy-otp-sql-wrong',
        kind: 'wrong-pattern',
        tag: 'WRONG PATTERN',
        title: 'Storing Ephemeral 5-Minute OTPs in Disk PostgreSQL Instead of Redis TTL',
        context:
          'A startup saved every short-lived OTP in a PostgreSQL `otp_codes` table and ran `DELETE FROM otp_codes WHERE expires_at < NOW()` every minute.',
        trap:
          'Constant write-plus-delete churn bloated PostgreSQL dead tuples (`VACUUM` lag) and failed sub-second resend rate limiting.',
        resolution:
          'Storing OTPs in Redis (`SET otp:+91... 849201 EX 300`) with an atomic rate-limit counter delivered O(1) memory-speed reads and automatic TTL expiry.',
        takeaway:
          'Ephemeral expiring state (OTPs, short-lived checkout holds, rate-limit tokens) belongs in Redis with native `EX` TTL—not relational disk tables.',
      },
      {
        id: 'ntfy-idempotent-sms-win',
        kind: 'architecture-win',
        tag: 'CLEAN WIN',
        title: 'Idempotency Keys + Kafka Lag Autoscaling Stopped Duplicate SMS Charges',
        context:
          'Mobile carrier HTTP timeouts previously triggered worker retries under Kafka at-least-once delivery guarantees.',
        trap:
          'Retrying transient 502s delivered three identical bank SMS charges per transaction.',
        resolution:
          'Checking a Redis `notification_id` dedup key + scaling K8s workers via Kafka consumer-group lag prevented double sends while absorbing traffic spikes.',
        takeaway:
          'Pair at-least-once queues with idempotency keys and Dead-Letter Queues (`DLQ`) before billing external SMS/email providers.',
      },
    ],
  },
  {
    id: 'sys-06-distributed-cache',
    tier: 2,
    title: '6. Distributed In-Memory Cache Cluster (Consistent Hashing / Single-Flight)',
    difficulty: 'Hard',
    companies: ['Amazon', 'Netflix', 'Meta', 'Uber'],
    scale: { dau: '80,000,000', peakRps: '500,000 ops/sec', latency: '< 1ms P99', ratio: '95:5 Read-Heavy' },
    naiveFailure: {
      setup: 'Modulo sharding `node = hash(key) % N` across 10 cache servers.',
      breakingPoint: '1 of the 10 cache nodes crashes during peak traffic.',
      crashes: ['90% Key Remap Stampede: `hash(key) % 9` invalidates 90% of all keys simultaneously, crushing PostgreSQL.'],
    },
    architectureNodes: [
      { id: 'ring', label: 'Consistent Hashing Ring (vnodes)', role: 'Maps each physical server to 150 virtual nodes on a 0..2^32 ring; node failure remaps only 1/N keys.', metric: 'Only 10% Remap', color: '#38BDF8' },
      { id: 'lru', label: 'Doubly-Linked List + HashMap Shard', role: 'Maintains O(1) get/put with LRU eviction and randomized TTL jitter.', metric: 'O(1) Eviction', color: '#34D399' },
      { id: 'sf', label: 'Single-Flight Coalescer', role: 'Coalesces 1,000 concurrent misses on a hot key into a single DB query.', metric: 'Zero DB Stampede', color: '#FBBF24' },
    ],
    chaosScenarios: [
      {
        id: 'node_down',
        name: 'Chaos 1: Cache Node #4 Crashes',
        trigger: 'Hardware failure removes 1 of 10 nodes.',
        brokenWithoutDefense: 'Modulo hashing remaps 90% of keys, causing a Thundering Herd DB outage.',
        defenseMechanism: 'Consistent Hashing Ring shifts only the keys on Node #4 arcs (~10%) to clockwise neighbors.',
      },
    ],
    seniorPitch: {
      hook: 'We partition our in-memory cache using a Consistent Hashing Ring with 150 virtual nodes per physical host, paired with Single-Flight request coalescing to prevent Thundering Herd database outages.',
      flow: 'Clients route keys clockwise on a 32-bit MurmurHash ring; each shard stores entries in an O(1) HashMap + Doubly-Linked List for LRU eviction with +/-10% TTL jitter.',
      tradeoffs: 'Virtual nodes balance key skew across heterogeneous hardware while bounding node-failure key migration to exactly 1/N.',
      defense: 'Modulo `hash(k) % N` sharding is fatal in production because any autoscaling or node crash invalidates almost the entire keyspace.',
    },
    references: [
      { title: 'Arpit Bhayani — Consistent Hashing & Virtual Nodes', author: 'Arpit Bhayani', url: 'https://www.youtube.com/@AsliEngineering', takeaway: 'Mathematical proof of 1/N key movement and virtual node distribution.' },
    ],
    stories: [
      {
        id: 'dcache-modulo-stampede-bug',
        kind: 'production-bug',
        tag: '2 AM BUG',
        title: '`hash(key) % N` Reboot Remapped 90% of Keys and Crushed PostgreSQL',
        context:
          'A 10-node cache fleet routed keys via `hash(key) % len(servers)` during normal traffic.',
        trap:
          'When Node #4 rebooted (`N: 10 -> 9`), `hash(k) % 9` invalidated 90% of cache keys simultaneously—sending a tsunami of DB queries.',
        resolution:
          'Migrating to a Consistent Hashing Ring with 150 virtual nodes (`vnodes`) bounded key movement on node failure cleanly to `1/N` (~10%).',
        takeaway:
          'Never shard distributed caches with naive `% N`; use Consistent Hashing with virtual nodes so scaling remaps only `1/N` keys.',
      },
      {
        id: 'dcache-keys-freeze-wrong',
        kind: 'wrong-pattern',
        tag: 'WRONG PATTERN',
        title: 'Running `KEYS *` on Production Redis Froze Single-Threaded Event Loops',
        context:
          'A debugging script ran `redis.keys("session:*")` on a primary cache cluster holding 12 million keys.',
        trap:
          'Because Redis executes commands single-threadedly, the `O(N)` `KEYS` scan blocked every `GET`/`SET` for 6 seconds, tripping upstream API circuit breakers.',
        resolution:
          'Disabling `KEYS` in `redis.conf` and mandating non-blocking cursor iteration (`SCAN count=100`) prevented accidental event-loop freezes.',
        takeaway:
          'Remember Redis single-threaded command execution: ban `O(N)` `KEYS *` / giant `HGETALL` calls in prod and use bounded `SCAN`.',
      },
      {
        id: 'dcache-singleflight-win',
        kind: 'architecture-win',
        tag: 'CLEAN WIN',
        title: 'Single-Flight Coalescing + +/-10% TTL Jitter Eliminated Thundering Herds',
        context:
          'Homepage feature-config keys previously all expired cleanly at 60.0s intervals under 15,000 RPS load.',
        trap:
          'Synchronized expiration let thousands of misses punch through to Postgres simultaneously.',
        resolution:
          'Coalescing in-flight misses per key (`single-flight`) so only 1 caller queries Postgres + adding random `+/-10%` TTL jitter flattened DB CPU spikes completely.',
        takeaway:
          'Combine Single-Flight request coalescing and randomized TTL jitter to defend hot keys from coordinated stampedes.',
      },
    ],
  },
  {
    id: 'sys-07-realtime-chat',
    tier: 2,
    title: '7. Global Real-Time Chat & Presence Engine (WhatsApp / Slack)',
    difficulty: 'Hard',
    companies: ['Meta', 'Slack', 'Discord', 'Microsoft'],
    scale: { dau: '150,000,000', peakRps: '1,000,000 msgs/sec', latency: '< 80ms delivery', ratio: '1:3 Group Fan-Out' },
    naiveFailure: {
      setup: 'Clients poll SQL every 3 seconds for new messages and "Online" status.',
      breakingPoint: '10M online users generate 3.3M SQL queries/sec even when nobody is typing.',
      crashes: ['Presence Polling Storm: Heartbeat UPDATEs lock the users table.', 'Unordered Delivery: Messages arrive out of sequence across devices.'],
    },
    architectureNodes: [
      { id: 'ws', label: 'WebSocket Connection Mesh', role: 'Holds stateful user sockets and maps user_id -> gateway_pod in Redis.', metric: '1M Persistent Conns', color: '#38BDF8' },
      { id: 'router', label: 'Chat Router & Snowflake Sequencer', role: 'Assigns monotonic per-channel message_id and routes to recipient gateway.', metric: 'Strict Ordering', color: '#34D399' },
      { id: 'store', label: 'Wide-Column Store (Cassandra/Scylla)', role: 'Partition key `(channel_id, bucket)` + clustering key `message_id` for fast history.', metric: 'High Write Throughput', color: '#818CF8' },
    ],
    chaosScenarios: [
      {
        id: 'presence',
        name: 'Chaos 1: 100k Users Close App Simultaneously',
        trigger: 'Mass disconnect after live event.',
        brokenWithoutDefense: 'Broadcasting "Offline" to 500 friends × 100k users = 50M fan-out storm.',
        defenseMechanism: 'Lazy Presence Subscription + 30s Redis TTL heartbeat keys (only push status to active open chat windows).',
      },
    ],
    seniorPitch: {
      hook: 'We separate stateful WebSocket connection termination from stateless message routing, persisting chat history in wide-column time-bucketed partitions (Cassandra/ScyllaDB).',
      flow: 'When User A sends a message, their WebSocket gateway assigns a monotonic Snowflake ID, writes to ScyllaDB, looks up User B gateway pod in Redis, and pushes the frame in <50ms (or falls back to APNs/FCM push if offline).',
      tradeoffs: 'Wide-column partitioning by `(channel_id, time_bucket)` prevents unbounded partition growth in active Slack channels while keeping recent message pagination single-seek.',
      defense: 'Relational B-Tree indexes degrade under 1M random message inserts/sec, and eager presence fan-out collapses on large groups.',
    },
    references: [
      { title: 'Discord Engineering — How Discord Stores Trillions of Messages', author: 'Discord Eng', url: 'https://discord.com/blog/how-discord-stores-trillions-of-messages', takeaway: 'Migrating from Cassandra to ScyllaDB with request coalescing.' },
    ],
    stories: [
      {
        id: 'chat-presence-storm-bug',
        kind: 'production-bug',
        tag: '2 AM BUG',
        title: '3-Second Presence Heartbeats & Eager Offline Fan-Out Triggered 50M Message Storm',
        context:
          'Chat clients polled SQL every 3s for friend statuses and broadcast `Offline` events eagerly to every contact.',
        trap:
          'When 100k users locked their phones after a live event, eager fan-out queued 50 million presence updates while SQL updates locked the `users` table.',
        resolution:
          'Switching to lazy presence subscription (query only active visible contacts) with 30s Redis heartbeat TTLs cut DB write load by 98%.',
        takeaway:
          'Never push global online/offline transitions eagerly—pair ephemeral Redis heartbeat TTLs with lazy viewport queries.',
      },
      {
        id: 'chat-unbounded-part-wrong',
        kind: 'wrong-pattern',
        tag: 'WRONG PATTERN',
        title: 'Partitioning Wide-Column History Solely by `channel_id` Created Hot Partitions',
        context:
          'Messages were stored in Cassandra/ScyllaDB using only `channel_id` as the partition key.',
        trap:
          'Active 100k-member announcements channels grew single partitions past multiple gigabytes, starving node compaction and P99 read latency.',
        resolution:
          'Bucketing partition keys cleanly by time (`(channel_id, time_bucket)`) with descending clustering key `message_id` capped partition sizes safely.',
        takeaway:
          'Always compound high-volume chat partition keys with time buckets (`channel_id, week`) to avoid multi-GB hot partitions.',
      },
      {
        id: 'chat-snowflake-ws-win',
        kind: 'architecture-win',
        tag: 'CLEAN WIN',
        title: 'Gateway Registry in Redis + Snowflake IDs Kept Delivery Under 50ms',
        context:
          'Multi-device users routed messages across stateful WebSocket pods behind regional load balancers.',
        trap:
          'Client wall-clock timestamps drifted across phones, scrambling conversation order during fast replies.',
        resolution:
          'Assigning monotonic server-side Snowflake IDs per channel and mapping `user_id -> gateway_pod` in Redis preserved strict chronological order.',
        takeaway:
          'Separate stateful WebSocket termination from stateless message routers backed by time-sortable Snowflake IDs.',
      },
    ],
  },
  {
    id: 'sys-08-video-streaming',
    tier: 3,
    title: '8. Video Ingestion & Adaptive Bitrate Streaming (YouTube / Netflix)',
    difficulty: 'Hard',
    companies: ['Netflix', 'Google', 'Hotstar', 'Amazon'],
    scale: { dau: '200,000,000', peakRps: '50 Tbps Edge Egress', latency: '< 400ms startup', ratio: '1000:1 Read/Stream' },
    naiveFailure: {
      setup: 'Upload raw 4GB MP4 to web server and stream the same file to all devices.',
      breakingPoint: 'Mobile users on 3G buffer endlessly while 4GB uploads crash web server memory.',
      crashes: ['Upload OOM: Buffering multi-GB video in web RAM.', 'Zero Adaptive Bitrate: No 360p/720p/1080p segment switching.'],
    },
    architectureNodes: [
      { id: 's3', label: 'Pre-Signed Multipart S3 Upload', role: 'Client uploads 5MB chunks directly to Object Storage with resumable ETags.', metric: 'Zero Web RAM Used', color: '#38BDF8' },
      { id: 'dag', label: 'DAG Chunking & FFmpeg Workers', role: 'Splits video into GOPs, transcodes 360p..4K in parallel, generates HLS .m3u8 manifest.', metric: 'Parallel Transcode', color: '#FBBF24' },
      { id: 'cdn', label: 'Global Edge CDN (OpenConnect)', role: 'Caches 4-second .ts/.m4s video segments at ISP edge POPs.', metric: '98% Edge Offload', color: '#34D399' },
    ],
    chaosScenarios: [
      {
        id: 'network_drop',
        name: 'Chaos 1: User Enters Elevator (Bandwidth Drops 50Mbps -> 1Mbps)',
        trigger: 'Sudden mobile network degradation mid-playback.',
        brokenWithoutDefense: 'Video freezes with a spinning loader.',
        defenseMechanism: 'HLS/DASH client player reads `.m3u8` master manifest and seamlessly requests the next 4-second chunk at 360p instead of 4K.',
      },
    ],
    seniorPitch: {
      hook: 'We offload raw video ingestion via resumable S3 pre-signed multipart uploads, process videos through a parallel DAG transcoding pipeline, and serve 4-second Adaptive Bitrate (HLS/DASH) segments from Edge CDNs.',
      flow: 'Uploaded video is split at keyframe boundaries into independent chunks, transcoded concurrently across worker pools into multiple resolutions/codecs, and packaged with an .m3u8 manifest so client players dynamically adapt quality to network bandwidth.',
      tradeoffs: 'Pre-transcoding into 6 resolution tiers increases storage cost by ~3x but guarantees stall-free playback and 98% CDN cache hit rates.',
      defense: 'Streaming monolithic MP4 files from origin servers saturates datacenter egress and cannot adapt to fluctuating mobile bandwidth.',
    },
    references: [
      { title: 'Netflix TechBlog — Open Connect & Adaptive Streaming', author: 'Netflix Eng', url: 'https://netflixtechblog.com/', takeaway: 'DAG video encoding and ISP edge caching.' },
    ],
    stories: [
      {
        id: 'vid-upload-oom-bug',
        kind: 'production-bug',
        tag: '2 AM BUG',
        title: 'Proxying 4 GB Video Uploads Through Web API Pods Triggered Cascading OOMKills',
        context:
          'Creators uploaded multi-gigabyte raw MP4 lectures via standard FastAPI multipart form handlers before writing to object storage.',
        trap:
          'Ten concurrent 4 GB uploads exhausted pod memory limits simultaneously, triggering Kubernetes `OOMKilled` restarts across web tiers.',
        resolution:
          'Issuing time-limited S3 pre-signed multipart upload URLs let clients stream 5 MB resumable chunks directly to Object Storage with zero web RAM.',
        takeaway:
          'Never proxy large binary uploads/downloads through app servers—use direct S3 pre-signed URLs + multipart resumable chunks.',
      },
      {
        id: 'vid-monolith-mp4-wrong',
        kind: 'wrong-pattern',
        tag: 'WRONG PATTERN',
        title: 'Serving Single Monolithic MP4 Files Froze Commuters on Variable Mobile Networks',
        context:
          'A learning portal streamed static 1080p `.mp4` blobs via HTTP range requests without multi-bitrate transcoding.',
        trap:
          'Users dropping from 5G to 3G mid-commute hit endless buffering loaders instead of smoothly stepping down quality.',
        resolution:
          'Chunking videos into 4-second HLS/DASH segments (`360p/720p/1080p`) lets client players adapt resolution dynamically per segment.',
        takeaway:
          'Always split media into short HLS/DASH GOP chunks with multi-bitrate manifests so playback adapts smoothly to network drops.',
      },
      {
        id: 'vid-dag-cdn-win',
        kind: 'architecture-win',
        tag: 'CLEAN WIN',
        title: 'Parallel Keyframe DAG Encoding + Edge CDN Offloaded 98% of Origin Traffic',
        context:
          'Single-machine sequential FFmpeg transcoding previously took 3 hours to publish a 1-hour 4K course video.',
        trap:
          'Creator publishing queues backed up every evening during course launch windows.',
        resolution:
          'Splitting video cleanly at GOP keyframes across stateless workers + caching 4s segments at ISP Edge CDNs cut publish latency 12x and origin egress 98%.',
        takeaway:
          'Split long videos at keyframe boundaries for parallel DAG transcoding, then serve immutable segments straight from Edge CDNs.',
      },
    ],
  },
  {
    id: 'sys-09-geospatial-matching',
    tier: 3,
    title: '9. Geospatial Driver-Rider Matching Engine (Uber H3 / Quadtrees)',
    difficulty: 'Hard',
    companies: ['Uber', 'Ola', 'Swiggy', 'DoorDash'],
    scale: { dau: '30,000,000', peakRps: '250,000 GPS pings/sec', latency: '< 150ms match', ratio: 'Write-Heavy GPS Stream' },
    naiveFailure: {
      setup: 'SQL `SELECT * FROM drivers WHERE lat BETWEEN ... AND lng BETWEEN ...` on every ride request.',
      breakingPoint: '1,000,000 active drivers emit GPS pings every 4 seconds (250k writes/sec).',
      crashes: ['B-Tree Index Thrashing: Constant lat/lng UPDATEs lock SQL indexes; 2D range scans take 4+ seconds.'],
    },
    architectureNodes: [
      { id: 'loc', label: 'Location Ingestion Gateway', role: 'Receives 250k GPS pings/sec and maps (lat, lng) to Uber H3 Hexagon ID.', metric: 'O(1) Hex Lookup', color: '#38BDF8' },
      { id: 'h3', label: 'In-Memory H3 Spatial Index', role: 'Stores active drivers per H3 cell in Redis; k-ring expansion finds nearest drivers in <5ms.', metric: 'Uniform Ring Search', color: '#34D399' },
      { id: 'match', label: 'Dispatch & Distributed Lock', role: 'Acquires 15s atomic driver lock (`SET NX EX 15`) so 2 riders never get the same cab.', metric: 'Zero Double-Dispatch', color: '#FBBF24' },
    ],
    chaosScenarios: [
      {
        id: 'double',
        name: 'Chaos 1: Two Riders Request Cab at Same Airport Terminal',
        trigger: 'Concurrent match workers pick Driver #882 as closest.',
        brokenWithoutDefense: 'Both riders are assigned Driver #882.',
        defenseMechanism: 'Atomic Redis lock `SET driver_lock:882 rider_id NX EX 15` ensures only one dispatch wins while the other picks the 2nd closest driver.',
      },
    ],
    seniorPitch: {
      hook: 'To handle 250,000 GPS writes/sec and sub-100ms proximity search, we index moving drivers in memory using Uber H3 hexagonal cells paired with atomic distributed dispatch locks.',
      flow: 'Driver pings update their current H3 cell in an in-memory spatial store; when a rider requests a trip, we query the origin H3 cell and expand outward in k-rings, ranking candidates by road ETA and locking the winning driver via Redis SET NX.',
      tradeoffs: 'H3 hexagons have equidistant neighbors (unlike rectangular Geohashes with distortion at cell edges), making radial ring expansion and surge-pricing aggregation uniform.',
      defense: 'Traditional SQL B-Trees cannot sustain 250k spatial coordinate updates/sec without severe index fragmentation and lock contention.',
    },
    references: [
      { title: 'Uber Engineering — H3: Uber Hexagonal Hierarchical Spatial Index', author: 'Uber Eng', url: 'https://www.uber.com/blog/h3/', takeaway: 'Why hexagonal spatial indexing beats rectangular grids and SQL range scans.' },
    ],
    stories: [
      {
        id: 'geo-btree-gin-bloat-bug',
        kind: 'production-bug',
        tag: '2 AM BUG',
        title: 'SQL Bounding-Box & PostgreSQL GIN Churn Collapsed Under 250k GPS Pings/Sec',
        context:
          'A ride app updated driver `lat/lng` and JSON metadata tags (with a PostgreSQL `GIN` index) every 4 seconds in Postgres.',
        trap:
          'High-frequency `JSONB` GIN index updates caused massive write amplification and index bloat while 2D `BETWEEN lat/lng` scans took 4+ seconds.',
        resolution:
          'Moving live ephememal driver coordinates to in-memory Redis bucketed by **Uber H3 hex cells** left Postgres strictly for static city boundaries and trip ledgers.',
        takeaway:
          'Never index 250k/sec mutating GPS coordinates in Postgres B-Tree or GIN indexes—put live locations in memory (Redis + H3) and keep GIN for low-churn JSONB tags.',
      },
      {
        id: 'geo-rect-distortion-wrong',
        kind: 'wrong-pattern',
        tag: 'WRONG PATTERN',
        title: 'Using Square Geohash Grids With Unequal Diagonal Neighbor Distances',
        context:
          'Early spatial buckets divided city maps into rectangular latitude/longitude grids (`Geohash`).',
        trap:
          'Rectangular neighbors sit at unequal distances (edge vs corner diagonals `sqrt(2)` farther) and split airport queues across skewed boundaries.',
        resolution:
          'Adopting Uber H3 hexagonal tiles ensured all 6 adjacent cells share uniform center-to-center distance for clean k-ring expansion and surge pricing.',
        takeaway:
          'Choose **H3 Hexagons** over square grids whenever uniform radial proximity rings (`k-ring`) and balanced regional surge matter.',
      },
      {
        id: 'geo-atomic-driver-lock-win',
        kind: 'system-map',
        tag: 'PRODUCTION MAP',
        title: 'Postgres vs. MongoDB vs. Redis Roles Inside Real-Time Ride Matching',
        context:
          'Dispatch systems combine ACID payment receipts, flexible telemetry payloads, and sub-10ms live cab proximity lookups.',
        trap:
          'Forcing one database to carry financial settlements, unstructured sensor logs, AND ephemeral 4-second GPS writes fails at scale.',
        resolution:
          '**Redis (`H3 + SET NX EX 15`)** wins sub-5ms ephemeral location + exclusive dispatch locking; **Postgres** guarantees relational/billing ACID; **MongoDB/ClickHouse** handles flexible telemetry.',
        takeaway:
          'Defend your DB choice cleanly: **Redis** for sub-ms ephemeral GPS/locks, **PostgreSQL** for relational/financial state, and document/columnar stores for high-volume logs.',
      },
    ],
  },
  {
    id: 'sys-10-payment-ledger',
    tier: 3,
    title: '10. Idempotent Payment Processing & Double-Entry Ledger (Stripe / Razorpay)',
    difficulty: 'Hard',
    companies: ['Stripe', 'Razorpay', 'PhonePe', 'PayPal'],
    scale: { dau: '50,000,000', peakRps: '25,000 txns/sec', latency: '< 300ms commit', ratio: '100% ACID Strict Consistency' },
    naiveFailure: {
      setup: 'API calls bank gateway and then updates SQL balance without idempotency keys or outbox.',
      breakingPoint: 'User taps "Pay ₹5,000" twice on a flaky train network, or pod crashes right after bank charge.',
      crashes: ['Double Charge: Customer billed ₹10,000.', 'Ghost Charge: Bank debited money, but order DB shows UNPAID.'],
    },
    architectureNodes: [
      { id: 'idem', label: 'Idempotency-Key Lock Store', role: 'Atomically records client `Idempotency-Key`; returns cached receipt on network retries.', metric: 'Exactly-Once Semantics', color: '#34D399' },
      { id: 'ledger', label: 'Immutable Double-Entry Ledger', role: 'Append-only debit/credit journal rows where sum(entries) == 0; never uses mutable UPDATE balance.', metric: '100% Auditable', color: '#38BDF8' },
      { id: 'outbox', label: 'Transactional Outbox & Saga', role: 'Commits ledger entry + outbox event in 1 ACID txn; orchestrates compensating refunds on failure.', metric: 'Zero Lost Events', color: '#FBBF24' },
    ],
    chaosScenarios: [
      {
        id: 'retry',
        name: 'Chaos 1: Mobile App Retries POST /pay 3 Times on Timeout',
        trigger: 'Network packet drop on HTTP response.',
        brokenWithoutDefense: 'Customer credit card is charged 3 times.',
        defenseMechanism: 'Client sends `Idempotency-Key: uuid`; server acquires atomic DB/Redis lock on key and replays the original transaction result.',
      },
    ],
    seniorPitch: {
      hook: 'Financial systems prioritize strict consistency and zero double-charges using client-generated Idempotency Keys, an immutable append-only Double-Entry Ledger, and the Transactional Outbox pattern.',
      flow: 'Every payment request locks on its Idempotency-Key, executes PSP authorization, and writes balanced debit/credit rows plus an Outbox event in a single ACID transaction, with a nightly reconciliation pipeline verifying bank settlement files.',
      tradeoffs: 'We trade raw write throughput for serializable ACID guarantees on ledger rows and use Saga compensating transactions (automated refunds) when downstream fulfillment fails.',
      defense: 'Mutable `UPDATE accounts SET balance = balance - 100` destroys audit trails and cannot be reconciled when partial failures occur.',
    },
    references: [
      { title: 'Stripe Blog — Designing Robust and Predictable APIs with Idempotency', author: 'Brandur Leach (Stripe)', url: 'https://stripe.com/blog/idempotency', takeaway: 'Atomic idempotency keys, recovery points, and double-entry ledgers.' },
      { title: 'Martin Kleppmann — Designing Data-Intensive Applications (DDIA)', author: 'Martin Kleppmann', url: 'https://dataintensive.net/', takeaway: 'Transactions, serializability, and exactly-once semantics.' },
    ],
    stories: [
      {
        id: 'pay-retry-double-charge-bug',
        kind: 'production-bug',
        tag: '2 AM BUG',
        title: 'Flaky Mobile Retry Billed Customers Twice Without `Idempotency-Key` Locking',
        context:
          'A checkout gateway processed `POST /pay` immediately against Stripe/Razorpay before returning HTTP 200 over unstable mobile 4G.',
        trap:
          'When response packets dropped on a subway tunnel, the mobile SDK automatically retried `POST /pay` twice—charging the card ₹10,000 instead of ₹5,000.',
        resolution:
          'Requiring a client-generated UUID `Idempotency-Key` locked atomically on the server guaranteed retries safely replayed the original stored receipt.',
        takeaway:
          'Every payment mutation endpoint MUST require an atomic `Idempotency-Key` before contacting upstream PSPs.',
      },
      {
        id: 'pay-split-brain-kafka-wrong',
        kind: 'wrong-pattern',
        tag: 'WRONG PATTERN',
        title: 'Publishing Kafka Events Outside the PostgreSQL Commit Caused Ghost Orders',
        context:
          'A service committed the payment row to PostgreSQL and then called `kafka.produce("payment.succeeded")` on the next line.',
        trap:
          'Whenever the pod crashed or Kafka blipped right between `COMMIT` and `produce()`, downstream fulfillment never shipped paid orders (`split-brain`).',
        resolution:
          'Writing both balanced ledger entries and an `outbox` event inside **one single ACID PostgreSQL transaction**—streamed to Kafka via Debezium CDC—eliminated lost events completely.',
        takeaway:
          'Never execute dual writes (`DB COMMIT` + `Kafka publish`) without the **Transactional Outbox** pattern.',
      },
      {
        id: 'pay-double-entry-win',
        kind: 'architecture-win',
        tag: 'CLEAN WIN',
        title: 'Immutable Double-Entry Ledger Eliminated Reconciliation Drift',
        context:
          'Early finance tables ran mutable `UPDATE wallets SET balance = balance - amt`, erasing step-by-step history.',
        trap:
          'Auditors could not trace which fee, refund, or FX adjustment caused a 12-paisa mismatch on settlement files.',
        resolution:
          'Persisting append-only balanced `(debit, credit)` journal entries where `sum == 0` guaranteed 100% deterministic auditability and nightly bank reconciliation.',
        takeaway:
          'Never mutate money balances in place (`UPDATE balance = ...`); persist immutable double-entry ledger journals (`sum(debits + credits) == 0`).',
      },
    ],
  },
  {
    id: 'sys-11-news-feed',
    tier: 2,
    title: '11. News Feed / Home Timeline (Twitter / Instagram: Fan-Out and the Celebrity Problem)',
    difficulty: 'Hard',
    companies: ['X (Twitter)', 'Instagram', 'LinkedIn', 'Meta'],
    scale: { dau: '100,000,000', peakRps: '300,000 timeline reads/sec · 5,000 posts/sec', latency: '< 200ms to open the feed', ratio: '60:1 Read-Heavy' },
    naiveFailure: {
      setup: 'Every feed open runs `SELECT posts WHERE author_id IN (my 500 follows) ORDER BY created_at DESC LIMIT 50` on the main database.',
      breakingPoint: 'Morning peak: 300,000 people open the app each second, and each query touches hundreds of authors.',
      crashes: [
        'Read storm: each feed open becomes a 500-way index scan plus a sort; database CPU hits 100% and p99 latency goes to seconds.',
        'Hot rows: a celebrity with 50 million followers is read by every one of their followers on every refresh.',
        'Scaling reads with replicas only moves the problem: every replica still does the same heavy merge.',
      ],
    },
    architectureNodes: [
      { id: 'post', label: 'Post Service + Posts DB', role: 'Stores each post once (author, text, media links). The source of truth.', metric: '5,000 writes/sec', color: '#38BDF8' },
      { id: 'fanout', label: 'Fan-Out Workers (queue)', role: 'On a new post, push its id into the cached timeline of every follower. Skipped for accounts above the follower threshold.', metric: 'Async, seconds', color: '#818CF8' },
      { id: 'timeline', label: 'Timeline Cache (Redis lists)', role: 'One list of recent post ids per active user, trimmed to about 800 entries. Opening the feed is one list read.', metric: '< 10ms read', color: '#FBBF24' },
      { id: 'celeb', label: 'Celebrity Posts Index', role: 'Recent posts of high-follower accounts, read at request time and merged into the cached list.', metric: 'Merge at read', color: '#FB7185' },
      { id: 'hydrate', label: 'Feed API + Hydration', role: 'Merges cached ids with celebrity posts, sorts by time, then fetches post bodies and counts from caches.', metric: '< 200ms p99', color: '#34D399' },
    ],
    chaosScenarios: [
      {
        id: 'celebrity',
        name: 'Chaos 1: A Celebrity With 50 Million Followers Posts',
        trigger: 'Pure fan-out on write must make 50 million timeline inserts for one post.',
        brokenWithoutDefense: 'The fan-out queue backs up for minutes. Normal users\' posts wait behind it, and the celebrity post reaches some followers very late.',
        defenseMechanism: 'Hybrid: accounts above a follower threshold are not fanned out. Their recent posts are fetched at read time and merged into each follower\'s cached timeline.',
      },
      {
        id: 'cold',
        name: 'Chaos 2: A User Returns After Six Months',
        trigger: 'Their timeline was never built, or it was evicted to save memory.',
        brokenWithoutDefense: 'Fanning out to every inactive account wastes memory on timelines nobody reads.',
        defenseMechanism: 'Fan out only to recently active users. For a returning user, build the timeline once on first open by pulling from the people they follow, then keep it warm.',
      },
      {
        id: 'delete',
        name: 'Chaos 3: An Author Deletes a Post After Fan-Out',
        trigger: 'The post id already sits in millions of cached timelines.',
        brokenWithoutDefense: 'Followers still see a deleted post, which is a privacy and trust problem.',
        defenseMechanism: 'Timelines store only ids. Hydration checks the Posts DB (via cache) and drops deleted or hidden posts, so one delete hides it everywhere at once.',
      },
    ],
    seniorPitch: {
      hook: 'A feed is read about 60 times for every post written, so we do the work at write time: fan out each post into followers\' cached timelines, and opening the feed becomes one cache read.',
      flow: 'A post is stored once. A queue worker pushes its id into the Redis timeline list of each active follower. On feed open, the API reads that list, merges in recent posts from the few celebrity accounts the user follows, sorts by time, and hydrates the top 50 from caches.',
      tradeoffs: 'Fan-out on write makes reads cheap but writes expensive, and a celebrity post would mean millions of writes. Fan-out on read is the opposite. The hybrid uses push for normal accounts and pull for accounts above a follower threshold.',
      defense: 'We rejected building every feed with a big query at read time, because 300,000 feed opens a second each touching hundreds of authors would melt the database. We rejected pure push because of the celebrity case.',
    },
    references: [
      { title: 'Designing Data-Intensive Applications, 2nd edition, chapter 2 (home timelines)', author: 'Martin Kleppmann and Chris Riccomini', url: 'https://www.oreilly.com/library/view/designing-data-intensive-applications/9781098119058/', takeaway: 'Materialised home timelines: fan-out on write vs on read, and why celebrities need special handling.' },
      { title: 'The Architecture Twitter Uses to Deal with 150M Active Users (2013)', author: 'High Scalability, summarising Raffi Krikorian', url: 'https://highscalability.com/the-architecture-twitter-uses-to-deal-with-150m-active-users/', takeaway: 'Home timelines kept in a Redis cluster; fan-out is slow for huge follower lists, so merge those at read time.' },
      { title: 'Timelines at Scale (QCon San Francisco 2012)', author: 'Raffi Krikorian', url: 'https://www.infoq.com/presentations/Twitter-Timeline-Scalability/', takeaway: 'The original talk on Twitter\'s timeline architecture.' },
    ],
    stories: [
      {
        id: 'feed-pull-query-bug',
        kind: 'production-bug',
        tag: '2 AM BUG',
        title: 'Building Every Feed With One Big Query Melted the Database at Morning Peak',
        context:
          'An early social app built each feed with `WHERE author_id IN (...follows) ORDER BY created_at DESC LIMIT 50` on the primary database.',
        trap:
          'It worked at 10,000 users. At morning peak each feed open scanned hundreds of authors, CPU hit 100%, and feeds took seconds to load.',
        resolution:
          'Precomputing each active user\'s timeline as a Redis list at write time turned a feed open into one list read plus hydration from cache.',
        takeaway:
          'When reads outnumber writes many times over, move the work to write time.',
      },
      {
        id: 'feed-pure-push-wrong',
        kind: 'wrong-pattern',
        tag: 'WRONG PATTERN',
        title: 'Pure Fan-Out on Write Stalled the Queue for Every User When One Star Posted',
        context:
          'A team fanned out every post to every follower, with no exceptions.',
        trap:
          'One account with millions of followers produced millions of timeline inserts per post. Normal users\' posts queued behind them and showed up minutes late.',
        resolution:
          'Accounts above a follower threshold were taken out of fan-out. Their posts are pulled and merged at read time.',
        takeaway:
          'Push for the many, pull for the few with huge audiences.',
      },
      {
        id: 'feed-ids-only-win',
        kind: 'architecture-win',
        tag: 'CLEAN WIN',
        title: 'Storing Only Post IDs in Timelines Made Deletes and Edits Instant Everywhere',
        context:
          'Timelines first stored full post bodies, copied into millions of lists.',
        trap:
          'An edit or delete had to touch every copy, and some copies were missed, so deleted posts lingered.',
        resolution:
          'Timelines were changed to hold only ids. Hydration reads the current post from the posts cache, so one change shows everywhere.',
        takeaway:
          'Denormalise the ordering (ids), not the content.',
      },
    ],
  },
  {
    id: 'sys-12-unique-id-generator',
    tier: 1,
    title: '12. Distributed Unique ID Generator (Snowflake / UUIDv7)',
    difficulty: 'Medium',
    companies: ['X (Twitter)', 'Instagram', 'Discord', 'Amazon'],
    scale: { dau: 'Internal service', peakRps: '100,000 ids/sec across 50 servers', latency: '< 1ms per id, no network call', ratio: 'Write path only' },
    naiveFailure: {
      setup: 'Every service asks one central database for `nextval(order_seq)` before it can save a row.',
      breakingPoint: 'A sale doubles traffic, and every write in every service waits on that one sequence.',
      crashes: [
        'Single point of failure: when the id database restarts, no service can create anything.',
        'Latency: each id costs a network round trip before the real write even starts.',
        'Switching to random UUIDv4 fixes coordination but scatters inserts across every B-tree page, so writes slow down as tables grow.',
      ],
    },
    architectureNodes: [
      { id: 'app', label: 'App Servers (id library inside)', role: 'Each process makes its own ids in memory: time, machine number, counter. No network call.', metric: '< 1ms', color: '#38BDF8' },
      { id: 'claim', label: 'Machine Number Registry (etcd / ZooKeeper)', role: 'At start-up a process claims a free 10-bit machine number with a lease, and gives it up on shutdown.', metric: '1,024 numbers', color: '#818CF8' },
      { id: 'clock', label: 'Clock Guard', role: 'Remembers the last millisecond used. If the clock moves back, it waits or refuses instead of repeating ids.', metric: 'No duplicates', color: '#FB7185' },
      { id: 'db', label: 'Databases (B-tree primary keys)', role: 'Time-first ids land at the right edge of the index, like auto-increment.', metric: 'Hot pages stay in memory', color: '#34D399' },
    ],
    chaosScenarios: [
      {
        id: 'clockback',
        name: 'Chaos 1: NTP Moves a Server Clock Back 2 Seconds',
        trigger: 'A time sync corrects a fast clock.',
        brokenWithoutDefense: 'The generator reuses old timestamps with the same machine number and counter, so it hands out ids it already gave out.',
        defenseMechanism: 'Keep the last millisecond used. If now is earlier, wait until time passes it (or fail fast for big jumps and alert).',
      },
      {
        id: 'dupmachine',
        name: 'Chaos 2: Two Pods Start With the Same Machine Number',
        trigger: 'A config copy-paste, or an autoscaler reusing a number too soon.',
        brokenWithoutDefense: 'Both pods produce identical ids in the same millisecond, and inserts fail or, worse, overwrite.',
        defenseMechanism: 'Claim machine numbers from a coordination service with a lease, and keep a unique constraint on the primary key as the last line of defence.',
      },
      {
        id: 'burst',
        name: 'Chaos 3: One Process Needs 10,000 Ids in One Millisecond',
        trigger: 'A bulk import runs on one pod.',
        brokenWithoutDefense: 'The 12-bit counter wraps after 4,096 and would repeat ids.',
        defenseMechanism: 'When the counter is used up, wait for the next millisecond. Spread bulk jobs across processes if that wait matters.',
      },
    ],
    seniorPitch: {
      hook: 'Every process makes its own 64-bit ids with no network call: 41 bits of milliseconds, 10 bits of machine number and 12 bits of counter, so ids are unique and roughly sorted by time.',
      flow: 'At start-up a process leases a machine number from etcd. For each id it reads the clock, bumps a counter within the same millisecond, and packs the three parts. A guard refuses to go back in time. If 64 bits are not required, UUIDv7 gives the same time-first order with no machine numbers at all.',
      tradeoffs: 'Snowflake ids are small and sortable but need machine numbers and a trustworthy clock. UUIDv7 needs no coordination but is 128 bits. A central sequence is simplest but is a bottleneck and a single point of failure.',
      defense: 'We rejected UUIDv4 for primary keys because random keys scatter B-tree inserts, and we rejected a central sequence because every write in the company would depend on one database.',
    },
    references: [
      { title: 'Twitter Snowflake (snowflake-2010 tag): README and IdWorker.scala', author: 'Twitter', url: 'https://github.com/twitter-archive/snowflake/tree/snowflake-2010', takeaway: '41 bits time, 10 bits machine, 12 bits sequence; k-sorted ids under 64 bits.' },
      { title: 'RFC 9562: Universally Unique IDentifiers (UUIDs), May 2024', author: 'K. Davis, B. Peabody, P. Leach', url: 'https://www.rfc-editor.org/rfc/rfc9562.html', takeaway: 'UUIDv7 puts a 48-bit millisecond timestamp first; random UUIDs have poor database-index locality.' },
      { title: 'Designing Data-Intensive Applications, 2nd edition, chapter 10', author: 'Martin Kleppmann and Chris Riccomini', url: 'https://www.oreilly.com/library/view/designing-data-intensive-applications/9781098119058/', takeaway: 'ID generators, logical clocks and hybrid logical clocks.' },
    ],
    stories: [
      {
        id: 'ids-central-seq-bug',
        kind: 'production-bug',
        tag: '2 AM BUG',
        title: 'One ID Database Restart Stopped Every Service From Writing',
        context:
          'All services fetched ids from one shared sequence table before each insert.',
        trap:
          'A routine restart of that database made every checkout, signup and upload fail for four minutes, although their own databases were fine.',
        resolution:
          'Each service now makes Snowflake-style ids in process, with machine numbers leased from etcd.',
        takeaway:
          'An id is on the write path of everything; do not put one shared database in front of it.',
      },
      {
        id: 'ids-uuid4-pk-wrong',
        kind: 'wrong-pattern',
        tag: 'WRONG PATTERN',
        title: 'Random UUIDv4 Primary Keys Slowed Inserts as the Table Grew',
        context:
          'A team switched to UUIDv4 keys to drop the central sequence.',
        trap:
          'Random keys landed on random B-tree pages. Once the index outgrew memory, inserts read and split pages all over it.',
        resolution:
          'New rows use UUIDv7, so inserts land at the right edge of the index again.',
        takeaway:
          'Unique is not enough for a primary key; time-ordered keeps the index fast.',
      },
      {
        id: 'ids-clock-guard-win',
        kind: 'architecture-win',
        tag: 'CLEAN WIN',
        title: 'A Ten-Line Clock Guard Stopped Duplicate IDs After a Time Sync',
        context:
          'A generator trusted the wall clock blindly.',
        trap:
          'After an NTP correction moved the clock back, it briefly reissued ids it had already given out.',
        resolution:
          'The generator now remembers its last millisecond and waits whenever the clock is behind it.',
        takeaway:
          'Any time-based id generator needs a guard against the clock moving backwards.',
      },
    ],
  },
]

