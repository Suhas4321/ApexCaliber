# Sprint 1 — GenAI Systems

> **Status:** blueprint drafted (7 Dec 2026). **STOP: needs owner approval** (Tier A picks, migration table, open questions), then a migration `--dry-run` review.
> **Track:** `genai` · **Citadel ID (kept):** `ai_resume` → display name **"GenAI Systems"** (the "Resume Defense" wording is removed; Resume Defense lives only at `/resume-grill`).
> **Role in the overhaul:** migration pilot *and* the first full content run through the Sprint 0 pipeline.
> **Supersedes:** `AI_ENGINEER_MASTERY_BLUEPRINT.md` (deleted 7 Dec 2026; its interview-loop research is folded into § 6).

---

## 1. Module & lesson plan

Tier legend: **A** flagship (≤ 4 in this track) · **B** analogy + diagram + check + 3 flashcards · **C** reference card + 1–2 flashcards.

| Module | Lesson ID | Concept | Tier | Prereqs | Visual |
| :--- | :--- | :--- | :---: | :--- | :--- |
| **M0 On-Ramp** | `genai-m0-training-vs-inference` | Training vs inference | B | — | Mermaid flowchart (data → training → weights → inference) |
| | `genai-m0-weights-vs-prompts` | Weights vs prompts (what changes the model vs what steers it) | B | `genai-m0-training-vs-inference` | Mermaid |
| | `genai-m0-deterministic-vs-probabilistic` | Deterministic code vs probabilistic models | C | `genai-m0-weights-vs-prompts` | — |
| | `genai-m0-measuring-predictions` | Precision, recall, leakage ("why 97% accuracy lies") | C | `genai-m0-deterministic-vs-probabilistic` | — |
| **M1 LLM Foundations** | `genai-m1-tokenization` | Tokens, vocabularies, why token counts ≠ words | B | `genai-m0-weights-vs-prompts` | Mermaid |
| | `genai-m1-embeddings-cosine` | Embeddings & cosine similarity (and the limits of similarity as evidence) | B | `genai-m1-tokenization` | Mermaid + optional 2-D vector sim |
| | `genai-m1-self-attention` | Self-attention intuition (no matrix derivations) | B | `genai-m1-embeddings-cosine` | Mermaid flowchart |
| | `genai-m1-sampling` | Next-token sampling: logits, `temperature`, `top-p` | **A** | `genai-m1-tokenization` | **SamplingSimulator** |
| | `genai-m1-context-window` | Context windows & lost-in-the-middle | B | `genai-m1-self-attention` | Mermaid |
| | `genai-m1-kv-cache` | KV cache; *Advanced/Optional:* PagedAttention | B | `genai-m1-self-attention` | Mermaid sequence |
| | `genai-m1-streaming` | Token streaming to clients | C | `genai-m1-sampling` | `See also` → Networking SSE (`net-m4-sse-websockets`) |
| **M2 Strategy** | `genai-m2-prompt-rag-finetune` | Prompting vs RAG vs fine-tuning (freshness, latency, cost) | B | `genai-m1-context-window`, `genai-m1-embeddings-cosine` | Mermaid decision flowchart |
| | `genai-m2-fine-tuning-methods` | SFT, LoRA/QLoRA, DPO (what each changes, when) | B | `genai-m2-prompt-rag-finetune` | Mermaid |
| **M3 Production RAG** | `genai-m3-chunking` | Chunking & overlap | B | `genai-m2-prompt-rag-finetune` | Mermaid |
| | `genai-m3-ann-hnsw` | ANN / HNSW intuition (recall vs latency) | B | `genai-m1-embeddings-cosine` | Mermaid |
| | `genai-m3-hybrid-retrieval` | Hybrid search (BM25 + dense + RRF), metadata filtering, re-ranking, retrieval debugging | **A** | `genai-m3-chunking`, `genai-m3-ann-hnsw` | **RetrievalPipelineSimulator** |
| | `genai-m3-vector-stores` | Vector stores; `pgvector` vs dedicated vector DBs (conceptual) | C | `genai-m3-ann-hnsw` | `See also` → DBMS M5 indexes |
| | `genai-m3-graphrag` | When vectors fail multi-hop (knowledge graphs / GraphRAG) | C | `genai-m3-hybrid-retrieval` | — (*outside the directive's list; keep as C or archive? see Q3*) |
| **M4 Agents & Tools** | `genai-m4-structured-outputs` | Structured outputs, schema validation, bounded repair | B | `genai-m2-prompt-rag-finetune` | Mermaid |
| | `genai-m4-tool-calling-loop` | Function-calling loop as a **bounded state machine** (LangGraph-style) | **A** | `genai-m4-structured-outputs` | **AgentLoopFlow** (`FlowDiagram`) |
| | `genai-m4-mcp` | Model Context Protocol: tools / resources / prompts, stdio vs Streamable HTTP | B | `genai-m4-tool-calling-loop` | Mermaid sequence |
| **M5 Evals, Cost, Latency & Security** | `genai-m5-golden-datasets` | Golden datasets & regression evals | B | `genai-m3-hybrid-retrieval` | Mermaid |
| | `genai-m5-rag-metrics` | RAGAS: faithfulness, context precision/recall | B | `genai-m5-golden-datasets` | Mermaid |
| | `genai-m5-llm-judge-bias` | LLM-as-judge biases (position, verbosity, self-preference) | C | `genai-m5-rag-metrics` | — |
| | `genai-m5-observability` | Traces, spans, token/cost logging | C | `genai-m4-tool-calling-loop` | — |
| | `genai-m5-cost-latency-levers` | Batching, quantization, speculative decoding, semantic caching, routing | B | `genai-m1-kv-cache` | Mermaid |
| | `genai-m5-prompt-injection` | OWASP LLM Top 10 & prompt injection (direct + indirect via retrieved content) | **A** | `genai-m4-tool-calling-loop`, `genai-m3-hybrid-retrieval` | **TrustBoundarySimulator** |

**Proposed Tier A (4):** `genai-m1-sampling`, `genai-m3-hybrid-retrieval`, `genai-m4-tool-calling-loop`, `genai-m5-prompt-injection`. Alternates if the owner prefers: `genai-m1-self-attention` or `genai-m2-prompt-rag-finetune`.

### Tier A simulator intent

- **SamplingSimulator:** a fixed toy distribution over ~8 next tokens. Sliders for temperature and top-p; a seeded draw. *Predict:* "At temperature 0, is the output always the same?" → yes for greedy decoding in this toy model. Real APIs may still vary; that caveat goes in "Where this analogy breaks". *Predict 2:* "top-p 0.5: how many tokens remain eligible?"
- **RetrievalPipelineSimulator:** one query; a BM25 list and a dense list over ~8 fixed chunks; RRF merge (show `1/(k+rank)` per chunk); optional metadata filter; re-ranker. *Predict:* "Which chunk tops the fused list?" Then a debugging mode: a chunk is missing, and the learner identifies the stage that lost it (chunking, filter, ANN recall, or rerank).
- **AgentLoopFlow:** a React Flow state machine (plan → call tool → observe → decide). A max-steps guard, a schema-invalid tool output, and a human-interrupt node. Packets move along edges with `<animateMotion>`. *Predict:* "Tool returns invalid JSON twice with max_repairs=1. Which state ends the run?"
- **TrustBoundarySimulator:** a user prompt plus a retrieved document that contains an injected instruction plus a tool with side effects. Toggle mitigations (privilege separation, output allow-list, human approval). *Predict:* "Without mitigations, does the email tool fire?"

---

## 2. Migration Table (built from `content/curriculum.json`, `content/learning_paths.yaml`, and the local DB on 7 Dec 2026)

Progress check: in the local DB, **no `ai_resume` question has any progress/submission/draft row**. Lesson `ai-model` has 1 progress row (not mastered), so it **must** be migrated via alias.

### 2.1 Worlds

| old_id | title | action | reason |
| :--- | :--- | :--- | :--- |
| W21 `ai-resume-defense` | Embeddings & Vector Math | keep (rename display "Embeddings & Similarity Labs") | Practice for M1 embeddings. Slug kept to avoid route churn |
| W35 `vector-dbs-rag` | Vector DBs & RAG | keep (rename "RAG & Evals Labs") | Practice for M3/M5; receives `llm-judge-eval-harness` |
| W36 `agents-langgraph` | Agents & LangGraph | keep | Practice for M4 |
| W37 `gepa-prompt-optimization` | GEPA Prompt Optimization | **archive** | Directive. Niche optimizer, not core entry-level material |
| W38 `resume-defense-boss` | Staff Resume Defense Boss | **archive** | Directive: Resume Defense lives only in top-level `/resume-grill` |

Map layout fix in `curriculum.json → citadels[ai_resume]`: `tiers [[21],[35,36],[37],[38]] → [[21],[35,36]]`; `edges` drop `35→37, 36→37, 37→38`.

### 2.2 Questions

| old_id | title | action | reason |
| :--- | :--- | :--- | :--- |
| `vector-cosine-similarity-search` | Vector Embeddings & Cosine Similarity Search | keep | Lab for `genai-m1-embeddings-cosine` (mapping updated via alias) |
| `embeddings-top-k-nearest-neighbors` | Vector Nearest Neighbors: Cosine vs Dot Product | keep | Lab. Overlaps the above; review for merge in Sprint 1 authoring (Q4) |
| `reciprocal-rank-fusion-hybrid-search` | Hybrid Search: Reciprocal Rank Fusion | keep | Lab for `genai-m3-hybrid-retrieval` |
| `rag-text-chunker-with-overlap` | Sliding Window Text Chunker with Overlap | keep | Lab for `genai-m3-chunking` (add mapping) |
| `rag-cross-encoder-reranker` | Deterministic Cross-Encoder Reranker | keep | Lab for `genai-m3-hybrid-retrieval` |
| `agent-state-machine-graph` | StateGraph FSM with Conditional Routing | keep | Lab for `genai-m4-tool-calling-loop` |
| `agent-tool-calling-loop` | Tool-Calling Loop with Max-Steps Guard | keep | Lab for `genai-m4-tool-calling-loop` |
| `llm-provider-fallback-router` | Multi-Provider Gateway with Retry/Fallback | keep | Lab for `genai-m5-cost-latency-levers` (routing) |
| `structured-llm-output-validator` | Structured Output Parser & Bounded Repair | keep | Lab for `genai-m4-structured-outputs` |
| `mcp-jsonrpc-stdio-server` | MCP JSON-RPC Server & Stdio Guard | keep | Lab for `genai-m4-mcp`. **Re-check against MCP 2026-07-28** (stateless core, session removal; stdio unchanged in spirit) |
| `gepa-genetic-prompt-optimizer` | GEPA Prompt Optimizer & Token Budget | **archive** | W37 archived |
| `gepa-genetic-crossover-elitism` | Genetic Prompt Optimization (Elitism/Crossover) | **archive** | W37 archived |
| `llm-judge-eval-harness` | RAGAS & Position-Bias Judge Harness | migrate → world W35 (slug unchanged) | Core M5 eval content; shouldn't disappear with W37 |
| `resume-bullet-architecture-grill` | Senior Engineer Live Resume Grill | **archive** | W38 archived; `/resume-grill` page (separate data in `resumeDefenseData.ts`) is unaffected |

### 2.3 Concept lessons (all 12 in `ai_resume`)

| old_id | title | action | reason |
| :--- | :--- | :--- | :--- |
| `ai-model` | What does a model learn from examples? | migrate → `genai-m0-training-vs-inference` | Same concept; **has progress** → alias required |
| `ai-embedding` | What is an embedding used for? | migrate → `genai-m1-embeddings-cosine` | Same concept |
| `ai-vector-hybrid-rag` | ~~Drop 3:~~ Vector DBs, Hybrid Search (BM25 + RRF) & RAG Evals | migrate → `genai-m3-hybrid-retrieval` | Upgrade to Tier A. "RAG Evals" part moves to `genai-m5-rag-metrics`. **Drop prefix removed** |
| `ai-knowledge-graph` | ~~Drop 4:~~ Knowledge Graphs & GraphRAG | migrate → `genai-m3-graphrag` (Tier C) | Outside the directive's list; kept small pending Q3. **Drop prefix removed** |
| `ai-agents-mcp` | ~~Drop 5:~~ Bounded AI Agents, Tool Loops & MCP | migrate → `genai-m4-tool-calling-loop` | MCP half becomes the new `genai-m4-mcp`. **Drop prefix removed** |
| `ai-ml-eval-metrics` | Why 97% accuracy lies (Precision, Recall & Leakage) | migrate → `genai-m0-measuring-predictions` (Tier C) | Useful on-ramp fact; downgraded |
| `ai-llm-internals-kv-cache` | Tokenization, KV cache, PagedAttention & serving | migrate → `genai-m1-kv-cache` | Tokenization half becomes `genai-m1-tokenization`; PagedAttention marked Advanced/Optional |
| `ai-training-sft-lora-dpo` | SFT, LoRA/QLoRA, DPO, GRPO & RAG vs Fine-Tuning | migrate → `genai-m2-fine-tuning-methods` | "RAG vs fine-tuning" becomes `genai-m2-prompt-rag-finetune`; GRPO kept as a one-line optional note |
| `ai-rag-hnsw-contextual` | HNSW, metadata filtering, Contextual RAG & semantic cache | migrate → `genai-m3-ann-hnsw` | Metadata filtering → hybrid lesson; semantic cache → `genai-m5-cost-latency-levers` |
| `ai-langgraph-context-engineering` | Context engineering, LangGraph checkpoints & constrained JSON | migrate → `genai-m4-structured-outputs` | Checkpoint/interrupt content feeds the AgentLoopFlow |
| `ai-ragas-llm-judge` | RAGAS evaluation & LLM-as-a-Judge bias defenses | migrate → `genai-m5-rag-metrics` | Judge bias split to `genai-m5-llm-judge-bias` |
| `ai-production-latency-cost-security` | Production AI latency, cost, and security guardrails | migrate → `genai-m5-cost-latency-levers` | Security half becomes `genai-m5-prompt-injection` (Tier A) |

Modules `ai-foundations`, `ai-internals-and-adaptation`, and `ai-production-rag-and-evals` are archived after their lessons migrate. Their `cue_card` content becomes reference material for the new module pages.

### 2.4 Challenge → lesson mappings to rewrite (via alias map)

`vector-cosine-similarity-search → genai-m1-embeddings-cosine` · `reciprocal-rank-fusion-hybrid-search`, `rag-cross-encoder-reranker → genai-m3-hybrid-retrieval` · `agent-tool-calling-loop`, `agent-state-machine-graph → genai-m4-tool-calling-loop` · `mcp-jsonrpc-stdio-server → genai-m4-mcp` · `structured-llm-output-validator → genai-m4-structured-outputs` · `llm-judge-eval-harness → genai-m5-rag-metrics`. **New:** `rag-text-chunker-with-overlap → genai-m3-chunking`, `llm-provider-fallback-router → genai-m5-cost-latency-levers`, `embeddings-top-k-nearest-neighbors → genai-m1-embeddings-cosine`.

### 2.5 Story/scenario clean-up

Every `stories[]` entry in these lessons and in the kept question YAMLs is reviewed. Each Tier A lesson keeps **one** scenario labelled `illustrative`, with company names removed unless a public postmortem is cited. Questions keep their StoryDeck until Sprint 6 decides the question-level policy, but named-company incidents without a source are rewritten now.

---

## 3. Concept ownership (this track)

Owns: `tokenization`, `embeddings`, `self-attention`, `sampling`, `context-window`, `kv-cache`, `rag-strategy`, `fine-tuning`, `chunking`, `ann-hnsw`, `hybrid-retrieval`, `vector-stores-pgvector`, `structured-outputs`, `agent-loop`, `mcp`, `llm-evals`, `llm-cost-latency`, `prompt-injection`.
`See also` only: SSE/streaming transport (Networking M4), B-tree/GIN/vector indexes (DBMS M5), async I/O for LLM calls (OS M5 / FastAPI).

---

## 4. Definition of Done (Sprint 1)

Sprint 0 DoD gates, plus: 4 Tier A lessons each with predict checkpoints and 4–6-card decks · every lesson has `as_of: 2026-12` wherever it names a version or standard · W37/W38 archived and their URLs redirect to the GenAI track page · `ai_resume` map shows 3 worlds · counters derived (`genai` lessons = active count) · no lesson title starts with `Drop N:` · browser checks for all 4 simulators at 1440/390, reduced motion, clean console.

---

## 5. Sources & fact-check list

| Claim to verify while authoring | Primary source | Notes / as of Dec 2026 |
| :--- | :--- | :--- |
| Temperature rescales logits before softmax; top-p keeps the smallest set whose cumulative probability ≥ p | Holtzman et al. 2019 "The Curious Case of Neural Text Degeneration" (nucleus sampling); provider API docs | Teach that `temperature=0` ≈ greedy but providers may still be non-deterministic |
| Self-attention: queries, keys, values; scaled dot product | Vaswani et al. 2017 "Attention Is All You Need" | Intuition only |
| Lost in the middle | Liu et al., "Lost in the Middle: How Language Models Use Long Contexts" (TACL 2024) | Model-dependent; don't overgeneralize to all current models |
| KV cache stores keys/values for prior tokens; PagedAttention pages KV memory | Kwon et al. 2023 (vLLM, SOSP) | Mark PagedAttention Advanced/Optional |
| LoRA trains low-rank adapters; QLoRA = 4-bit base + LoRA; DPO optimizes preferences without a separate reward model | Hu et al. 2021; Dettmers et al. 2023; Rafailov et al. 2023 | |
| HNSW = layered proximity graph; recall/latency via `ef`/`M` | Malkov & Yashunin 2016/2018 | |
| RRF score = Σ 1/(k + rank), k = 60 in the original paper | Cormack, Clarke & Büttcher, SIGIR 2009 | |
| RAGAS metric names (faithfulness, context precision, context recall, answer relevancy) | RAGAS docs | Names have changed across versions; verify current naming |
| LLM-as-judge biases: position, verbosity, self-enhancement | Zheng et al. 2023 "Judging LLM-as-a-Judge with MT-Bench" | |
| Speculative decoding: draft model proposes, target model verifies | Leviathan et al. 2023; Chen et al. 2023 | |
| OWASP Top 10 for LLM Applications | genai.owasp.org | **2025 list:** LLM01 Prompt Injection, LLM02 Sensitive Information Disclosure, LLM03 Supply Chain, LLM04 Data & Model Poisoning, LLM05 Improper Output Handling, LLM06 Excessive Agency, LLM07 System Prompt Leakage, LLM08 Vector & Embedding Weaknesses, LLM09 Misinformation, LLM10 Unbounded Consumption. **A 2026 revision appears on genai.owasp.org (June 2026) with a different order. Confirm which edition to teach before authoring.** OWASP also published a separate **Top 10 for Agentic Applications** (Dec 2025) |
| MCP primitives & transports | modelcontextprotocol.io specification | **Current revision 2026-07-28:** stateless core; protocol-level sessions and `Mcp-Session-Id` removed from Streamable HTTP; version carried per request. Streamable HTTP replaced HTTP+SSE in 2025-03-26. stdio remains. Update `mcp-jsonrpc-stdio-server` copy accordingly |

---

## 6. Interview reality (carried over from the deleted AI_ENGINEER_MASTERY_BLUEPRINT)

Entry-to-mid AI engineer loops focus on applied systems rather than research: project defense ("why RAG not fine-tuning, how did you evaluate it"), retrieval/RAG design, agents and tool safety, evals, and Python backend reliability. The deck `scale` cards should target these follow-ups. The earlier blueprint's Bangalore/India research mandate stands. Any claim about "most-asked" questions must cite where it came from; otherwise phrase it as "commonly discussed".

---

## 6b. Additions from the reference syllabus review (8 Dec 2026)

A review of systemcraft.in's AI Engineer course (structure only) shows lessons this plan lacks. Add them when this sprint runs, as Tier B/C unless promoted:
- M0: the AI engineer role (vs ML engineer / data scientist); the math you actually need (and what to skip)
- M1: LLM APIs & SDKs (roles, streaming, error classes, retries)
- M3: document parsing (PDFs, tables) before chunking
- M5: hallucination, grounding & citations; deploying and rolling out AI features (flags, shadow, rollback)
- M4: agent memory, state & durable execution
- M2: distillation & small models; synthetic data generation
- M5: inference serving & GPU cost (continuous batching, vLLM) as Advanced
- Optional: multimodal (vision, audio, documents); portfolio projects & the AI engineer interview
- **Curated routes** (crash course / product track / production track) become presets of the goal → daily plan feature.

**Resume separation:** "GenAI & Resume" becomes **GenAI**. Resume Grill is a private owner-only tool (`PRODUCT.md`, UI_UX_PLAN § 8.1).

## 7. Open questions

1. Approve the 4 Tier A picks?
2. Keep `ai_resume` as the citadel ID with display name "GenAI Systems" (recommended), or rename the ID (route churn)?
3. GraphRAG: keep as a Tier C card (`genai-m3-graphrag`) or archive?
4. Merge `embeddings-top-k-nearest-neighbors` into `vector-cosine-similarity-search`?
5. OWASP LLM edition to teach: 2025 or the 2026 revision?
6. The mission statement says no artificial coding puzzles outside DSA/SQL, yet this sprint only archives W37/W38. Under proposed **policy D12** (MASTER_PLAN § 5), the remaining 11 GenAI questions count as **build labs** (chunker, RRF, re-ranker, tool loop, MCP server, output validator) and are kept as optional practice after their lessons. Confirm.
