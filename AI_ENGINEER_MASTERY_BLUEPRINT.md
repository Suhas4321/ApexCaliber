> **⚠️ Superseded (9 Dec 2026).** The current GenAI / AI Engineer plan is [`docs/curriculum/01_GENAI.md`](./docs/curriculum/01_GENAI.md) (blueprint v2, owner decisions in its § 11). Build from that file, not this one. This file stays only as history; its interview-round notes are folded into v2 § 1.
>
> **Decisions in v2, in brief:**
> - 54 lessons in 12 modules, beginner → advanced, plus a ★ fast track of 20.
> - A fixed 10-step teaching arc, plus learner-psychology rules.
> - Python + FastAPI integration lessons.
> - Self-attention gets its own interactive (5 Tier A lessons).
> - The latest OWASP edition.
> - Pilot = M0 + M1 (9 lessons), then an owner review.

# ApexCaliber — AI Engineer Mastery Blueprint (Entry to Mid-Level)

> **Purpose:** Complete curriculum, interview question bank, real-world `<StoryDeck/>` scenarios, and hands-on coding labs for ApexCaliber's **AI Engineer Track** (*Planned — Implement Later*, Checkpoint 9 in [APEXCALIBER_UNIFIED_LEARNING_BLUEPRINT.md](./docs/APEXCALIBER_UNIFIED_LEARNING_BLUEPRINT.md)).
> **Pedagogy:** Follows ApexCaliber's core rules—**Why Before What** (production reality first), **Plain English over academic jargon**, **3–4 interactive `<StoryDeck/>` cards per topic** (2 AM Bug, Wrong Pattern, Clean Win), and **4-step progressive disclosure** (`1. Story Deck` → `2. Visual / Mental Model` → `3. Tradeoffs & Architecture` → `4. Practical Python Lab`).

---

## 1. How Modern AI Engineer Interviews Actually Work (2026)

Entry-to-mid-level AI Engineer loops typically run across **5 rounds** (differing from pure ML Researcher roles by focusing heavily on **applied systems, retrieval, agents, evals, and Python backend reliability**):
1. **Screening & Project Defense:** Defending your AI projects (*"Why RAG instead of fine-tuning? How did you evaluate it? What broke in production?"*).
2. **Practical Coding:** Standard DSA **plus** applied AI glue code (wrapping LLM APIs with async retries/fallbacks, chunking text, Pydantic structured outputs, computing cosine similarity).
3. **Core ML & LLM Fundamentals:** Bias-variance, overfitting, transformers, attention, tokenization, decoding, training stages.
4. **Applied GenAI Depth:** RAG pipelines, Vector DBs, Knowledge Graphs, AI Agents, MCP (Model Context Protocol), and LLM-as-a-Judge evaluation.
5. **AI System Design & Debugging:** Diagnosing bad RAG answers, cutting latency/cost, handling stale docs, preventing hallucinations and prompt injections.

---

## 2. Step-by-Step Curriculum (Basics → Production Mastery)

### Module 1: Core ML & LLM Foundations (Plain English First)
*Goal: Build a clear mental model of how LLMs actually generate text and why they fail.*
- **ML Basics (Fresher Gate):** AI vs. ML vs. DL vs. GenAI; Supervised vs. Unsupervised vs. RL; Bias-Variance tradeoff, Overfitting/Underfitting, Train/Val/Test splits & Data Leakage, Confusion Matrix (Precision, Recall, F1, AUC).
- **Inside an LLM:**
  - Decoder-only Transformers & Self-Attention (why models attend to context without reciting textbook equations).
  - Tokenization (Byte Pair Encoding / BPE) & why token limits/costs behave weirdly across languages (e.g., Hindi/Kannada vs. English).
  - Positional Encoding & Context Windows ("Lost in the Middle" problem).
  - Decoding controls: Greedy vs. Temperature vs. Top-K vs. Top-P (and when to set `temperature=0`).
  - **KV Cache:** What it caches during generation and why it determines GPU memory & latency.
- **Classic Interview Questions:**
  - *"Walk through how an LLM generates the next token."*
  - *"Why do LLMs hallucinate, and why can't you eliminate it with prompting alone?"*
  - *"Accuracy is 97% on your classifier—why might it still be useless in production?"*

