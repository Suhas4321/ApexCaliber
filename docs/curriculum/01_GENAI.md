# Sprint 1 — GenAI Systems

> **Status:** blueprint **v2**, owner decisions recorded 9 Dec 2026 (§ 11). **Next:** finish the visual-style research (§ 6b), then build the **pilot: M0 + M1 (9 lessons)** and stop for the owner to review the teaching style on real pages. The migration `--dry-run` comes before any lesson is removed.
> **Track:** `genai` · **Citadel ID (kept):** `ai_resume`, display name **"GenAI"**. Resume Grill stays a private owner tool.
> **Why v2:** the owner asked for three things:
> - **Beginner to advanced order.** The fundamentals people expect, from tokens to speculative decoding, taught in order.
> - **Teaching quality first.** Each idea is broken down so the slowest learner gets it, with analogies, stories, real-life use, diagrams and interview answers.
> - **"Go deeper" links.** Hand-picked videos and reading on every lesson.
>
> This file holds intent, order and decisions only. Lesson text goes in `content/` (PEDAGOGY_GUIDE rule).

---

## 1. What the research says (9 Dec 2026)

**What jobs ask for.**
- In an analysis of 3,449 AI Engineer postings (May 2026), Python appears in 71% and LLMs in 66%. Only 6% of the postings were entry-level ([InterviewStack on dev.to](https://dev.to/gnana_6392e836fd500a957dc/ai-engineer-skills-companies-want-in-2026-3449-posting-analysis-5f9l)).
- Hiring write-ups rank the top skills as LLM app building, RAG pipelines, agents, prompt engineering and production deployment ([ThePrint, Jun 2026](https://theprint.in/ani-press-releases/the-ai-engineer-in-2026-what-the-role-actually-requires/2961016/)).
- Andrew Ng's skills map (Aug 2026) names 4 areas ([DeepLearning.AI](https://www.deeplearning.ai/the-batch/the-ai-engineering-skills-map)):
  1. building and deploying AI apps (LLMs, context engineering, RAG, agentic workflows, "disciplined evals and error analysis");
  2. software fundamentals (cost, reliability, security);
  3. using coding agents;
  4. product sense.

**What interviews ask.**
- Loops mix ML/LLM fundamentals, RAG engineering, AI system design, coding and behavioural rounds ([Exponent](https://www.tryexponent.com/blog/ai-engineer-interview-questions), [DataCamp](https://www.datacamp.com/blog/ai-engineer-interview-questions), [Penn career services, Jun 2026](https://careerservices.upenn.edu/blog/2026/06/25/45-ai-engineer-interview-questions-answers-2026-guide/)).
- Fundamentals that keep appearing in question banks ([InterviewBit](https://www.interviewbit.com/varsity/blog/genai-interview-ques-answers/), [Analytics Vidhya](https://www.analyticsvidhya.com/blog/2025/08/llm-engineer-interview-questions/)):
  - how attention works;
  - how tokenization changes cost and latency;
  - temperature;
  - LoRA/QLoRA;
  - RLHF vs DPO;
  - hallucination;
  - quantization.
- Applied questions that keep appearing:
  - "design a RAG support bot";
  - "the right document exists but the answer is wrong, debug it";
  - "RAG or fine-tuning?";
  - "cut cost and latency at scale";
  - "evaluate an agent beyond its final answer".

**Caveats.**
- These are mostly secondary sources, such as prep blogs and course vendors. Treat them as "commonly asked", never as "most asked" (§ 8).
- They agree on one thing: the job is mostly applied. Fundamentals are asked to check that you understand what you are building on, not to test derivations.

**Reference syllabi (structure only):**
- systemcraft.in "AI Engineer": 36 reading lessons in 8 stages (orientation → working with models → retrieval → evals and reliability → agents → customisation → production → getting hired), plus 3 routes: Crash (10), Product (16) and Production (12).
- systemcraft.in "Agentic AI": 24 hands-on lessons that build one agent in 6 parts (loop → reliability → knowledge → scale → production → capstone).

Our plan covers the same ground. It adds what those pages don't show: analogies, predict-before-reveal checks, and interview answer ladders.

### The owner's fundamentals list → where each lands

| Topic | Verdict | Lesson |
| :--- | :--- | :--- |
| Training data, pre-training, model parameters | **Must know** | M3 pre-training, M0 parameters |
| Tokenization | **Must know** (cost and latency questions) | M1 |
| Embeddings | **Must know** (RAG depends on it) | M1, M5 |
| Inference | **Must know** | M0 training vs inference |
| Context window | **Must know** (cost math, lost-in-the-middle) | M1 |
| Next-token prediction | **Must know**: the single idea everything builds on | M0, M1 |
| Transformer architecture, self-attention | **Must know at intuition level**, no derivations | M2 |
| Temperature and top-p | **Must know** (asked often, easy to get wrong) | M1, Tier A |
| Positional encoding | **Good to know**: one short card | M2 |
| SFT | **Must know** | M3 |
| RLHF, DPO | **Must know the difference** (interview favourite) | M3 |
| LoRA, QLoRA | **Must know** (fine-tuning questions) | M8 |
| Multimodal models | **Awareness** | M10 |
| Diffusion models | **Awareness only**: a different model family (images), rarely asked for LLM app roles | M10 |
| Mixture of experts | **Awareness**: explains why big open models are cheap to run | M9 |
| Speculative decoding | **Advanced**: a latency lever, asked in production rounds | M9 |

**Gaps the list misses, which jobs ask for more than half of the list above:**
- LLM APIs and prompting done systematically;
- structured outputs;
- RAG end to end, with chunking, hybrid search and reranking;
- agents and tool calling;
- MCP;
- evals and LLM-as-judge;
- hallucination and grounding;
- prompt injection and security;
- observability;
- cost and latency;
- quantization;
- deployment.

All of these are in the plan.

---

## 2. How every lesson teaches (the part that matters most)

The owner's rule: the hard part isn't covering the topic, it's breaking it down so anyone gets it. Every Tier A and Tier B lesson follows the same arc, so learners always know where they are:

1. **The question you already have.** Start from something the learner has seen. Example: "Why does ChatGPT give a different answer when I ask again?"
2. **The idea in one sentence.** Plain words, no jargon. Any new term is defined the moment it appears.
3. **An everyday analogy, plus "where this analogy breaks".** The second part is required, so the analogy never teaches something false.
4. **One tiny worked example you could do on paper.** For example: 4 tokens, 3 numbers each, scores you can add by hand. Small numbers first; real sizes come after.
5. **A picture.** A diagram, or an interactive where it helps (§ 6). Every visual comes with a predict question ("guess first, then see").
6. **Where you meet it in real life.** One real product use. Then one short **Illustrative** story of what goes wrong. Companies are named only with a public source.
7. **"AI engineer must know".** The practical consequence: what it costs, what breaks, and what you'd do on the job.
8. **Check.** 1 to 2 multiple-choice questions, each with an explanation.
9. **Interview ladder.** The question, a weak textbook answer, a 15-second answer and a 45-second answer, plus **the follow-up interviewers ask next**.
10. **Go deeper.** 1 video and 1 article or tool, each labelled Beginner, Builder or Advanced, with how long it takes. Every link is checked before it ships (§ 7).

**Two depths in one lesson.** Steps 1–9 are the **Core**, and everyone reads it. Extra depth (maths, edge cases, internals) sits in a collapsed **"Go deeper"** section, so beginners aren't flooded and strong learners aren't bored.

**Tier C cards** keep their short shape: up to 6 bullets or a small table, 1–2 flashcards, the interview follow-up and 1 resource. They use no analogy and no story.

**Schema additions this needs** (PEDAGOGY_GUIDE § 3, to apply after approval):
- `resources[]`: `title`, `url`, `kind` (video, article, tool or paper), `level` (beginner, builder or advanced), `minutes`.
- `deck[].followup`: the interviewer's next question.
- `engineer_note`: step 7.
- `deeper`: the collapsed section.

`sources` stays as it is, for fact-checking.

**Learner psychology rules (owner, 9 Dec 2026).** Every lesson is checked against these before it ships. Each one targets a common reason people lose interest or give up:

- **One screen, one idea.** Paragraphs are at most 3 sentences. If the Core takes more than about 8 minutes to read, split the lesson. Walls of text are where people quit.
- **Guess before you're told.** Every visual opens with a predict question. Guessing first makes the answer stick, and it turns reading into a small game.
- **An early win.** The first check comes within the first 2 minutes, so the learner feels progress before they feel effort.
- **Visible progress.** Show "step 3 of 8" inside the lesson, so the end is always in sight.
- **A picture about every 300 words.** On wide screens the picture sits to the right of the text; on phones it stacks under it. Words plus a picture beat words alone.
- **Few choices.** At most 2 go-deeper links, shown only at the end as "Watch next" / "Read next", each with its length in minutes. A long link list makes people leave mid-lesson, or pick nothing.
- **Optional means optional.** "Go deeper" is collapsed, says what's inside and how long it takes, and no check ever depends on it.
- **Short asides.** The "AI engineer must know" note is at most 2 sentences, in its own box.
- **Curiosity.** The interviewer's follow-up stays hidden behind a "What they ask next" reveal.
- **Kind feedback.** A wrong answer is never shamed. The explanation says why the wrong option was tempting, then why the right one is right.

**New lesson fields, decided:** add all four (`resources`, `deck.followup`, `engineer_note`, `deeper`), with the limits above: at most 2 resources, a note of 2 sentences or fewer, and `deeper` collapsed.

**Levels shown on every lesson:**
- **Beginner:** understand it.
- **Builder:** job-ready.
- **Advanced:** stand out.

The levels also define three routes, which become presets for the later goal planner:
- **Crash route / fast track (20 lessons, about a week):** marked ★ in § 3. For learners who don't want all 54.
- **Builder route:** every Beginner and Builder lesson.
- **Full route:** everything.

---

## 3. Lesson plan, beginner to advanced

Columns:
- **Lvl:** B = Beginner, J = Builder (job-ready), A = Advanced.
- **Tier:** A = flagship with an interactive; B = full arc; C = card.
- **Deeper:** keys into the resource list in § 7.

★ marks the Crash route.

### M0 · Start here

| ID | Lesson | Lvl | Tier | Why it matters | Analogy seed | Visual | Deeper |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- |
| `genai-m0-ai-engineer-role` ★ | What an AI engineer does (vs ML engineer, data scientist) | B | C | Sets expectations: you build *with* models more than you build models | — | Table | R34 |
| `genai-m0-what-an-llm-does` ★ | An LLM predicts the next token, again and again | B | B | The one idea every later lesson builds on | Phone keyboard autocomplete, scaled up enormously | Mermaid loop | R1, R2 |
| `genai-m0-training-vs-inference` ★ | Training vs inference | B | B | Explains cost, speed, and "why it doesn't know today's news" | Studying for an exam vs sitting it | Mermaid flow | R3 |
| `genai-m0-parameters` | Parameters (weights): what "7B" means, and weights vs prompts | B | B | Model size, memory and GPU cost; why prompting doesn't change the model | Knobs on a huge mixing desk, set during training | Mermaid | R2 |
| `genai-m0-math-you-need` | The maths you actually need (and what to skip) | B | C | Vectors, dot products and probability are enough to start | — | — | R37 |

### M1 · How an LLM reads and writes

| ID | Lesson | Lvl | Tier | Why it matters | Analogy seed | Visual | Deeper |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- |
| `genai-m1-tokenization` ★ | Tokens: how text becomes pieces (BPE, why counts ≠ words, why non-English costs more) | B | B | Billing, limits and latency are all counted in tokens | Text cut into the chunks the model knows, like word fridge-magnets | Tokenizer playground link plus a Mermaid diagram | R5, R40, R4 (A) |
| `genai-m1-embeddings` ★ | Embeddings: meaning as a list of numbers; cosine similarity | B | B | Search, RAG and clustering all depend on it | Every word gets a map position; neighbours mean similar things | 2-D vector plot | R6, R38 |
| `genai-m1-sampling` ★ | Choosing the next token: logits, temperature, top-p | B | **A** | Asked very often, and the source of "random" answers | Drawing names from a hat; temperature reshapes how fair the draw is | **SamplingSimulator** | R14, R36 |
| `genai-m1-context-window` ★ | Context window, cost math and "lost in the middle" | J | B | Why long prompts cost more and miss things | A desk that only holds so many pages | Mermaid | R26 |

### M2 · Inside the transformer (intuition, no derivations)

| ID | Lesson | Lvl | Tier | Why it matters | Analogy seed | Visual | Deeper |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- |
| `genai-m2-self-attention` | Self-attention: each word looks at the others to decide what it means | J | **A** (see Q1) | The interview's "explain attention" question | At a party, you listen harder to the people talking about your topic ("bank" next to "river") | **AttentionSimulator** | R8, R10, R12 |
| `genai-m2-positional-encoding` | Positional encoding: how word order gets in | J | C | Why "dog bites man" ≠ "man bites dog" for a model | — | — | R13 |
| `genai-m2-transformer-block` | The transformer block: attention, then a feed-forward layer, stacked | J | B | Answers "walk me through the transformer"; where facts live | An assembly line where each station refines the meaning | Mermaid stack | R7, R9, R11, R39 (A), R15 (A) |
| `genai-m2-kv-cache` | KV cache: why the second token comes faster than the first | A | B | Latency and memory in serving | Keeping your notes instead of rereading the whole book for every new word | Mermaid sequence | R34 |

### M3 · How a model is made

| ID | Lesson | Lvl | Tier | Why it matters | Analogy seed | Visual | Deeper |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- |
| `genai-m3-pretraining` ★ | Training data and pre-training: reading most of the internet to predict the next token | B | B | Where knowledge, bias and the knowledge cutoff come from | A child who read a whole library but was never taught manners | Mermaid pipeline | R3 |
| `genai-m3-sft` ★ | Supervised fine-tuning (SFT): from text-completer to assistant | B | B | Base model vs chat model, a common question | An apprenticeship with worked examples | Mermaid | R3 |
| `genai-m3-rlhf-dpo` | Preference tuning: RLHF vs DPO | J | B | An interview favourite ("what's the difference?") | A coach who says which of two answers is better; DPO skips hiring a separate judge | Mermaid: both pipelines side by side | R16, R18 (A), R17 (A) |
| `genai-m3-model-lifecycle` | The full pipeline in one picture; open vs closed weights; model cards | J | C | Choosing models, licences | — | Table | R3 |

### M4 · Working with models (builder basics)

| ID | Lesson | Lvl | Tier | Why it matters | Analogy seed | Visual | Deeper |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- |
| `genai-m4-llm-apis` ★ | LLM APIs: roles, streaming, errors, retries and rate limits | J | B | Day-one job work | Ordering at a counter: who is speaking, and what to do when the kitchen is busy | Mermaid sequence | R35 |
| `genai-m4-prompt-engineering` ★ | Prompting systematically: instructions, examples, testing prompts like code | J | B | The cheapest lever; asked in every loop | Briefing a smart new colleague who has zero context | — | R20 |
| `genai-m4-structured-outputs` ★ | Structured outputs: JSON, schemas and bounded repair | J | B | Turning text into data your code can trust | A form with boxes instead of a blank page | Mermaid | R28 |
| `genai-m4-model-selection` | Picking and routing models: big vs small, open vs closed, cascades | J | C | Cost and latency trade-offs | — | Table | R34 |
| `genai-m4-ai-service-fastapi` ★ | Putting an LLM behind a FastAPI service: SDK vs raw HTTP, Pydantic in and out, keys in env, timeouts, retries, a streaming endpoint | J | B | Common interview topic: "how did you integrate the model into your backend?" | A restaurant kitchen (your API) ordering from a supplier (the model provider) | Mermaid sequence | R35, find a FastAPI streaming source |
| `genai-m4-async-calls` | Async LLM calls and bounded concurrency (semaphores, rate limits, batching requests) | J | C | Slow model calls block a sync server; interview "how do you handle 100 parallel requests?" | — | Mermaid | find during authoring |

### M5 · Giving models knowledge (RAG)

| ID | Lesson | Lvl | Tier | Why it matters | Analogy seed | Visual | Deeper |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- |
| `genai-m5-prompt-rag-finetune` ★ | Prompt, RAG or fine-tune? (freshness, cost, control) | J | B | Asked in almost every AI loop | Open-book exam (RAG) vs retraining the student (fine-tune) | Mermaid decision tree | R25, R28 |
| `genai-m5-parsing-chunking` | Parsing documents and chunking (with overlap) | J | B | Most RAG failures start here | Cutting a book into index cards without cutting sentences in half | Mermaid | R24 |
| `genai-m5-vector-search` | Vector search, ANN/HNSW and vector stores (pgvector vs dedicated) | J | B | Speed vs recall at scale | Finding a house by neighbourhood, then street, then door | Mermaid layers | R38 |
| `genai-m5-rag-end-to-end` ★ | RAG end to end: retrieve, put in the prompt, answer with citations | J | B | The core build of the role | Looking up the right pages before answering | Mermaid flow | R25, R24 |
| `genai-m5-hybrid-retrieval` | Hybrid search (BM25 + dense + RRF), filters, re-ranking, debugging retrieval | J | **A** | The "the right doc exists but the answer is wrong" question | Two librarians, one matching words, one matching meaning, then a judge picks | **RetrievalPipelineSimulator** | R24, R28 |
| `genai-m5-advanced-retrieval` | When vectors fail: multi-hop, GraphRAG, agentic search | A | C | Knowing the limits | — | — | R28 |

### M6 · Agents

| ID | Lesson | Lvl | Tier | Why it matters | Analogy seed | Visual | Deeper |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- |
| `genai-m6-workflows-vs-agents` ★ | Workflow or agent? (and when not to build an agent) | J | B | Strong candidates know when *not* to | A recipe (workflow) vs a chef deciding as they go (agent) | Mermaid pair | R21 |
| `genai-m6-tool-calling-loop` ★ | Tool calling: the loop as a bounded state machine | J | **A** | The core agent build; max steps and failure handling | An assistant with a phone and a step budget | **AgentLoopFlow** | R21, R22 |
| `genai-m6-agent-patterns` | ReAct, planner-executor, multi-agent | A | B | Architecture questions | One cook vs a head chef with line cooks | Mermaid | R22 |
| `genai-m6-mcp` | MCP: a standard plug for tools (tools, resources, prompts; stdio vs HTTP) | J | B | Now common in job posts | USB-C for AI tools | Mermaid sequence | R23 |
| `genai-m6-memory-state` | Memory, state and durable execution (checkpoints, resume after crash) | A | B | Long-running agents | A save point in a video game | Mermaid | R22 |

### M7 · Evals, reliability and safety

| ID | Lesson | Lvl | Tier | Why it matters | Analogy seed | Visual | Deeper |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- |
| `genai-m7-evals` ★ | Evals: golden datasets, error analysis, regression tests for prompts | J | B | Called "the core discipline" by hiring guides and Ng | Unit tests for behaviour you can't fully predict | Mermaid loop | R27 |
| `genai-m7-measuring-predictions` | Precision, recall, leakage ("why 97% accuracy lies") | B | C | Reading any metric honestly | — | Table | R27 |
| `genai-m7-rag-metrics` | RAG metrics: faithfulness, context precision and recall (RAGAS) | J | B | "How did you evaluate your RAG?" | Grading the answer *and* the sources it used | Mermaid | R29 |
| `genai-m7-llm-judge` | LLM-as-judge and its biases (position, length, self-preference) | J | C | Automated grading pitfalls | — | — | R27 |
| `genai-m7-hallucination` ★ | Hallucination, grounding and citations | J | B | Asked everywhere; trust in AI products | A confident student who'd rather guess than say "I don't know" | Mermaid | R28 |
| `genai-m7-prompt-injection` ★ | Prompt injection and the OWASP LLM Top 10 | J | **A** | Security rounds; agents with real tools | A note hidden in a document that says "ignore your boss" | **TrustBoundarySimulator** | R30 |
| `genai-m7-observability` | Tracing, token and cost logging, dashboards | J | C | Debugging in production | — | — | R34 |

### M8 · Customising models

| ID | Lesson | Lvl | Tier | Why it matters | Analogy seed | Visual | Deeper |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- |
| `genai-m8-lora-qlora` | Fine-tuning in practice: LoRA and QLoRA (what is trained, memory saved) | J | B | Asked in most fine-tuning rounds | Sticky notes added to a textbook instead of reprinting it | Mermaid | R19 |
| `genai-m8-distillation` | Distillation and small models | A | C | Cheaper, faster models | — | — | R34 |
| `genai-m8-synthetic-data` | Synthetic data generation (and its traps) | A | C | Building eval and training sets | — | — | R27 |

### M9 · Production and scale (advanced)

| ID | Lesson | Lvl | Tier | Why it matters | Analogy seed | Visual | Deeper |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- |
| `genai-m9-cost-latency` | Cost and latency levers: caching (prompt and semantic), batching, routing, streaming | J | B | The "cut cost at scale" system-design question | A restaurant: pre-cooked popular dishes, cooking several orders at once | Mermaid | R34 |
| `genai-m9-quantization` | Quantization: smaller numbers, smaller model | A | C | Running models on less hardware; trade-offs | — | Table | R19 |
| `genai-m9-speculative-decoding` | Speculative decoding: a small model drafts, the big model checks | A | C | A latency lever in production rounds | — | Mermaid | R31 |
| `genai-m9-serving` | Serving: continuous batching, PagedAttention, vLLM | A | C | Self-hosting questions | — | — | find during authoring |
| `genai-m9-mixture-of-experts` | Mixture of experts: only part of the model works on each token | A | C | Why huge open models run cheaply | — | Mermaid | R32 |
| `genai-m9-deploy-rollout` | Shipping AI features: flags, shadow traffic, rollback | J | C | Production safety | — | — | R27 |

### M10 · Beyond text (awareness)

| ID | Lesson | Lvl | Tier | Why it matters | Deeper |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `genai-m10-multimodal` | Multimodal models: images, audio and documents in, text out | J | C | Document and vision use cases are common in products | find during authoring |
| `genai-m10-diffusion` | Diffusion models: images from noise (how they differ from LLMs) | A | C | Awareness; rarely asked for LLM app roles | R33 |

### M11 · Getting hired

| ID | Lesson | Lvl | Tier | Why it matters | Deeper |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `genai-m11-portfolio` | Portfolio projects that show the job (RAG + evals; an agent with guardrails) | J | C | Only 6% of postings are entry-level, so proof of work matters | R27 |
| `genai-m11-interview-map` | The AI engineer interview: rounds, and a map of every interview ladder in this track | J | C | Pulls the decks together for revision | — |

**Totals:** 54 lessons.
- **By tier:** Tier A 5, Tier B 28, Tier C 21.
- **By level:** Beginner 11, Builder 32, Advanced 11.
- **Crash route (fast track):** 20 lessons (★).

---

## 4. Order and prerequisites

- **Module order:** M0 → M1 → M2 and M3 (either order) → M4 → M5 → M6 → M7 → M8 → M9 → M10 → M11.
- **Inside a module:** lessons are in teaching order.
- **Learners who already ship:** can start at M4 or M5. Each lesson card lists its prerequisites and links back to them.
- **Key dependencies:**
  - embeddings → vector search → hybrid;
  - tokenization → context window → cost and latency;
  - self-attention → KV cache;
  - SFT → RLHF/DPO → LoRA;
  - tool calling → MCP → prompt injection;
  - RAG → RAG metrics.
- **Cross-track "See also"** (never required):
  - Networking (SSE for streaming);
  - DBMS (indexes, for pgvector);
  - OS/FastAPI (async I/O for LLM calls).

---

## 5. Practice

- **Build labs:** the 11 existing GenAI questions stay as optional build labs, each after its lesson (policy D12). They are: chunker, RRF, re-ranker, cosine search, tool loop, state graph, provider fallback, output validator, MCP server and judge harness.
- **New labs** are suggested, not committed: a token-cost calculator, a temperature/top-p sampler, a tiny eval harness, and a prompt-injection detector.

---

## 6. Interactives (Tier A)

- **SamplingSimulator:**
  - Setup: 8 candidate next tokens with fixed scores, sliders for temperature and top-p, and a seeded draw.
  - Predict: "At temperature 0, is the answer always the same?" In this toy, yes. Real APIs may still vary, and that caveat goes in "where this breaks".
- **AttentionSimulator** (5th Tier A, decided in § 11):
  - Setup: one sentence with an ambiguous word ("bank"). Hover a word to see how strongly it attends to every other word. A toggle switches between "river bank" and "bank loan".
  - Predict: "Which word does 'bank' look at most?"
  - Links R10 (Transformer Explainer) for learners who want the full picture.
- **RetrievalPipelineSimulator:**
  - Setup: BM25 and dense lists over about 8 chunks, an RRF merge (`1/(k+rank)` shown for each chunk), a filter and a re-ranker.
  - Debug mode: a chunk goes missing, and the learner finds the stage that lost it.
- **AgentLoopFlow:**
  - Setup: plan → call tool → observe → decide, with a max-steps guard, an invalid-JSON branch and a human-approval node.
  - Predict: "Invalid JSON twice with max_repairs=1: which state ends the run?"
- **TrustBoundarySimulator:**
  - Setup: a user prompt, a retrieved document carrying an injected instruction, and an email tool.
  - The learner toggles mitigations: privilege separation, an allow-list and human approval.
  - Predict: "Without mitigations, does the email send?"

---

## 6b. Visual style (research pending, do next)

The owner wants the visuals to keep learners interested:

- **Right-side picture.** Each lesson has a picture or illustration to the right of the text, as on the Home page cards.
- **Animated flow lines.** Data-flow diagrams where a line visibly "flows" from box to box, like the AI diagrams on LinkedIn.

Research to do before the pilot:

1. **Open-source Claude Code skills on GitHub** for diagrams, illustrations and animated SVG. Adopt one only if it beats what the repo already has; skip it if it's overkill.
2. **Mermaid vs custom SVG vs React Flow.**
   - Check whether the installed Mermaid version can animate edges.
   - Otherwise, animate lines with SVG `stroke-dashoffset` ("marching ants"), or move a dot along the line with `<animateMotion>`. The repo already uses the latter in the System Design HLD motion graphics.
3. **Illustration source** for the right-side pictures: the Storyset art already used on Home, or another open set. Licences must be checked.

**Rules for all visuals:**
- Every animation stops under `prefers-reduced-motion`.
- Diagrams use the runtime palette, with one green accent and no violet.
- Every picture has alt text that says what it shows.

## 7. Go-deeper resources (links checked 9 Dec 2026)

The YouTube titles were confirmed through YouTube's oEmbed API; the other URLs returned HTTP 200. Re-check before shipping.

| Key | Resource | Kind | Level |
| :--- | :--- | :--- | :--- |
| R1 | [3Blue1Brown, "Large Language Models explained briefly"](https://www.youtube.com/watch?v=LPZh9BOjkQs) | video | Beginner |
| R2 | [Andrej Karpathy, "Intro to Large Language Models" (1 h)](https://www.youtube.com/watch?v=zjkBMFhNj_g) | video | Beginner |
| R3 | [Andrej Karpathy, "Deep Dive into LLMs like ChatGPT"](https://www.youtube.com/watch?v=7xTGNNLPyMI): pre-training, tokenization, SFT, RL | video | Beginner → Builder |
| R4 | [Andrej Karpathy, "Let's build the GPT Tokenizer"](https://www.youtube.com/watch?v=zduSFxRajkE) | video | Advanced |
| R5 | [Tiktokenizer](https://tiktokenizer.vercel.app/): see text split into tokens | tool | Beginner |
| R6 | [Jay Alammar, "The Illustrated Word2vec"](https://jalammar.github.io/illustrated-word2vec/) | article | Beginner |
| R7 | [3Blue1Brown, "Transformers, the tech behind LLMs" (Ch. 5)](https://www.youtube.com/watch?v=wjZofJX0v4M) | video | Builder |
| R8 | [3Blue1Brown, "Attention in transformers, step-by-step" (Ch. 6)](https://www.youtube.com/watch?v=eMlx5fFNoYc) | video | Builder |
| R9 | [3Blue1Brown, "How might LLMs store facts" (Ch. 7)](https://www.youtube.com/watch?v=9-Jl0dxWQs8) | video | Builder |
| R10 | [Transformer Explainer (Georgia Tech, interactive)](https://poloclub.github.io/transformer-explainer/) | tool | Builder |
| R11 | [LLM Visualization (3-D walkthrough)](https://bbycroft.net/llm) | tool | Advanced |
| R12 | [Jay Alammar, "The Illustrated Transformer"](https://jalammar.github.io/illustrated-transformer/) | article | Builder |
| R13 | [Hugging Face, "You could have designed state of the art positional encoding"](https://huggingface.co/blog/designing-positional-encoding) | article | Advanced |
| R14 | [Hugging Face, "How to generate text" (decoding and sampling)](https://huggingface.co/blog/how-to-generate) | article | Builder |
| R15 | [Andrej Karpathy, "Let's build GPT: from scratch, in code"](https://www.youtube.com/watch?v=kCc8FmEb1nY) | video | Advanced |
| R16 | [Hugging Face, "Illustrating RLHF"](https://huggingface.co/blog/rlhf) | article | Builder |
| R17 | [DPO paper (Rafailov et al. 2023)](https://arxiv.org/abs/2305.18290) | paper | Advanced |
| R18 | [InstructGPT paper (Ouyang et al. 2022)](https://arxiv.org/abs/2203.02155) | paper | Advanced |
| R19 | [Hugging Face, "PEFT"](https://huggingface.co/blog/peft) · [LoRA paper](https://arxiv.org/abs/2106.09685) · [QLoRA paper](https://arxiv.org/abs/2305.14314) | article + papers | Builder / Advanced |
| R20 | [Anthropic prompt engineering guide](https://docs.anthropic.com/en/docs/build-with-claude/prompt-engineering/overview) · [Prompting Guide](https://www.promptingguide.ai/) | docs | Builder |
| R21 | [Anthropic, "Building effective agents"](https://www.anthropic.com/engineering/building-effective-agents) | article | Builder |
| R22 | [Lilian Weng, "LLM Powered Autonomous Agents"](https://lilianweng.github.io/posts/2023-06-23-agent/) | article | Advanced |
| R23 | [Model Context Protocol docs](https://modelcontextprotocol.io/) | docs | Builder |
| R24 | [Anthropic, "Contextual Retrieval"](https://www.anthropic.com/engineering/contextual-retrieval) | article | Builder |
| R25 | [RAG paper (Lewis et al. 2020)](https://arxiv.org/abs/2005.11401) | paper | Advanced |
| R26 | ["Lost in the Middle" (Liu et al.)](https://arxiv.org/abs/2307.03172) | paper | Advanced |
| R27 | [Hamel Husain, "Your AI Product Needs Evals"](https://hamel.dev/blog/posts/evals/) | article | Builder |
| R28 | [Eugene Yan, "Patterns for Building LLM-based Systems"](https://eugeneyan.com/writing/llm-patterns/) | article | Builder |
| R29 | [RAGAS docs](https://docs.ragas.io/) | docs | Builder |
| R30 | [OWASP Top 10 for LLM Applications](https://genai.owasp.org/llm-top-10/) | docs | Builder |
| R31 | [Google Research, "Looking back at speculative decoding"](https://research.google/blog/looking-back-at-speculative-decoding/) · [paper](https://arxiv.org/abs/2211.17192) | article + paper | Advanced |
| R32 | [Hugging Face, "Mixture of Experts Explained"](https://huggingface.co/blog/moe) · [Switch Transformer paper](https://arxiv.org/abs/2101.03961) | article + paper | Advanced |
| R33 | [Lilian Weng, "What are Diffusion Models?"](https://lilianweng.github.io/posts/2021-07-11-diffusion-models/) · [Jay Alammar, "The Illustrated Stable Diffusion"](https://jalammar.github.io/illustrated-stable-diffusion/) | articles | Advanced |
| R34 | [Chip Huyen, "Building LLM applications for production"](https://huyenchip.com/2023/04/11/llm-engineering.html) | article | Builder |
| R35 | [Hugging Face LLM Course](https://huggingface.co/learn/llm-course) | course | Beginner → Builder |
| R36 | [Nucleus sampling paper (Holtzman et al.)](https://arxiv.org/abs/1904.09751) | paper | Advanced |
| R37 | [3Blue1Brown, "But what is a neural network?" (Ch. 1)](https://www.youtube.com/watch?v=aircAruvnKk) | video | Beginner |
| R38 | [Sentence-Transformers docs](https://www.sbert.net/) | docs | Builder |
| R39 | ["Attention Is All You Need" (Vaswani et al. 2017)](https://arxiv.org/abs/1706.03762) | paper | Advanced |
| R40 | [OpenAI tokenizer](https://platform.openai.com/tokenizer) | tool | Beginner |

**Still to find during authoring:** serving/vLLM, quantization, multimodal and an interview-format source. Each needs a checked link; never ship a guessed URL.

---

## 8. Fact-check list (verify while authoring)

| Claim | Primary source | Note |
| :--- | :--- | :--- |
| Temperature rescales logits before softmax; top-p keeps the smallest set whose probabilities sum to ≥ p | R36, R14 | `temperature=0` ≈ greedy; providers can still vary |
| Self-attention uses queries, keys and values with a scaled dot product | R39 | Intuition only |
| Lost in the middle | R26 | Depends on the model; don't overgeneralise |
| The KV cache stores keys and values for earlier tokens; PagedAttention pages that memory | Kwon et al. 2023 (vLLM) | Advanced |
| LoRA trains low-rank adapters; QLoRA = a 4-bit base + LoRA; DPO needs no separate reward model | R19, R17 | |
| RLHF trains a reward model from human comparisons, then RL | R18, R16 | Any claim like "most labs moved to DPO" needs a primary source or gets dropped |
| HNSW is a layered proximity graph tuned by `ef`/`M` | Malkov & Yashunin 2018 | |
| RRF score = Σ 1/(k + rank), with k = 60 in the original paper | Cormack et al., SIGIR 2009 | |
| RAGAS metric names | R29 | The names change between versions |
| LLM-as-judge biases | Zheng et al. 2023 (MT-Bench) | |
| Speculative decoding: a draft model proposes, the target model verifies, and the output is unchanged | R31 | |
| Mixture of experts: a router sends each token to a few experts | R32 | |
| OWASP LLM Top 10 edition | R30 | 2025 list vs the June 2026 revision; confirm (Q4) |
| MCP transports and primitives | R23 | Revision 2026-07-28 has a stateless core; stdio remains |

**Honesty rules:**
- **Stories:** every story is labelled **Illustrative** unless it cites a verified public postmortem.
- **Interview claims:** say "commonly asked", never "most asked" without a source.
- **Version-sensitive lessons:** each carries `as_of: 2026-12`.

---

## 9. Migration (old content → new IDs)

The data was checked on 7 Dec 2026:
- No `ai_resume` question has any progress.
- Lesson `ai-model` has 1 progress row, so it needs an alias.

### 9.1 Worlds

| old | action |
| :--- | :--- |
| W21 `ai-resume-defense` | keep, renamed "Embeddings & Similarity Labs" |
| W35 `vector-dbs-rag` | keep, renamed "RAG & Evals Labs"; receives `llm-judge-eval-harness` |
| W36 `agents-langgraph` | keep |
| W37 `gepa-prompt-optimization` | **archive** (niche) |
| W38 `resume-defense-boss` | **archive** (Resume Grill is private) |

### 9.2 Concept lessons → new IDs

| old lesson | new lesson(s) |
| :--- | :--- |
| `ai-model` (has progress → alias) | `genai-m0-training-vs-inference` |
| `ai-embedding` | `genai-m1-embeddings` |
| `ai-llm-internals-kv-cache` | `genai-m1-tokenization` + `genai-m2-kv-cache` (+ PagedAttention → `genai-m9-serving`) |
| `ai-training-sft-lora-dpo` | `genai-m3-sft` + `genai-m3-rlhf-dpo` + `genai-m8-lora-qlora` (RAG vs fine-tune → `genai-m5-prompt-rag-finetune`) |
| `ai-vector-hybrid-rag` | `genai-m5-hybrid-retrieval` (RAG evals → `genai-m7-rag-metrics`) |
| `ai-rag-hnsw-contextual` | `genai-m5-vector-search` (semantic cache → `genai-m9-cost-latency`) |
| `ai-knowledge-graph` | `genai-m5-advanced-retrieval` |
| `ai-agents-mcp` | `genai-m6-tool-calling-loop` + `genai-m6-mcp` |
| `ai-langgraph-context-engineering` | `genai-m4-structured-outputs` (checkpoints → `genai-m6-memory-state`) |
| `ai-ml-eval-metrics` | `genai-m7-measuring-predictions` |
| `ai-ragas-llm-judge` | `genai-m7-rag-metrics` + `genai-m7-llm-judge` |
| `ai-production-latency-cost-security` | `genai-m9-cost-latency` + `genai-m7-prompt-injection` |

All other lessons in § 3 are **new**.

### 9.3 Questions

- **Keep and remap:** keep the 11 build labs and remap each to its new lesson ID through the alias map.
- **Archive:** both GEPA questions and `resume-bullet-architecture-grill`.
- **Move:** `llm-judge-eval-harness` moves to W35.
- **Rechecked:** `mcp-jsonrpc-stdio-server` moved to MCP 2026-07-28 (step 8c).

### 9.4 Stories

Every existing story gets reviewed:
- **Unsourced company names** are removed, and the story is relabelled "Illustrative".
- **Tier A lessons** keep one scenario each.

---

## 10. Definition of Done

- **Every Tier A and B lesson:**
  - follows the arc in § 2;
  - has at least 1 checked resource;
  - has an interview ladder with a follow-up.
- **Tier A lessons:** a predict step and a 4–6-card deck.
- **Version-sensitive lessons:** each carries `as_of: 2026-12`.
- **W37 and W38:** archived, with redirects in place.
- **Counters:** derived from the data.
- **Browser checks:** done for every interactive at 1440 px and 390 px, with reduced motion and a clean console.
- **Build order:** one module per commit, in order M0 → M11, stopping after M0 for an owner review of the teaching style before the rest.

---

## 11. Owner decisions (9 Dec 2026)

1. **Self-attention:** Tier A with its own AttentionSimulator. The owner left this choice to me. It's the fundamental interviews ask about most, and the hardest one to picture. The GenAI track therefore has **5 Tier A lessons**, a recorded exception to the cap of 4.
2. **Size:** keep all lessons (now 54, after adding 2 for FastAPI). The ★ fast track (20 lessons) serves learners who don't want all of them.
3. **Pilot first:** build M0 + M1 (9 lessons, including the SamplingSimulator), then stop for an owner review of the teaching style before the rest.
4. **OWASP:** teach the latest edition available at authoring time. Check genai.owasp.org then, and record the edition with `as_of`.
5. **New fields:** approved as recommended, with the limits in § 2 (learner psychology rules).
6. **Added by the owner: Python + FastAPI integration.** Interviews ask how the model is wired into a backend (SDK or raw HTTP, async, streaming, retries). This adds `genai-m4-ai-service-fastapi` (★) and `genai-m4-async-calls`.
7. **Single plan:** this file is the one plan. The root `AI_ENGINEER_MASTERY_BLUEPRINT.md` (6 Dec) is superseded; its interview-round notes are folded into § 1.
