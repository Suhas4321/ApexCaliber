import {
  Cpu,
  Database,
  FileCode2,
  GitCompareArrows,
  Layers,
  Lock,
  Sparkles,
  Zap,
  type LucideIcon,
} from 'lucide-react'

export interface DefenseScenario {
  id: string
  title: string
  subtitle: string
  category: 'Drizz' | 'GEPA' | 'WisdomBot' | 'FitLabs' | 'Production Incidents'
  impactBadge: string
  icon: LucideIcon
  bulletText: string
  interviewerQuestion: string
  interviewerFollowupTrap: string
  architectureModel: string
  fiveWhys: string[]
  spokenSeniorScript: string
  verificationCode: string
}

export interface StackPlaybook {
  id: string
  domain: 'Databases' | 'Caching & Locks' | 'Concurrency' | 'AI / Retrieval' | 'Messaging' | 'Auth & Security'
  chosen: string
  alternative: string
  title: string
  interviewerPrompt: string
  followUpTrap: string
  whyChosenWins: string[]
  whenAlternativeWins: string
  spokenDefense: string
  icon: LucideIcon
}

export const STACK_PLAYBOOKS: StackPlaybook[] = [
  {
    id: 'postgres-vs-nosql',
    domain: 'Databases',
    chosen: 'PostgreSQL',
    alternative: 'MongoDB / DynamoDB',
    title: 'Why PostgreSQL instead of MongoDB or DynamoDB?',
    interviewerPrompt:
      'Everyone says NoSQL scales horizontally out of the box. Why did you pick PostgreSQL for this service instead of MongoDB or DynamoDB?',
    followUpTrap:
      'What happens when your single Postgres primary hits write saturation or your JSON payload shape changes every sprint?',
    whyChosenWins: [
      'Relational integrity (foreign keys + UNIQUE constraints) prevents orphan records and double-bookings at the storage layer instead of trusting app code.',
      'Ad-hoc multi-attribute filtering works out of the box with composite B-Tree indexes (leftmost prefix) without needing expensive DynamoDB GSIs.',
      'ACID transactions guarantee atomic multi-table updates (e.g., debit wallet + insert ledger row) without distributed sagas.',
      'JSONB + GIN indexes handle semi-structured metadata cleanly inside the same ACID database.',
    ],
    whenAlternativeWins:
      'Pick DynamoDB when access patterns are strictly known key-value lookups at massive write throughput (100k+ RPS) where you never join across entities.',
    spokenDefense:
      'We chose PostgreSQL because our core workflows—orders, balances, and multi-filter dashboards—require strict relational invariants and ACID transactions across tables. With DynamoDB or MongoDB, every new filter meant adding secondary indexes or scanning unindexed attributes, and multi-step updates pushed consistency bugs into application code.\n\nPostgres gave us composite B-Tree indexes for sub-20ms queries plus JSONB for flexible metadata. If write volume ever outgrows one primary, we add read replicas for analytics and partition hot append-only tables before considering sharding.',
    icon: Database,
  },
  {
    id: 'redis-ttl-vs-db-lock',
    domain: 'Caching & Locks',
    chosen: 'Redis (SET NX EX)',
    alternative: 'Postgres Row Locks',
    title: 'Why Redis TTL locks instead of Postgres SELECT FOR UPDATE?',
    interviewerPrompt:
      'You already had PostgreSQL in your stack. Why introduce Redis for rate limiting and 7-minute seat holds instead of using Postgres row locks?',
    followUpTrap:
      'Redis is in-memory and can lose data on failover—what happens if two users grab the same seat or OTP during a Redis restart?',
    whyChosenWins: [
      'Ephemeral state (rate-limit counters, 5-min OTPs, 7-min checkout holds) expires automatically via native TTL without vacuum bloat or cron cleanup.',
      'Holding a Postgres transaction open for 7 minutes exhausts the DB connection pool and blocks vacuuming.',
      'Sub-millisecond single-threaded atomic commands (INCR, SET NX EX, Lua scripts) handle bursty traffic without hammering disk WAL.',
    ],
    whenAlternativeWins:
      'Use Postgres SELECT ... FOR UPDATE SKIP LOCKED for short-lived (<50ms) transactional state transitions where durability is mandatory, such as final payment confirmation.',
    spokenDefense:
      'We kept Postgres for durable source-of-truth bookings, but moved ephemeral holds and rate limits to Redis because holding a database row lock across a 7-minute user checkout starves the connection pool and creates WAL/vacuum pressure.\n\nRedis gives us atomic SET NX EX with automatic TTL cleanup in under a millisecond. To handle Redis failover safely, final ticket confirmation still runs an atomic conditional UPDATE in Postgres inside a transaction—so Redis guards burst contention while Postgres guarantees zero double-bookings.',
    icon: Lock,
  },
  {
    id: 'asyncio-vs-threads',
    domain: 'Concurrency',
    chosen: 'asyncio + Semaphore',
    alternative: 'threading / multiprocessing',
    title: 'Why asyncio instead of threads or multiprocessing?',
    interviewerPrompt:
      'Why did you use Python asyncio with a Semaphore for your API/LLM pipeline instead of ThreadPoolExecutor or ProcessPoolExecutor?',
    followUpTrap:
      'If a developer accidentally calls requests.get() or heavy pandas parsing inside an async def route, what happens to the entire server?',
    whyChosenWins: [
      'Network I/O (LLM APIs, HTTP webhooks, async DB drivers) spends 99% of wall time waiting on sockets—asyncio multiplexes thousands of open sockets on one thread with minimal RAM.',
      'asyncio.Semaphore(N) enforces crisp backpressure so you do not trip upstream 429 rate limits or exhaust file descriptors.',
      'Zero OS thread-stack overhead (~8 MB per thread) or pickle serialization cost across processes.',
    ],
    whenAlternativeWins:
      'Use ProcessPoolExecutor for CPU-bound work (embeddings math, PDF OCR, image resizing) that would otherwise block the event loop and hit the Python GIL.',
    spokenDefense:
      'Our bottleneck was pure network I/O waiting on external APIs, not CPU math. Spawning processes would waste RAM and serialization overhead on sleeping sockets, while unbounded threads add context-switching and memory cost.\n\nUsing asyncio with an explicit Semaphore(25) let a single event loop drive 25 concurrent requests cleanly without triggering 429s. Whenever we do hit CPU-heavy parsing or sync SDKs, we offload them via asyncio.to_thread or a process pool so the event loop never stalls.',
    icon: Cpu,
  },
  {
    id: 'rag-vs-finetuning',
    domain: 'AI / Retrieval',
    chosen: 'Hybrid RAG (BM25 + RRF)',
    alternative: 'LoRA / QLoRA Fine-Tuning',
    title: 'Why Hybrid RAG instead of fine-tuning an LLM?',
    interviewerPrompt:
      'Why build a Hybrid BM25 + Vector RAG pipeline instead of fine-tuning an open-weight model on your company documents?',
    followUpTrap:
      'Why did you need BM25 keyword search if you already had dense vector embeddings?',
    whyChosenWins: [
      'Enterprise data changes daily (prices, tickets, policies)—RAG updates in seconds via re-indexing, whereas fine-tuning goes stale immediately.',
      'RAG enforces per-user RBAC pre-filtering and outputs verifiable citations; fine-tuned weights cannot selectively forget private tenant docs.',
      'Hybrid BM25 + Reciprocal Rank Fusion (RRF) catches exact product SKUs, error codes, and proper nouns that dense embeddings blur.',
    ],
    whenAlternativeWins:
      'Choose SFT/LoRA fine-tuning when you need to change model behavior, tone, strict JSON formatting, or distill a large model into a faster small model—not to inject changing facts.',
    spokenDefense:
      'Fine-tuning teaches a model how to speak and format, not reliable up-to-date facts. Our knowledge base updated constantly and required strict per-tenant access control, so baking documents into weights would have been stale on day one and leaked data across users.\n\nWe chose RAG with metadata RBAC pre-filtering, and combined dense embeddings with BM25 via Reciprocal Rank Fusion because pure vector search missed exact error codes and SKUs.',
    icon: Sparkles,
  },
  {
    id: 'kafka-vs-sqs',
    domain: 'Messaging',
    chosen: 'Kafka Event Log',
    alternative: 'SQS / Redis Job Queue',
    title: 'Why Kafka instead of SQS or a Redis job queue?',
    interviewerPrompt:
      'Why run Kafka here instead of a simpler managed queue like AWS SQS or a Postgres/Redis background worker?',
    followUpTrap:
      'What happens when a single slow webhook inside your Kafka consumer blocks poll() for 6 minutes?',
    whyChosenWins: [
      'Multiple independent consumer groups (billing, analytics, audit, search indexer) can read the exact same event stream at their own pace without duplicating producers.',
      'Partition keys guarantee strict ordering per entity (e.g., all events for one order_id land on the same partition).',
      'Retaining an append-only log lets teams replay historical offsets to rebuild downstream projections or recover from bugs.',
    ],
    whenAlternativeWins:
      'Use SQS or a Postgres SKIP LOCKED table for simple point-to-point background jobs (sending emails, generating PDFs) where only one worker pool consumes each task and replay is unnecessary.',
    spokenDefense:
      'If we only needed one worker pool to send emails, SQS or a Redis queue would have been far simpler. We used Kafka because three separate downstream services—billing, analytics, and search indexing—needed the same ordered order-lifecycle stream independently, plus the ability to replay events.\n\nWe keyed partitions by order_id for ordering, kept poll() batches small with timeouts to avoid rebalance storms, and used idempotency keys in consumers to handle at-least-once redelivery.',
    icon: Layers,
  },
  {
    id: 'jwt-rotation-vs-sessions',
    domain: 'Auth & Security',
    chosen: 'Short JWT + Refresh Rotation',
    alternative: 'Long-Lived JWT / Pure Sessions',
    title: 'Why short-TTL JWTs with refresh rotation instead of pure JWTs?',
    interviewerPrompt:
      'JWTs are supposed to be stateless. If you store refresh tokens in Redis anyway, why not just use classic server sessions—or a 30-day JWT?',
    followUpTrap:
      'How do you detect if an attacker stole a refresh token from a user device and replayed it?',
    whyChosenWins: [
      'A 10–15 minute access JWT lets downstream microservices verify identity locally via signature without hitting Redis on every API call.',
      'Storing refresh tokens in a stateful Redis family gives instant revocation on logout or password reset—fixing the fatal flaw of 30-day stateless JWTs.',
      'Rotating refresh tokens on every use detects replay immediately: if an old token is reused, the entire token family is revoked.',
    ],
    whenAlternativeWins:
      'For a single monolith web app with one shared Redis instance, opaque HTTP-only session cookies are simpler and avoid token-parsing complexity altogether.',
    spokenDefense:
      'A 30-day stateless JWT cannot be revoked if a laptop is stolen, while pure server sessions force every microservice to query Redis on every request. Combining a 15-minute stateless access JWT with stateful rotating refresh tokens in Redis gives us fast local verification on the hot path plus instant revocation.\n\nEach refresh rotates the token and marks the previous one spent—so if a stolen refresh token is replayed, we detect the reuse and immediately revoke the whole session family.',
    icon: GitCompareArrows,
  },
]