### Module 2: Training Lifecycle — Pre-Training, Post-Training & Fine-Tuning
*Goal: Know exactly what each training stage changes, what data it needs, and when NOT to fine-tune.*
- **The 3+ Stages:**
  1. **Pre-training:** Next-token prediction over massive web/code corpora (teaches language & world knowledge; data deduplication/cleaning; scaling laws).
  2. **Supervised Fine-Tuning (SFT):** Teaching instruction-following & chat templates on labeled examples (masking prompt tokens out of loss, sequence packing).
  3. **Preference Alignment & Reasoning:** **RLHF** (reward model + RL), **DPO** (Direct Preference Optimization—no separate reward model), and **GRPO / RLVR** (verifiable rewards for reasoning models).
- **PEFT (Parameter-Efficient Fine-Tuning):**
  - **LoRA:** Freezing base weights `W` and learning low-rank adapters `A` and `B` (`W + (alpha/r) * B * A`). What `rank (r)` and `alpha` control.
  - **QLoRA:** 4-bit quantized base weights + LoRA adapters to fit fine-tuning on consumer GPUs.
  - **Quantization & Serving:** FP16 vs. BF16, 4-bit/8-bit quantization (GPTQ, AWQ, GGUF), and **Catastrophic Forgetting** (how to detect and prevent it).
- **The #1 Decision Question:** **Prompting vs. RAG vs. CAG vs. Fine-Tuning**
  - *Prompting:* Fast baseline, instructions/few-shot.
  - *RAG:* Dynamic, private, or frequently changing enterprise knowledge.
  - *CAG (Cache-Augmented Generation):* Small, static knowledge bases loaded directly into long context / prompt cache.
  - *Fine-Tuning:* Changing *behavior, style, narrow classification, or strict format*—or distilling a big model into a cheaper small model.
- **Classic Interview Questions:**
  - *"When would you choose RAG over fine-tuning, and when the reverse?"*
  - *"Explain LoRA vs. QLoRA vs. full fine-tuning. How do you estimate GPU memory for a 7B model at 16-bit vs. 4-bit?"*
  - *"What is DPO and how is it simpler than RLHF?"*
  - *"Your fine-tuned model has great validation loss but performs worse in production. Why?"*

### Module 3: Production RAG, Vector Databases & Knowledge Graphs
*Goal: Move beyond "toy LangChain RAG" to real enterprise retrieval systems.*
- **End-to-End Architecture:** Document Ingestion (PDFs, tables, scanned images) → Chunking → Embeddings → Vector Store → Query Processing → Retrieval → Reranking → Context Assembly → Generation.
- **Chunking Strategies:** Fixed-size with overlap, Recursive, Semantic, Document-aware, **Parent-Child Chunking**, and **Late Chunking** (why too-small chunks lose context and too-large chunks dilute embeddings).
- **Embeddings & Vector Databases:**
  - Dense vs. Sparse vectors; Cosine Similarity vs. Dot Product vs. Euclidean distance.
  - **ANN Indexing:** HNSW, IVF, Product Quantization (speed vs. recall tradeoff).
  - Vector DB vs. Postgres (`pgvector`) vs. Elasticsearch—when you don't even need a standalone vector DB.
- **Advanced Retrieval (What Separates Juniors from Seniors):**
  - **Hybrid Search:** Combining **BM25** (exact keyword/SKU/error-code match) + Dense Vector Search using **Reciprocal Rank Fusion (RRF)**.
  - **Reranking:** Two-stage retrieval with a Cross-Encoder reranker to filter top-K noise.
  - **Query Rewriting, Multi-Query, Metadata Filtering & Contextual Retrieval.**
- **Knowledge Graphs & GraphRAG:**
  - Why vector search fails on **multi-hop relational queries** (*"Which suppliers are linked to delayed orders across Region X?"*).
  - Combining entity/relationship graphs with vector search (GraphRAG).
