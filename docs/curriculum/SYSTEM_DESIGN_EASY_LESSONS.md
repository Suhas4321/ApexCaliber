# System Design, taught the easy way: plan (22 Dec 2026)

Status (23 Dec 2026): **all 55 lessons are written and live on the study site.** The new track page ("The growing shop", the owner's pick) is built. Still open: the "Try it" box (the owner picks from pictures) and step 8 of section 9.

Sample to read first: `content/sysdesign/m4-first-systems/` (URL shortener, parts 1 to 3).

**Changed on 23 Dec 2026.** The owner asked: would a fresher who knows nothing understand the sample? The first version failed. Part 1 used server, database, table, `POST`, `302` and "API" without explaining them, and part 2 taught four new things at once. Both were rewritten, and part 2 became two lessons. The "fresher test" in section 3.6 is now a rule for every lesson.

## 1. What we have today

29 topics, all inside the code (`frontend/src/lib/systemDesignData.ts`), not in lesson files:

| Part | Topics | Also has |
|---|---|---|
| Clean classes (SOLID) | 5 | 5 simulators, 5 practice tasks |
| Class design problems (parking lot and others) | 12 | 12 simulators, 12 practice tasks |
| Big systems (URL shortener and others) | 12 | a request walkthrough for each, 10 animations, 12 practice tasks |

The owner has 0 finished topics here (checked read-only on 22 Dec 2026), so no progress can be lost.

**Good, and we keep it:** the simulators, the "how it fails" ideas, the 29 practice tasks.

**Not good:**

1. The first screen of a big system is its hardest numbers. What the system does is never explained.
2. Cache, queue, load balancer and database copies are used everywhere and explained nowhere on these pages.
3. The steps of an interview are missing: what is needed, rough numbers, the API, the table, a simple design, then growing it.
4. The learner reads the finished design before trying.
5. Heavy words, for example "Single-Flight request coalescing + logical TTL extension on hot keys".
6. Numbers and company lists without a source, and some mistakes (section 7).

## 2. What good teachers do

| Source | What it says | What we take |
|---|---|---|
| Hello Interview, "Delivery Framework" | Order: needs (about 5 min), main things stored (2), API (5), simple design (10 to 15), harder questions (10). Not reaching a working design is named as the most common reason mid-level candidates fail | Our six steps, and "first a version that works" |
| Same page | Do the maths only when the answer changes the design | Rough numbers always end with a decision |
| Hello Interview, "Design a URL Shortener Like Bitly" | Starts from two needs and one table, then adds an index, a cache and more | Part 1 and part 2 for each big system |
| Hello Interview, low-level design "Delivery Framework" | Needs (5), things and links (3), classes (10 to 15), code (10), one change (5) | The five steps for class design |
| System Design Primer, "Design Pastebin.com" | States its assumptions, then small sums | Our numbers are given or worked out on the page |
| Research on worked examples (Kalyuga and others) | Beginners learn more from a worked example first, and need it less as they improve | Worked example, then a task with less help |
| Richland, Kornell and Kao (2009) | A guess before reading helps memory of that point, even when the guess is wrong | Guess questions before each new part |

Limits: the Hello Interview Bitly page was read in part, and its parking lot page is mostly behind payment, so our class designs are our own.

## 3. The shape of a lesson

The owner's rules of 22 Dec 2026 apply to every lesson: simple to advanced with no jumps, explain the topic properly, numbered rules only where they help, no filler, and the tricks for solving.

### 3.1 A building block (cache, queue and so on), one lesson

| Lesson part | What it does |
|---|---|
| Question | One small app has one clear problem |
| Idea | The plainest form of the block |
| Example | Put it into the app: before and after |
| Guess | What happens when it is full, empty or down? |
| Real life | When to add it, when not to, what it costs |
| Worked code | A tiny model in Python, run line by line |
| Your turn | The same idea in another setting |
| Deeper | A link to the full lesson in the other track |

### 3.2 A big system, two lessons (three if part 2 has two new ideas)

**Part 1: a version that works.** One server and one database.

1. Ask: what must it do, and what can wait?
2. The API: the two or three calls it needs.
3. The table.
4. The simple design, followed by one request from start to end.

**Part 2: make it grow.**

5. Rough numbers. Which part breaks first?
6. Fix that part, one at a time. Each fix says what it costs. Then: what if this new part is down?

Part 1 alone is already a complete answer to a small version of the question.

### 3.3 A class design problem, one lesson

1. Ask: the rules, and what is left out.
2. The things and who owns what.
3. The main methods, in real Python that runs.
4. One change the interviewer asks for. Good classes need little editing.

### 3.4 Three lines in every problem lesson

- **Spot it:** the words in the question that point to the main difficulty.
- **Think first:** what to work out before drawing.
- **Trap:** the mistake most people make.

### 3.5 A lesson is rejected if

- it uses a word that was not explained here or in an earlier lesson of the path;
- a new box appears in the design with no problem that needs it;
- a number has no source, is not worked out on the page, and is not marked as an example;
- it says "never", "zero" or "guaranteed" about something that can fail;
- the core text is over 480 words, or it teaches more than one idea;
- the learner can't say the idea back in one sentence.

### 3.6 The fresher test

Before a lesson is shown to the owner, it is read once more as a person who only knows how to use a phone and write a little Python:

1. List every technical word, number code and short form. Each one is explained where it first appears, or in an earlier lesson of the path.
2. Count the new ideas. More than one means two lessons.
3. Each sum shows its working, for example 1,000,000 ÷ 100,000 = 10.
4. Checks and guesses use only words the lesson has explained.
5. The "weak answer" and the traps don't use product names the learner has not met.
6. A word the lesson needs is explained in the text, in one line or in brackets. A word that only passes by goes into `content/glossary.yaml`, so it opens its meaning on hover or tap (branch `feat/word-popups`).

## 4. The lessons (55)

"Old" is the topic on today's page that the lesson replaces. Its simulator and practice task are kept and linked. **★** marks the short path for someone with an interview soon (21 lessons).

### M0. How the round works (3)

| Lesson | Opens with | Main idea |
|---|---|---|
| ★ `the-round` | "Design Instagram." You have 45 minutes. Where do you start? | Two kinds of round, big systems and class design, and the steps of each |
| ★ `ask-first` | Two people draw two different apps for the same question | What it must do, how well it must do it, and what you leave out |
| ★ `rough-numbers` | Is 1 million opens a day a lot? | A day is about 100,000 seconds; average and busy time; storage; stop when the number decides something |

### M1. Building blocks (9)

One small shop app grows through all nine, so only one thing is new each time.

| Lesson | Problem in the shop app | Block | Full lesson elsewhere |
|---|---|---|---|
| ★ `one-server` | What happens when someone opens the shop? | Browser, server, database | `net-m0` and `backend-m1` lessons |
| ★ `more-servers` | One server is full on sale day | Load balancer; keep no user data inside a server | `net-m6-load-balancers` |
| ★ `cache` | The same menu is read again and again | Cache, and when a copy is old | `dbms-m8-caching`, `backend-m7-cache-aside` |
| ★ `database-copies` | Reading is slow, writing is fine | Read copies, and why they are a little late | `dbms-m8-replication`, `backend-m5-replication-read-your-writes` |
| `split-data` | The data no longer fits on one machine | Splitting by a key; busy keys | `dbms-m8-sharding`, `dbms-m10-shard-keys-hot-spots` |
| ★ `queue` | Checkout waits for the email to be sent | Do it later: queue and worker | `infra-m3-queue-or-log`, `backend-m9-background-tasks-202` |
| `files-and-cdn` | Photos make the server slow | File storage, and copies near the user | `net-m6-cdn` |
| `live-updates` | "Is my order ready?" every 2 seconds | Ask again, or keep a line open | `net-m4-realtime` |
| `when-parts-fail` | The payment service is slow, and then everything is slow | Time limit, careful retry, stop calling for a while (circuit breaker), say no early (load shedding) | `backend-m8-timeouts-retries-backoff`, `backend-m8-idempotency-keys` |

These lessons answer "which problem does it solve, and what does it cost?". How it works inside stays in the other track, so nothing is taught twice. `when-parts-fail` also covers a leftover from the book additions (circuit breakers and load shedding).

### M2. Clean classes (6)

Python classes and design patterns are already taught in Python & Data (modules 2 and 3). These lessons build on them.

| Lesson | Opens with | Old |
|---|---|---|
| ★ `class-round` | "Design a parking lot." Which class comes first? | new |
| ★ `one-reason` | A tax change breaks the emails | `solid-S` |
| ★ `add-dont-edit` | Every new payment type edits the same `if` | `solid-O` |
| `keep-the-promise` | A read-only file has a `save` that crashes | `solid-L` |
| `small-interfaces` | A simple printer must have a `fax` method | `solid-I` |
| `pass-it-in` | A test sends a real email | `solid-D` |

### M3. Class design problems (12), easy to hard

| Lesson | The one hard thing | Old |
|---|---|---|
| `tic-tac-toe` | Find a win without checking the whole board | `lld-06` |
| `snake-ladder` | A jump that leads to a jump; an exact finish | `lld-07` |
| ★ `parking-lot` | Two cars, one last spot | `lld-01` |
| ★ `splitwise` | ₹100 between 3 people | `lld-02` |
| `notification-router` | A new channel without editing old ones | `lld-05` |
| `elevator` | Which floor comes next? | `lld-04` |
| ★ `movie-seats` | Two people tap seat A12 | `lld-03` |
| `food-order` | The price changed after it was put in the cart | `lld-11` |
| `ride-booking` | Two drivers accept one ride | `lld-09` |
| `limiter-and-queue` | A bad message blocks the queue | `lld-12` |
| `chess` | Every piece moves in its own way, and undo | `lld-08` |
| `stock-orders` | Best price first, then who came first | `lld-10` |

### M4. First big systems (8)

| Lesson | Part 1: works | Part 2: grows | Old |
|---|---|---|---|
| ★ `url-shortener` (3, **sample written**) | Code, address, one table | Part 2: most work is reading, so a cache. Part 3: count clicks later, with a queue | `sys-03` |
| ★ `rate-limiter` (2) | Count on one server | Many servers, one shared count, and what if it is down | `sys-02` |
| `unique-ids` (1) | One counter, then ids made on each machine | in the same lesson | `sys-12` |
| `code-runner` (2) | Run one person's code safely | A thousand runs at 8 PM: queue and workers | `sys-01` |

### M5. Busy systems (7)

| Lesson | Part 1: works | Part 2: grows | Old |
|---|---|---|---|
| ★ `news-feed` (2) | Ask the database for posts of people I follow | Prepare feeds early; famous accounts are different | `sys-11` |
| `notifications` (2) | One queue, one worker | The login code waits behind 10 million offers | `sys-05` |
| `chat` (2) | Send, store, read | Open lines on many servers; order inside one chat | `sys-07` |
| `cache-cluster` (1) | Which machine has this key? | One machine dies: the ring | `sys-06` |

### M6. Hard systems (8)

| Lesson | Part 1: works | Part 2: grows | Old |
|---|---|---|---|
| `payments` (2) | A tap is sent twice; charge once | The bank answers late; balance the books | `sys-10` |
| `ride-matching` (2) | Find the nearest driver | Drivers move every few seconds; one ride, one driver | `sys-09` |
| `video` (2) | Upload and play one file | Many sizes, small pieces, copies near the viewer | `sys-08` |
| `shared-doc` (2) | Two people type; one loses text | Send small changes and merge them | `sys-04` |

### M7. Practice rounds (2)

A blank round with a timer guide and a marking list. The answer opens only after the learner has written one.

| Lesson | Task |
|---|---|
| `practice-big-system` | A system not taught here: the ideas that a search box shows while you type |
| `practice-class-design` | A class problem not taught here: a snack machine that gives change |

## 5. The short path

21 lessons marked ★, in this order: M0 (3), M1 (5), URL shortener (3), rate limiter (2), news feed (2), M2 (3), then parking lot, Splitwise and movie seats (3).

## 6. The old pages: what stays and what goes (23 Dec 2026)

The owner's words: improve the animations and the practice tasks, connect them with the lessons, keep only what is needed, don't bloat. So every old piece was opened and asked one question: **does it teach something that the new lesson doesn't already show?**

| Old piece | How many | Decision | Why |
|---|---|---|---|
| Text of the old topics | 29 | Remove | The 55 lessons teach the same, in smaller steps |
| Big animations | 10 | Remove 9, rebuild 1 | They run by themselves, use tiny hard words, are too wide for a phone, and show the wrong numbers of section 7. The lesson pictures already show the same good and bad ways, at the reader's speed. Only the cache ring shows something words can't |
| Small simulators | 17 | Remove 15, rebuild 2 | 13 only swap one text for another or play one fixed script. Parking lot and snake have buttons, but not the hard idea of their lesson |
| Practice tasks | 29 | Remove | Every new lesson has a worked example of the same problem and its own task in a new setting. Many old tasks give the whole solution in the question |

### The three that come back

Each one **takes the place of the table** in "See it" of its lesson. The lesson doesn't get longer. The reader does something, and every number on the screen is worked out, not typed.

| Lesson | What you do | What you find out |
|---|---|---|
| Tic-tac-toe | Play X and O. The count of each line stands at the end of the line | One move changes at most 4 counts, on a 3 × 3 board and on a 5 × 5 board |
| Elevator | Call floors and press "Next stop", with two rules. "Floors 1 and 2 stay busy" makes it hard | With "nearest first", floor 9 waits forever. With "keep direction", it doesn't |
| Cache cluster | Stop a machine and see which keys move, with three rules | The remainder moves most keys, the ring only those of the dead machine, and many places share its work |

### The rest of the change

1. Old links (`/tracks/system-design/<old topic>`) open the new lesson about the same problem. The old list opens the course page.
2. Home, Progress and Contents count only lessons for System Design.
3. The table in the database with finished old topics stays as it is. The app doesn't read it any more.

## 7. Mistakes to fix

Each was checked on 22 Dec 2026.

| Where | Today | Correct |
|---|---|---|
| URL shortener | A 64-bit number becomes 7 letters | The largest one needs 11. 7 letters hold about 3.5 trillion codes |
| URL shortener animation | Number 9,182,736 becomes the "7-char" code `aZ81qK` | That code has 6 letters, and the number really gives 4 (`CwQE` with our alphabet) |
| Payments | The bank call and the ledger rows are "in a single ACID transaction" | A database transaction can't include another company's server. Save "pending", call the bank with a key, then save the result |
| Payments | "Exactly-once" | Messages can arrive twice. The key makes the second one harmless |
| Chat | Each gateway makes a Snowflake id, and the order is "strict" | Two gateways have two clocks. Strict order needs one numbering place for each chat |
| Ride matching | A 15-second lock gives "zero double-dispatch" | The lock can run out while a server is slow. The database must also check the ride's state |
| Splitwise | Matching the largest amounts gives the minimum number of payments | It gives at most N-1, not always the fewest. For -3, -3, -5, +6, +5 it makes 4 payments, and 3 are enough |
| Movie seats | "Hold for 5 minutes" and code that holds for 420 seconds | One number in both places |
| Cache cluster | One dead machine moves "exactly 1/N" of the keys | About 1/N |
| Notifications | "Zero duplicates", "99.99% delivery" | No source; a phone or a provider can fail. Removed |
| Many places | 98% offload, 22% cache hits, 12 times faster, 15 times faster | No source. Removed, or marked as an example |
| All 12 big systems | Company names as if they ask this question | No source. Removed |
| 7 references | A blog's or a channel's front page | A link to the exact page or video |
| Stories | Told as real events | Marked "Example" unless a real source is linked |

The other old numbers are checked when their lesson is written.

## 8. Videos

One short video for most lessons, checked for title, channel and length on 23 Dec 2026:

| Lesson | Video | Length |
|---|---|---|
| `m0-ask-first` | Techdose Engineering, "Functional and Non-Functional Requirements Explained Clearly" | 13 min |
| `m0-rough-numbers` | ByteByteGo, "Back-Of-The-Envelope Estimation / Capacity Planning" | 9 min |
| `m0-the-round` | ByteByteGo, "System Design Interview: A Step-By-Step Guide" | 10 min |
| `m1-cache` | ByteByteGo, "Cache Systems Every Developer Should Know" | 6 min |
| `m1-database-copies` | Aced, "Database Replication Explained (in 5 Minutes)" | 5 min |
| `m1-files-and-cdn` | ByteByteGo, "What Is A CDN? How Does It Work?" | 5 min |
| `m1-live-updates` | Tech with H, "Long Polling vs WebSockets vs SSE — Which One Should You Use?" | 6 min |
| `m1-more-servers` | PowerCert, "Load Balancer Explained" | 9 min |
| `m1-one-server` | ByteMonk, "Client Server Architecture" | 5 min |
| `m1-queue` | Hayk Simonyan, "Message Queues in System Design" | 5 min |
| `m1-split-data` | Gaurav Sen, "What is DATABASE SHARDING?" | 9 min |
| `m1-when-parts-fail` | ByteMonk, "Circuit Breaker Pattern in Microservices" | 10 min |
| `m2-add-dont-edit` | Coders Bring Change, "The Open-Closed principle. An example in Python" | 6 min |
| `m2-class-round` | Himanshu Singal, "How to Crack Any LLD Interview, Step by Step" | 4 min |
| `m2-keep-the-promise` | Samer Sallam, "Liskov Substitution Principle in Python OOP" | 7 min |
| `m2-one-reason` | Samer Sallam, "Single Responsibility Principle in Python OOP" | 8 min |
| `m2-pass-it-in` | Samer Sallam, "Dependency Inversion Principle in Python OOP" | 6 min |
| `m2-small-interfaces` | Code and Debug, "Interface Segregation Principle Explained with Real Examples in Python" | 6 min |
| `m3-chess` | Ashok Babu Kandula, "Command Design Pattern: UNDO/REDO Like a Pro" | 7 min |
| `m3-elevator` | Jordan has no life, "Elevator System, Low Level Design Episode 3" | 21 min |
| `m3-food-order` | InterviewWithBunny, "Low Level Design, Food Ordering System" | 31 min |
| `m3-limiter-and-queue` | CloudWolf AWS, "AWS SQS Dead Letter Queues Explained" | 4 min |
| `m3-movie-seats` | InfraWithDipankar, "Seat Locking Architecture, BookMyShow System Design" | 10 min |
| `m3-notification-router` | Arnabi Mitra, "Notification Service Design LLD" | 7 min |
| `m3-parking-lot` | System Design and Gossip, "Easy to understand design of a Parking Lot in Python" | 19 min |
| `m3-ride-booking` | codeWithAryan, "State Design Pattern: Manage Object Behavior Dynamically" | 16 min |
| `m3-snake-ladder` | Tafreed Numan, "Design Snakes and Ladders Game LLD" | 8 min |
| `m3-splitwise` | Cracking Walnuts, "3 Debts, 1 Payment: Design Splitwise (Low Level Design Interview)" | 17 min |
| `m3-stock-orders` | Gearnomics, "How Orders Actually Get Matched (The Order Book Explained)" | 4 min |
| `m3-tic-tac-toe` | Gaurav Sen, "Design Tic Tac Toe: Low Level Design Coding Interview Question" | 16 min |
| `m4-code-runner-grows` | Shubham Aher, "Design LeetCode: Safe Code Execution, Contest Spikes and Live Leaderboard" | 11 min |
| `m4-code-runner-works` | Gaurav Sen, "System Design: Online Judge for coding contests" | 8 min |
| `m4-rate-limiter-grows` | ByteByteGo, "Rate Limiter System Design: Token Bucket, Leaky Bucket, Scaling" | 8 min |
| `m4-rate-limiter-works` | ByteMonk, "Rate Limiting, System Design Interview Basics" | 8 min |
| `m4-unique-ids` | Ultimate System Design, "Generating Unique IDs at Scale: Inside Twitter's Snowflake System Design" | 9 min |
| `m4-url-shortener-counts` | Hayk Simonyan, "Message Queues in System Design" | 5 min |
| `m4-url-shortener-grows` | ByteByteGo, "Cache Systems Every Developer Should Know" | 6 min |
| `m4-url-shortener-works` | ByteByteGo, "How Does a URL Shortener Work?" | 7 min |
| `m5-cache-cluster` | ByteByteGo, "Consistent Hashing / Algorithms You Should Know #1" | 8 min |
| `m5-chat-grows` | ByteDistrict, "Scaling WebSockets with Redis Pub/Sub" | 7 min |
| `m5-chat-works` | Hayk Simonyan, "System Design Interview: Design WhatsApp" | 7 min |
| `m5-news-feed-grows` | Kartikeya Sharma, "Fan-Out on Read vs Fan-Out on Write" | 3 min |
| `m5-news-feed-works` | ByteMonk, "Twitter Timeline Architecture / Fanout" | 6 min |
| `m5-notifications-grows` | Unabridged, "Notification System Design: Priority Queues That Keep Security Alerts Ahead of Campaigns" | 13 min |
| `m5-notifications-works` | Nikhil Lohia, "System Design, Part 14: Design a Notification System" | 21 min |
| `m6-payments-grows` | ZaheerZK, "Payment System Design: Double-Entry Ledger, Idempotency Keys and Reconciliation" | 5 min |
| `m6-payments-works` | Behind the System, "Idempotency Explained: How Payment APIs Prevent Double Charges" | 8 min |
| `m6-ride-matching-grows` | TechPrep, "Uber, System Design Interview Question" | 16 min |
| `m6-ride-matching-works` | Ultimate System Design, "Designing Location-Based Systems / Geohashing vs Quadtrees" | 8 min |
| `m6-shared-doc-grows` | CodeLucky, "CRDT Explained: Conflict-Free Data Types Simplified" | 6 min |
| `m6-shared-doc-works` | Rajdeep Dutta, "How Google Docs Actually Works: Operational Transformation Explained" | 7 min |
| `m6-video-grows` | Revidd, "How HLS Streaming Works: Adaptive Bitrate Explained" | 7 min |
| `m6-video-works` | ByteByteGo, "System Design: Design YouTube" | 7 min |
| `m7-practice-big-system` | Aced, "System Design Mock Interview: Design a Rate Limiter" | 23 min |
| `m7-practice-class-design` | AlgoMonster, "Design Parking Lot / Object Oriented System Design Question" | 10 min |

Nobody has watched them yet.

## 9. Order of work

| Step | What | Ends with |
|---|---|---|
| 1 | Plan and sample (done) | **Owner reads the sample** |
| 2 | Pictures of the new track page (**picked and built 23 Dec 2026**: the growing shop). The Try it box is dropped, see section 6 | **Owner picks** |
| 3 | M0 and M1: the round and the building blocks (12). **Written 23 Dec 2026**, with the new `system` picture (PEDAGOGY_GUIDE § 5) | Checked and opened in the app |
| 4 | Rest of M4 (5). **Written 23 Dec 2026** | First part can go live: **owner says yes** |
| 5 | M2 and M3: class design (18). **Written 23 Dec 2026** | **Owner says yes** |
| 6 | M5 (7). **Written 23 Dec 2026** | **Owner says yes** |
| 7 | M6 and M7 (10). **Written 23 Dec 2026** | **Owner says yes** |
| 8 | Remove the old pages, rebuild the three pieces of section 6. **Built 23 Dec 2026** | **Owner says yes** |

Going live is always tested first on a copy of the database. A backup is taken before the real one changes.

If a class design round comes first for the owner, step 5 moves before step 4.

**Checks for every lesson:** the lesson validator, the prose check, recorded code runs that match, every sum on the page worked out again by a script, and the page opened at 390 px and 1100 px.

## 10. For the owner to decide

| Question | Default if you don't mind |
|---|---|
| Is the sample's style right? | Needs your answer |
| Two short lessons for each big system, three when needed? | Yes |
| Big systems before class design? | Yes |
| Remove company names until there is a source? | Yes |

## 11. Not in this plan

- More simulators than the three in section 6.
- More famous systems (search, maps, ad clicks). They come later if needed.
- Design patterns, Docker, Kafka and SQL. Other tracks teach them.

## 12. Sources

Read on 22 Dec 2026: Hello Interview, "Delivery Framework" for system design and for low-level design, "Design a URL Shortener Like Bitly" (in part) and "Parking Lot" (in part); System Design Primer, "Design Pastebin.com (or Bit.ly)" and the cache-aside section; RFC 9110, sections 15.4.2 and 15.4.3. Research on worked examples and on guessing first: read as search summaries only, not as full papers.
