# Python & Data, taught the easy way: plan (22 Dec 2026)

Status: **all 30 lessons written and the live switch built (22 Dec 2026), on branch `feat/python-easy-lessons`.** **Live on the study site since 22 Dec 2026** (owner: "Put Python live"), and in `main` (PR #115).

## 1. What is wrong today

- 10 old lessons: 2 on names and functions, 8 on OOP and design patterns. They open with words like "domain invariants", "orthogonal dimensions" and "volatile vendor SDKs".
- 32 practice questions, but no lesson for most of them. Nothing teaches decorators, generators, `with`, files, JSON, CSV, XML or pandas.
- So the learner meets a hard question first and the idea never.

## 2. The rule for this plan

Every lesson leads to a practice question that already exists. No lesson is added only because the topic is famous.

The recipe and the "reject if" list are the same as in [INFRA_EASY_LESSONS.md](./INFRA_EASY_LESSONS.md) section 3: start with a problem, 3 or 4 plain rules, the smallest real code with its output, change one thing, one line for the interview, one video. The same small chai shop is used in the examples, so only one thing is new each time.

**Owner's rules (22 Dec 2026):**

1. **Simple to advanced, no jumps.** A lesson starts with the plainest form of the idea, even if it looks obvious. Each part adds one thing. The advanced part comes last, and every word in it was explained before.
2. **Explain the topic properly.** The learner should be able to use it after the lesson, not only recognise it.
3. **"Rule 1 to 4" only where it helps.** It suits star patterns. Most topics here read better as a short explanation that grows.
4. **No filler text.** A sentence that teaches nothing is deleted.
5. **Tricks for solving,** where a practice question follows. Three lines:

How a lesson climbs: `idea` is the plainest form, `example` adds one thing, `visual` is the tricky case with guesses, `real_life` is how to use it and the tricks, the worked scenario puts it together, `deeper` is the advanced part.

The three lines:

- **Spot it:** the words in a question, or the shape of the code, that tell you to use this idea.
- **Think first:** the one thing to work out before typing, or a recipe that turns easy code into the answer.
- **Trap:** the mistake most people make here.

All code is real Python. The worked example is run and traced line by line, and the learner can run the practice in the browser.

## 3. The lessons

"Lab" is the practice question the lesson prepares for. Tier B is a full lesson, Tier C is a short card.

| # | Lesson | Opens with | The rules | Lab |
|---|---|---|---|---|
| **M1** | **Python: the basics and common surprises** | | | |
| 0 | `python-basics` | What does a shopping bill program need? | All basics in one short lesson (owner, 22 Dec 2026): variables, lists, `if`, loops, dictionaries, functions | |
| 1 | `function-arguments` | A function changed your list | The parameter is a second name; changing the object shows outside; giving the name a new object doesn't | |
| 2 | `default-arguments` | An empty cart already has items | The default is made once; every call shares it; use `None` | `mutability-and-default-args` |
| 3 | `closures` | Three buttons all do the last thing | A function remembers the name, not the value; it looks when it runs | `python-closures-late-binding` |
| 4 | `decorators` | The same 5 lines in ten functions | A function goes in; a wrapped one comes out; `@` is short for that | `retry-with-backoff-decorator`, `retry-backoff-injected-sleep` |
| 5 | `generators` | A big file fills the memory | `yield` hands over one item and pauses; nothing runs until asked; one use only | `generators-memory-streaming` |
| 6 | `context-managers` | A crash leaves the file open | Enter, do the work, always leave | `custom-context-manager` |
| **M2** | **Classes: data and methods together** | | | |
| 7 | `classes-objects` | Three lists that must stay in step | A class is the form; an object is a filled form; `self` is this one | |
| 8 | `encapsulation` | A balance goes below zero | Change data only through methods; the method checks; don't hand out your own list | `bank-ledger-encapsulation-guard` |
| 9 | `dunder-methods` | `print(order)` shows an address | Python calls `__str__`, `__eq__`, `__lt__` for you | `dunder-methods-evaluator` |
| 10 | `polymorphism` | An `if` that grows with every new type | Same method name, own behaviour; the caller just calls it | `polymorphic-splitwise-expense-rules` |
| 11 | `abstract-classes` | A missing method fails on a customer | An ABC lists what must exist; Python refuses an unfinished class | `abstract-document-parser` |
| 12 | `composition` | 3 sizes and 4 add-ons need 12 classes | "Is a" or "has a"; keep the parts as objects inside | `composition-food-addon-pricing`, `solid-llm-refactor` |
| 13 | `dataclasses` (card) | Writing `__init__` again | | |
| **M3** | **Design patterns: known solutions for common problems** | | | |
| 14 | `strategy` | The discount rule changes every week | Put each rule in its own object; pass one in; swap it freely | `oop-llm-provider-strategy`, `rate-limiter-strategy-sliding-window` |
| 15 | `factory` | The same `if` to create an object in five files | Creating happens in one place; look the name up; unknown name, clear error | `llm-provider-factory` |
| 16 | `observer` | Placing an order must also do four other things | Others sign up; you announce; you don't know who listens | `oop-observer-event-bus` |
| 17 | `state` | A vending machine full of `if` | Each state is an object; it knows what is allowed and what comes next | `state-machine-vending-controller` |
| 18 | `command` | Undo | Each action is an object with do and undo; keep a stack | `command-undo-history-editor` |
| 19 | `wrapper` | Extra toppings on a chai | Wrap an object in another with the same methods | `composition-food-addon-pricing` |
| 20 | `singleton` (card) | One shared object | | |
| **M4** | **Files and data with errors** | | | |
| 21 | `exceptions` | `except: pass` hides the real bug | Catch the one error you can handle; keep `try` small; raise with a clear message | |
| 22 | `nested-json` | `KeyError` deep inside a reply | JSON is dicts and lists; one step at a time; stop at the first missing one | `safe-nested-json-resolver`, `flatten-nested-json-telemetry` |
| 23 | `csv-streaming` | One bad row stops the whole import | One row at a time; everything is text; keep the bad rows aside | `resilient-csv-stream-pipeline` |
| 24 | `xml-trees` | Deeply nested tags | An element has a tag, attributes, text and children; walk it with recursion | `xml-lca-sibling-pruning` |
| **M5** | **pandas: filter, clean, group and join tables** | | | |
| 25 | `filter-rows` | A loop over a million rows | A column is one thing; a comparison gives True or False per row; `loc` keeps the True ones | `pandas-loc-boolean-filtering` |
| 26 | `clean-data` | The average is wrong and nobody notices | Look first; duplicates, types, then gaps; decide what a gap means | `pandas-cleaning-and-imputation` |
| 27 | `groupby` | Sales for each shop | Split, calculate, put together | `pandas-groupby-aggregations` |
| 28 | `merge` | Rows vanish or double | Choose the key; `how` decides who stays; check the row count | `pandas-relational-merges`, `pandas-merge-groupby-p95-latency` |
| 29 | `ranking` | Two people share the top salary | `rank` inside a group; ties decide the method | `pandas-window-ranking` |

**Already taught elsewhere, so not repeated:** names and copies (`dsa-m0-references`), threads, processes and asyncio (OS & Linux modules 3 and 7, which the W28 labs use), splitting text for search (`genai-m5-parsing-chunking`, for the lab `pdf-text-semantic-chunker`), prototype and other rare patterns.

## 4. Old lessons to new ones

The owner has no saved progress on any of the 10 old lessons (checked read-only on 22 Dec 2026), so nothing is lost.

| Old | New |
|---|---|
| `py-names`, `py-functions` | `python-m1-function-arguments` |
| `oop-encapsulation` | `python-m2-encapsulation` |
| `oop-abstraction` | `python-m2-abstract-classes` |
| `oop-composition` | `python-m2-composition` |
| `oop-polymorphism` | `python-m2-polymorphism` |
| `pattern-strategy-factory` | `python-m3-strategy` |
| `pattern-observer-singleton` | `python-m3-observer` |
| `pattern-state-command` | `python-m3-state` |
| `pattern-decorator-builder` | `python-m3-wrapper` |

The six practice questions that were locked by an old lesson are now locked by its new one. All other Python labs are only **linked** from their lesson (`practice.asked`) and stay open.

## 5. Videos

Titles, channels and lengths were checked on each video's own page on 22 Dec 2026. **Nobody has watched them yet.** One per lesson, short ones first.

## 6. Sources

Python tutorial, FAQ, standard library reference; pandas user guide; Ned Batchelder, "Facts and myths about Python names and values"; Brandon Rhodes, "Python Design Patterns" (python-patterns.guide); Refactoring.Guru. Each lesson lists the pages it uses.

## 7. Order of work

1. All five modules, checked and opened in the app, on a branch.
2. The live switch (`track.yaml`, `legacy_ids`, lesson tags on the practice questions), tested on a copy of the database.
3. Owner review. Only then live, and only then GitHub.