- **Production RAG Traps:** Handling stale/updated documents, preventing duplicates, and enforcing **per-user Access Control (RBAC)** so User A never retrieves User B's private docs.
- **Classic Interview Questions:**
  - *"Design a RAG system for 1 million frequently updated company documents with role-based permissions."*
  - *"Why does pure vector search fail on product SKUs or error codes, and how does Hybrid Search + RRF fix it?"*
  - *"How do you handle PDFs with complex tables and images in RAG?"*

### Module 4: AI Agents & Orchestration
*Goal: Build reliable, bounded agents—and know when a simple deterministic workflow beats an autonomous agent.*
- **Core Concepts:** Workflow/Chain vs. Autonomous Agent; ReAct loop (Reason + Act); Tool Calling / Function Calling with strict Pydantic JSON Schemas.
- **Memory Architecture:** Short-term working state (conversation/graph state) vs. Long-term memory (episodic/semantic retrieval across sessions).
- **Agentic Patterns:** **Agentic RAG** (multi-step retrieval/self-correction), Adaptive RAG, Self-RAG, Router + Specialist Multi-Agent patterns (e.g., LangGraph state machines).
- **Safety & Reliability:** Max-step/budget caps (stopping infinite agent loops), **Human-in-the-Loop (HITL)** approval gates for destructive actions, graceful tool-error recovery (returning actionable error messages so the LLM can self-correct).
- **Classic Interview Questions:**
  - *"When should you NOT build an autonomous agent and just use a fixed pipeline?"*
  - *"How do you prevent an AI agent from entering an infinite tool-calling loop or burning \$500 in tokens?"*
  - *"Design an agentic workflow to detect and fix dead links across 500 client websites."*

### Module 5: Model Context Protocol (MCP) — 2026 Essential
*Goal: Understand the universal standard for connecting LLMs/agents to external tools and data.*
- **Architecture:** **Host** (IDE/app like Cursor or Claude Desktop) → **Client** (1:1 protocol connector inside Host) → **Server** (LLM-agnostic capability provider) communicating over **JSON-RPC 2.0**.
- **MCP vs. Traditional REST API:** REST is for deterministic code-to-code calls; MCP enables runtime **model-driven discovery** (`tools/list`, `tools/call`) across any MCP-compatible host.
- **The 3 Server Primitives & Who Controls Each (High-Frequency Interview Trap):**
  1. **Tools** → *Model-controlled* (callable actions: API calls, DB writes; carries security burden).
  2. **Resources** → *Application-controlled* (read-only context by URI: files, schemas, logs).
  3. **Prompts** → *User-controlled* (explicit templates/slash commands).
- **Transports:**
  - **stdio:** Local subprocess servers (Rule: **NEVER** `print()` unstructured logs to `stdout`—use `stderr` or you corrupt JSON-RPC).
  - **Streamable HTTP:** Remote/shared servers (replaced the deprecated HTTP+SSE transport).
- **Production & Security:** Building servers with **FastMCP + Pydantic + `async def`**; OAuth 2.1 for remote MCP servers; why **Token Passthrough** is forbidden (confused deputy / audit loss); defending against indirect prompt injection via tool outputs.
- **Classic Interview Questions:**
  - *"What is the difference between Tools, Resources, and Prompts in MCP—specifically who controls each?"*
  - *"When should you build an MCP server vs. a standard REST API?"*
  - *"What breaks a Python stdio MCP server if you leave a `print()` debug statement inside it?"*
  - *"What is token passthrough in MCP and why is it a security vulnerability?"*

### Module 6: Evaluation, LLM-as-a-Judge & Debugging AI Failures
*Goal: Prove whether your AI system actually improved instead of "vibe-checking" prompts.*
- **Separating Retrieval vs. Generation Failures:**
  - *Retrieval Metrics:* Context Precision, Context Recall, Recall@K / Hit Rate, MRR.
  - *Generation Metrics:* Faithfulness (grounded in retrieved context?), Answer Relevance, Correctness against a **Golden Evaluation Set**.
  - Frameworks/concepts: **RAGAS**, why BLEU/ROUGE/Perplexity fail for modern open-ended chat.