export const DEFENSE_SCENARIOS: DefenseScenario[] = [
  {
    id: 'drizz-async-concurrency',
    title: '25x Concurrent Async Evaluation Pipeline',
    subtitle: 'High-throughput prompt benchmarking with dynamic rate limiting',
    category: 'Drizz',
    impactBadge: '25x Speedup · Zero Rate-Limit Crashes',
    icon: Zap,
    bulletText:
      'Engineered an asynchronous multi-LLM testing harness using asyncio.Semaphore(25) and client connection pooling, executing 5,000+ test cases across 6 model endpoints.',
    interviewerQuestion:
      'Why did you use asyncio over multithreading or multiprocessing here, and how did you prevent 429 Too Many Requests errors when firing 25 concurrent requests to OpenAI?',
    interviewerFollowupTrap:
      'What happens if a model takes 60 seconds to stream back tokens — does it block the entire asyncio event loop for the other 24 requests?',
    architectureModel: `[Test Generator] ──► [asyncio.Queue]
                          │
             ┌────────────┴────────────┐
             ▼                         ▼
   [Semaphore Worker 1..25]   [Token Bucket Limiter]
             │                         │
             ▼                         ▼
   [httpx.AsyncClient Pool] ──► [LLM Providers (OpenAI/Anthropic)]`,
    fiveWhys: [
      'Why? Sequential API calls took 45 minutes for 5,000 prompt permutations.',
      'Why not threading? Thread pools incur OS context switching overhead and memory bloat for pure I/O socket waits.',
      'Why asyncio? Single event loop efficiently tracks thousands of open non-blocking socket file descriptors in O(1) memory.',
      'Why Semaphore(25)? Prevents socket exhaustion and bounds concurrent flight requests within provider quota.',
      'Why did it not block on slow streams? Async streaming chunks yield control via await, letting the event loop service all active coroutines seamlessly.',
    ],
    spokenSeniorScript:
      "In our prompt testing pipeline, the bottleneck was purely network I/O waiting on LLM API responses. Using multiprocessing would waste CPU cores on sleeping sockets, and raw threading would hit OS memory limits with thread stacks.\n\nI chose Python's asyncio with an explicit asyncio.Semaphore(25) combined with an in-memory token bucket rate limiter. When a coroutine awaits the response stream, it yields control back to the event loop, enabling 25 concurrent requests to progress simultaneously on a single thread.\n\nThis reduced our benchmark runtime from 45 minutes to under 2 minutes without triggering a single HTTP 429.",
    verificationCode: `import asyncio
import httpx

async def run_benchmark():
    sem = asyncio.Semaphore(25)
    async with httpx.AsyncClient(timeout=30.0) as client:
        async def fetch(prompt_id: int):
            async with sem:
                resp = await client.post("https://api.openai.com/v1/chat/completions", json={"prompt_id": prompt_id})
                return resp.status_code
        tasks = [fetch(i) for i in range(100)]
        results = await asyncio.gather(*tasks)
        print(f"Executed {len(results)} prompt evaluations successfully.")`,
  },
  {
    id: 'dynamo-to-postgres',
    title: 'DynamoDB to PostgreSQL Migration (200ms -> 20ms)',
    subtitle: 'Relational normalization, foreign keys, and indexing strategy',
    category: 'Drizz',
    impactBadge: '10x Latency Reduction · 200ms ➔ 20ms',
    icon: Database,
    bulletText:
      'Architected migration from unindexed DynamoDB tables to a normalized PostgreSQL schema with composite B-Tree indexes and SQLAlchemy ORM, slashing p95 query latency from 200ms to 20ms.',
    interviewerQuestion:
      'DynamoDB is famously scalable. Why on earth did you migrate away from DynamoDB to PostgreSQL, and why was DynamoDB giving you 200ms latency?',
    interviewerFollowupTrap:
      'How did you prevent the dreaded N+1 query problem in SQLAlchemy after normalizing into relational tables with foreign keys?',
    architectureModel: `BEFORE: [Client] ──► [DynamoDB Table Scan] (200ms, O(N) Page Reads over unindexed attributes)

AFTER:  [Client] ──► [PostgreSQL Engine]
                          │
             [Composite B-Tree Index: (user_id, status)]
                          │ (O(log N) 3-page hop)
                          ▼
             [Heap Page Fetch via ctid] (20ms, Index-Only Scan)`,
    fiveWhys: [
      'Why was DynamoDB slow? Our queries filtered by non-partition attributes, forcing full Table Scans instead of O(1) Key Queries.',
      'Why not add Secondary Indexes (GSIs)? GSIs added write amplification, eventual consistency anomalies, and exponential AWS costs.',
      'Why PostgreSQL? Relational integrity, ACID transactions, and rich composite B-Tree indexes matching our access patterns.',
      'Why 200ms -> 20ms? Composite index on (workspace_id, test_run_id, created_at) enabled Index-Only Scans reading 3 disk pages instead of scanning 50,000 items.',
      'How to stop N+1 queries? Used SQLAlchemy selectinload() and joinedload() instead of lazy evaluation across relationships.',
    ],
    spokenSeniorScript:
      "While DynamoDB offers O(1) lookups by Partition Key, our query patterns evolved into complex multi-tenant filters across workspace, test status, and date ranges. Because these were non-key attributes, DynamoDB was performing expensive distributed Table Scans taking 200ms+.\n\nBy designing a normalized 3NF PostgreSQL schema with foreign keys and composite B-Tree indexes following the leftmost prefix rule, the query planner shifted from a sequential scan to an Index Scan hopping through 3 tree levels. Latency dropped to 20ms.\n\nIn SQLAlchemy, we strictly enforced joinedload and selectinload to guarantee single-query retrieval without N+1 roundtrips.",
    verificationCode: `from sqlalchemy import Column, Integer, String, Index
from sqlalchemy.orm import declarative_base

Base = declarative_base()

class TestCase(Base):
    __tablename__ = 'test_cases'
    id = Column(Integer, primary_key=True)
    workspace_id = Column(Integer, nullable=False)
    status = Column(String(32), nullable=False)
    created_at = Column(Integer, nullable=False)

    # Leftmost prefix covers: (workspace_id), (workspace_id, status)
    __table_args__ = (
        Index('idx_workspace_status_created', 'workspace_id', 'status', 'created_at'),
    )`,
  },
  {
    id: 'gepa-genetic-prompt-optimization',
    title: 'GEPA: Genetic Evolutionary Prompt Optimization',
    subtitle: 'Population genetics, semantic mutations, and token budgeting',
    category: 'GEPA',
    impactBadge: '66% API Cost Reduction · Automated Prompt Tuning',
    icon: Sparkles,
    bulletText:
      'Developed GEPA (Genetic Evolutionary Prompt Algorithm), utilizing fitness scoring, elitism, crossover, and LLM-driven semantic mutation to optimize prompt performance while cutting token costs by 66%.',
    interviewerQuestion:
      'How does a genetic algorithm work on text prompts where you cannot simply do mathematical matrix multiplication?',
    interviewerFollowupTrap:
      'How do you prevent the genetic optimizer from infinite prompt expansion that burns through all your API credits?',
    architectureModel: `[Initial Seed Prompts]
         │
         ▼
[Benchmark Evaluation] ──► [Fitness Scoring: Accuracy / Token Cost]
         │
         ▼
[Elitism: Top 20% Kept] ──► [Crossover: Merge High-Performing Instructions]
         │
         ▼
[Semantic LLM Mutation] ──► [Budget Guardrail: Early Stop if ΔFitness < ε]`,
    fiveWhys: [
      'Why genetic algorithms? Manual prompt engineering is non-deterministic, time-consuming, and fails to explore the combinatorial prompt space.',
      'How is crossover implemented? We parse instructions, few-shot exemplars, and constraints into modular DNA fragments and recombine high-fitness fragments.',
      'How does mutation work? A temperature-controlled LLM rewrites specific instructions to be more concise or semantically rigorous.',
      'What is the fitness function? F = α * (Accuracy) - β * (Token_Count / Target_Budget) - γ * (Latency).',
      'How did you cut cost by 66%? Penalizing token bloat in the fitness function rewarded concise prompts, converging on shorter prompts that maintained accuracy.',
    ],
    spokenSeniorScript:
      "In GEPA, we treat a system prompt as an evolutionary chromosome composed of genes: Task Framing, Context Constraints, and Few-Shot Examples. We initialize a population of 10 candidate prompts and evaluate them across benchmark test sets.\n\nThe fitness function balances accuracy against token count. In each generation, we apply Elitism to preserve the top 20%, Crossover to recombine successful prompt fragments, and Semantic Mutation where an LLM introduces targeted syntactic variations.\n\nBy explicitly penalizing token length in the fitness score and enforcing early stopping when convergence plateaus, the algorithm autonomously discovered prompts that were 66% cheaper while boosting benchmark pass rates.",
    verificationCode: `def fitness(accuracy: float, tokens: int, target_tokens: int = 500) -> float:
    token_penalty = max(0, tokens - target_tokens) * 0.002
    return accuracy - token_penalty`,
  },
  {
    id: 'wisdombot-hybrid-rag',
    title: 'WisdomBot: Hybrid Search RAG (BM25 + Dense Vectors)',
    subtitle: 'Reciprocal Rank Fusion (RRF) & Cross-Encoder Reranking',
    category: 'WisdomBot',
    impactBadge: '38% Better Recall@5 · Exact SKU & Semantic Hits',
    icon: Layers,
    bulletText:
      'Built a production hybrid search RAG pipeline combining BM25 lexical matching and dense vector embeddings merged via Reciprocal Rank Fusion (RRF), lifting Recall@5 by 38%.',
    interviewerQuestion:
      'Why did you need BM25 keyword search if you already had dense vector embeddings? Aren’t embeddings supposed to understand semantic meaning?',
    interviewerFollowupTrap:
      'Once you get 50 results from BM25 and 50 from Vector Search, how do you combine their scores when BM25 ranges from 0–40 and Cosine Similarity ranges from 0–1?',
    architectureModel: `[User Query: "Error ERR_409_TIMEOUT in billing"]
        │
        ├──────────────────────────┐
        ▼                          ▼
 [BM25 Lexical Search]      [Dense Vector Search]
 (Top 50 Exact Keywords)    (Top 50 Semantic Meaning)
        │                          │
        └──────────┬───────────────┘
                   ▼
      [Reciprocal Rank Fusion (RRF)] -> Rank-only score: 1 / (60 + rank)
                   │
                   ▼
      [Cross-Encoder Reranker] ──► [Top 5 Contexts]`,
    fiveWhys: [
      'Why did pure dense vectors fail? Embeddings compress tokens into coarse concepts, blurring exact IDs, error codes (ERR_409), and product SKUs.',
      'Why add BM25? BM25 gives exact TF-IDF term frequency precision for alphanumeric IDs and niche jargon.',
      'Why not just average raw scores? BM25 scores are unbounded (0 to 40+) while Cosine Similarity sits in [-1, 1] — averaging breaks weighting.',
      'Why RRF? RRF uses rank positions only (1 / (k + rank)), making it completely scale-invariant.',
      'Why add a Cross-Encoder? Bi-encoders embed query and document separately; Cross-Encoders attend across both together for final top-5 precision.',
    ],
    spokenSeniorScript:
      "Dense embeddings are great at semantic synonyms, but they struggle with exact identifiers like error codes, SKUs, and acronyms. A query for 'ERR_409_TIMEOUT' can drift toward generic timeout articles.\n\nWe paired dense cosine search with BM25 lexical matching. Because BM25 scores and cosine similarities sit on incompatible scales, we fused them using Reciprocal Rank Fusion—scoring each document by 1 / (60 + rank) across both lists—then ran a Cross-Encoder reranker on the top 20 candidates. That lifted Recall@5 by 38%.",
    verificationCode: `def rrf_fuse(ranked_lists: list[list[str]], k: int = 60) -> list[tuple[str, float]]:
    scores: dict[str, float] = {}
    for docs in ranked_lists:
        for rank, doc_id in enumerate(docs, start=1):
            scores[doc_id] = scores.get(doc_id, 0.0) + 1.0 / (k + rank)
    return sorted(scores.items(), key=lambda x: x[1], reverse=True)`,
  },
  {
    id: 'fitlabs-redis-idempotency',
    title: 'FitLabs: Distributed Idempotency & Cache Stampede Guard',
    subtitle: 'Preventing duplicate webhook charges and thundering herds',
    category: 'FitLabs',
    impactBadge: 'Zero Double-Charges · 99.9% Cache Hit Stability',
    icon: Lock,
    bulletText:
      'Implemented Redis SET NX EX idempotency keys and single-flight stampede mutexes for payment webhooks and high-traffic workout feeds.',
    interviewerQuestion:
      'A payment provider sends the same webhook twice due to a network timeout. How does your API guarantee the user is only charged or credited once?',
    interviewerFollowupTrap:
      'What happens if your worker crashes after acquiring the Redis lock but before writing to PostgreSQL?',
    architectureModel: `[Webhook + Idempotency-Key] ──► [Redis SET key "IN_PROGRESS" NX EX 30]
                                        │
                  ┌─────────────────────┴─────────────────────┐
                  ▼ (Acquired)                                ▼ (Already Exists)
        [Postgres TX + Unique Key]                  [Return Cached 200 / 409]
                  │
                  ▼
        [Update Redis "DONE" + TTL]`,
    fiveWhys: [
      'Why do duplicate requests happen? Mobile networks and payment gateways retry whenever an ACK times out.',
      'Why not check-then-set in Python? Checking `if not exists` then `set` has a race window between concurrent workers.',
      'Why Redis SET NX EX? Atomic compare-and-set with automatic TTL expiry prevents deadlocks if a worker crashes.',
      'What if Redis evicts the key early? Postgres enforces a UNIQUE constraint on `idempotency_key` as the durable backstop.',
      'What about cache stampedes? A per-key single-flight lock lets one worker recompute the hot feed while peers wait or read stale.',
    ],
    spokenSeniorScript:
      "Payment gateways guarantee at-least-once webhook delivery, so retries are normal. A naive read-before-write check in Python leaves a race window where two concurrent retries both pass.\n\nWe used Redis SET NX EX with a 30-second TTL keyed by the webhook's Idempotency-Key header so only one worker enters the critical section, backed by a UNIQUE constraint in PostgreSQL as the durable source of truth. If a worker crashes mid-flight, the Redis TTL expires cleanly so the next retry can safely recover.",
    verificationCode: `def acquire_idempotency(redis_client, key: str, ttl: int = 30) -> bool:
    # Atomic SET if Not Exists with Expiry
    return bool(redis_client.set(f"idem:{key}", "IN_PROGRESS", nx=True, ex=ttl))`,
  },
  {
    id: 'drizz-xml-lca-pruner',
    title: 'Mobile UI XML Tree LCA & Sibling Pruning',
    subtitle: '90% token reduction for multimodal UI agents',
    category: 'Drizz',
    impactBadge: '90% Token Savings · 3x Faster Agent Step Latency',
    icon: FileCode2,
    bulletText:
      'Designed an XML DOM tree pruning pipeline using Lowest Common Ancestor (LCA) traversal to strip decorative layout wrappers, cutting LLM prompt tokens by 90%.',
    interviewerQuestion:
      'Why couldn’t you just pass the raw Android Accessibility XML tree directly to the LLM? What broke when you tried?',
    interviewerFollowupTrap:
      'If you prune empty wrapper ViewGroups aggressively, how do you avoid losing coordinate bounds or parent-child clickability context?',
    architectureModel: `[Raw Android XML: 18,000 tokens]
               │
               ▼
   [Bottom-Up Interactive Tagging] (Keep clickable / text / resource-id)
               │
               ▼
   [Collapse Single-Child Non-Interactive Wrappers]
               │
               ▼
   [Compact Pruned Tree: ~1,800 tokens]`,
    fiveWhys: [
      'Why did raw XML fail? Real Android screens contain 1,500+ nested FrameLayout/LinearLayout wrappers (~18k tokens), blowing context budgets and latency.',
      'Why not regex-strip tags? Regex destroys tree hierarchy and breaks sibling disambiguation.',
      'Why bottom-up pruning? Keeps any node that is interactive, holds text, or is the LCA of multiple interactive descendants.',
      'How are bounds preserved? Single-child non-interactive wrappers are collapsed while retaining the child’s absolute screen bounds.',
      'What was the impact? Prompt size fell 90%, cutting per-step agent latency by 3x and reducing misclicks.',
    ],
    spokenSeniorScript:
      "Raw mobile accessibility trees are 90% layout noise—deeply nested ViewGroups with zero interactive meaning. Sending 18,000 tokens per screen step made our UI agent slow, expensive, and prone to 'lost in the middle' misclicks.\n\nWe built a bottom-up tree pruner that marks leaf nodes with text, content-desc, or clickable flags, preserves Lowest Common Ancestors where sibling branches diverge, and collapses single-child decorative wrappers while keeping absolute bounding boxes intact. That cut prompt tokens by 90% and sped up agent loops 3x.",
    verificationCode: `def should_keep(node) -> bool:
    return bool(node.clickable or node.text or len(node.kept_children) > 1)`,
  },
  {
    id: 'prod-k8s-oom-sigterm',
    title: 'Production Incident: K8s OOMKilled & Rolling Deploy 502s',
    subtitle: 'Cgroup worker sizing, readiness vs liveness, and SIGTERM drain',
    category: 'Production Incidents',
    impactBadge: 'Zero 502s on Deploy · Eliminated Restart Storms',
    icon: Cpu,
    bulletText:
      'Resolved recurring OOMKilled (Exit 137) crashes and rolling-deploy 502s by sizing Gunicorn workers to cgroup limits, separating readiness/liveness probes, and adding a preStop drain.',
    interviewerQuestion:
      'Walk me through a real production outage you debugged—why were healthy pods getting killed with Exit 137 and why did deploys drop live requests?',
    interviewerFollowupTrap:
      'Why did adding a Postgres ping to your Kubernetes livenessProbe make a minor database blip 10x worse?',
    architectureModel: `[Rolling Update] ──► [Pod marked NotReady] ──► [preStop sleep 5s]
                                                      │
                        (Endpoints drain in parallel) ◄┘
                                                      │
                                                      ▼
                                            [SIGTERM -> Uvicorn Drain]`,
    fiveWhys: [
      'Why Exit 137? Startup script read host `nproc` (64 cores) instead of the 512 MB container cgroup limit, spawning too many workers.',
      'Why did pods restart during DB blips? `livenessProbe` pinged Postgres; when Postgres paused 10s, K8s killed every API pod simultaneously.',
      'Why 502s during deploys? Shell-form `CMD` ran `/bin/sh` as PID 1, swallowing `SIGTERM`, while kube-proxy still routed traffic briefly.',
      'How did we fix probes? Moved DB checks to `readinessProbe` (gates traffic) and kept `livenessProbe` process-only.',
      'How did we fix 502s? Switched to exec-form `CMD` + 5s `preStop` sleep so endpoints drain before sockets close.',
    ],
    spokenSeniorScript:
      "We hit two classic container bugs in production: pods dying with Exit 137 under load, and brief 502 spikes on every deploy. First, our startup script sized workers using host CPU count rather than the container's 512 MB cgroup limit. Second, our Dockerfile used shell-form CMD so `/bin/sh` swallowed SIGTERM.\n\nWe capped workers to cgroup memory, switched to exec-form CMD with a 5-second preStop drain, and moved Postgres checks from livenessProbe to readinessProbe so brief DB blips stop traffic cleanly without triggering restart storms.",
    verificationCode: `# Exec-form PID 1 receives SIGTERM directly
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "2"]`,
  },
  {
    id: 'prod-kafka-rebalance-storm',
    title: 'Production Incident: Kafka Rebalance Storm & Duplicate Charges',
    subtitle: 'max.poll.interval.ms tuning, DLQ, and consumer idempotency',
    category: 'Production Incidents',
    impactBadge: 'Zero Rebalance Storms · Idempotent Event Processing',
    icon: Layers,
    bulletText:
      'Fixed a Kafka consumer rebalance storm caused by slow synchronous HTTP calls exceeding max.poll.interval.ms, adding bounded batches, Dead Letter Topics, and idempotent writes.',
    interviewerQuestion:
      'Your Kafka consumer group keeps rebalancing and re-processing the same batch of events over and over. How do you diagnose and fix it?',
    interviewerFollowupTrap:
      'Why didn’t adding 10 more consumer pods speed up a 4-partition topic?',
    architectureModel: `[Kafka Topic (4 Partitions)] ──► [Consumer Group (4 Active Workers)]
                                        │
                     ┌──────────────────┴──────────────────┐
                     ▼ (Success)                           ▼ (Poison Pill / Timeout)
           [Idempotent DB Commit]                [Dead Letter Topic (DLQ)]`,
    fiveWhys: [
      'Why did it rebalance? Processing 500 slow webhooks per poll took >5 minutes, exceeding `max.poll.interval.ms`.',
      'Why did duplicates happen? The broker kicked the worker out before it committed offsets, redelivering the batch to another worker.',
      'Why didn’t 10 pods help? Each partition maps to at most one consumer per group, so 6 pods sat idle.',
      'How did we stop the storm? Reduced `max.poll.records` to 20, enforced per-call HTTP timeouts, and routed failing events to a DLQ.',
      'How did we guarantee safety? Added an idempotency key check before applying side effects.',
    ],
    spokenSeniorScript:
      "Our consumer group entered a rebalance loop because a batch of 500 slow downstream HTTP calls took longer than `max.poll.interval.ms`. Kafka assumed the worker was dead, reassigned its partitions, and redelivered uncommitted offsets—repeating the same slow batch endlessly.\n\nWe dropped `max.poll.records` to 20, added strict timeouts with a Dead Letter Topic for poison-pill events, and enforced idempotency keys in our DB writes so redeliveries never double-process.",
    verificationCode: `def handle_event(db, event_id: str, apply_fn):
    if db.exists("processed_events", event_id):
        return "duplicate_skipped"
    apply_fn()
    db.insert("processed_events", event_id)
    return "processed"`,
  },
]