- **LLM-as-a-Judge:**
  - How it works: Using a frontier model with a strict rubric (pointwise scoring or pairwise comparison) to scale evaluation.
  - **Known Pitfalls (Always Asked):** Position bias (favoring the first answer), verbosity bias (favoring longer answers), self-preference bias—and how to mitigate them (swap positions, clear rubrics, calibrate against human-labeled golden sets).
- **Debugging Production Drift:** Logging real user queries + thumbs-down feedback, turning failures into regression eval cases, tracking eval drift over time.
- **Classic Interview Questions:**
  - *"Users rate your RAG chatbot poorly. Walk me through how you determine whether Retrieval or Generation is broken."*
  - *"What is LLM-as-a-Judge, and what are 3 biases that can make its scores lie to you?"*
  - *"How do you ship an AI feature when you don't have a huge labeled dataset yet?"*

### Module 7: Production AI Engineering (Latency, Cost, Security & Async Python)
*Goal: Think like a backend + AI systems engineer who owns uptime, cost, and security.*
- **Cutting Latency:** Token streaming (TTFT), Semantic Caching (Redis), Prompt Caching, Async parallel retrieval (`asyncio.gather`), routing simple queries to smaller/faster models.
- **Cutting Cost:** Context compression, model tiering, batch APIs for offline workloads, capping max output tokens.
- **Reliability & Concurrency in Python:** `asyncio` pitfalls (blocking the event loop with sync SDKs), rate-limit handling (exponential backoff + jitter), provider fallbacks, circuit breakers, strict structured-output parsing + retries.
- **AI Security & Guardrails:** Prompt injection (direct & indirect), PII redaction, output validation, sandboxing tool execution.
- **Classic Interview Questions:**
  - *"Your GenAI chatbot takes 6 seconds to respond and costs too much. Give 4 concrete ways to cut latency and cost."*
  - *"How do you handle race conditions, rate limits, and timeouts when calling an LLM API for 1,000 concurrent users in Python?"*
  - *"How do you decide between calling a hosted API vs. self-hosting an open-weight model?"*

---

## 3. Practical Hands-On Coding Labs (What Users Will Actually Build in ApexCaliber)

Every module pairs theory + `<StoryDeck/>` with bite-sized, testable Python coding labs (matching real AI interview coding rounds):
1. **Lab 1 (LLM Glue & Reliability):** Build an async LLM client wrapper with exponential-backoff retries, timeout handling, and strict Pydantic schema validation + fallback.
2. **Lab 2 (Chunking & Cosine Search From Scratch):** Implement recursive text chunking with overlap and cosine similarity top-K retrieval in pure Python/NumPy so embeddings aren't a black box.
3. **Lab 3 (Hybrid Search + RRF):** Combine BM25 keyword scores and vector similarity rankings using Reciprocal Rank Fusion (RRF) and verify that exact SKU/error-code queries rank #1.
4. **Lab 4 (Bounded ReAct Agent):** Build a deterministic tool-calling loop with max-step guards, structured tool arguments, and graceful error-recovery messages.
5. **Lab 5 (Minimal Python MCP Server):** Implement a clean FastMCP server exposing one read-only Resource and one Pydantic-validated Tool, with proper `stderr` logging.
6. **Lab 6 (LLM-as-a-Judge Eval Harness):** Write a mini evaluation runner that computes Context Recall, Faithfulness rubric checks, and catches position bias by swapping A/B candidate order.

---

## 4. `<StoryDeck/>` Seed Concepts (3–4 Stories Per Module)

When authoring content in Checkpoint 7, include 3–4 short war stories per module, such as:
- **2 AM Bug:** A RAG support bot leaked another customer's invoice because metadata RBAC filtering was applied *after* vector search instead of pre-filtering.
- **Wrong Pattern Trap:** A team spent 3 weeks QLoRA fine-tuning a model on weekly pricing PDFs—only for prices to change every Monday (should have been RAG).
- **2 AM Bug (MCP):** A single `print("debug")` statement in a Python `stdio` MCP server silently corrupted the JSON-RPC stream and crashed the host connection.
- **Clean Win:** Switching from pure vector search to Hybrid Search (BM25 + RRF) fixed 40% of failed enterprise searches on product IDs and error codes overnight.
