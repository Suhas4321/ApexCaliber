# Infra track, taught the easy way: research and plan (22 Dec 2026)

Status: **all 13 lessons and 2 simulators written (22 Dec 2026), waiting for owner review.** The switch to live is tested on a database copy (branch `feat/infra-track-live`); nothing is live yet. Files: `content/infra/`.

This replaces the lesson list in [05_FASTAPI_AND_INFRA.md](./05_FASTAPI_AND_INFRA.md) section 2 if the owner says yes. The track itself comes from the owner's brief (`DIRECTIVE_V3.md`, Sprint 5).

## 1. What fixed the star pattern lesson

| | First version (11 Dec) | Fixed version (20 Dec) |
|---|---|---|
| Opens with | A centred pyramid and a formula, `2 * i - 1` | Four rules in plain words |
| First example | The hard shape | A plain 4 by 4 square |
| Code | A clever one-liner | Two simple loops, each line tagged with its rule |
| Result | Described in words | Printed under the code |
| Next step | Jumps to a bar chart of characters | One change at a time: square, triangle, pyramid, diamond |

The old Docker lesson (`devops-docker`) has the same problem. Its explanation opens with "kernel namespaces", "PID" and "cgroups". It is correct, but a beginner has nothing to hold on to.

## 2. What the research says

- **Concrete first, but don't oversell it.** Reviews of "concreteness fading" (real thing first, abstract idea later) report benefits, but a 2020 review questions how widely it applies. We use it as a sensible default, not a law.
- **Worked example, then a similar problem.** Studies with beginners support showing a solved example and then giving a similar one to try. Changing the story too much between the two adds load, so the practice keeps the same shape.
- **Julia Evans, "Patterns in confusing explanations":** starting abstract, too many ideas at once, strained analogies, jargon that says nothing, and "what" without "why".
- **Julia Evans, "What even is a container":** shows terminal output first, then gives the thing its name.
- **Docker docs, "What is a container?":** one small app is used through the whole guide.
- **Martin Fowler's site, "Parallel Change":** shows the same code in three snapshots, so the names of the steps make sense.
- **GitHub docs, "Understanding GitHub Actions":** each new word is built from the one before it.

Not read: the Google Kubernetes comic and the "Gently Down the Stream" Kafka book did not load, so nothing here is based on them.

## 3. The recipe for every Infra lesson

1. **Start with a problem the learner has felt.** No definition in the first two lines.
2. **Give 3 or 4 rules** in plain words. Everything after points back to a rule number.
3. **Show the smallest real thing**: one command and its output.
4. **Change one thing**, and let the learner guess the result before seeing it.
5. **At most 3 new words**, each explained the moment it appears.
6. **One line to say in an interview.**
7. **Watch next:** one YouTube video, then one docs page.

The same **chai shop app** runs through all lessons, so only one thing is new each time.

**A lesson is rejected if** any of these is true:
- It defines a word using another word the learner has not met.
- It teaches more than one idea.
- A paragraph can be deleted and nothing is lost.
- The core is over about 450 words.
- The learner can't repeat the idea in one sentence.

## 4. The lessons

The old list had 11. Three of those held two or three ideas each, so they are split. "Delivery semantics" is dropped because Backend already teaches it (`backend-m9-retries-dlq-at-least-once`, `backend-m9-transactional-outbox`). "Safe migrations" shrinks to a short card that links to `backend-m5-migrations-expand-contract`. Result: **13 small lessons**.

| # | Lesson | Opens with | The rules | Left for later |
|---|---|---|---|---|
| **M1** | **Containers** | | | |
| 1 | Image and container (**written**) | Runs on your laptop, fails on a friend's | Image = packed box; container = box running; one image, many containers; the image never changes | namespaces, cgroups |
| 2 | Dockerfile (**written**) | You change one line and the build takes minutes again | A Dockerfile is a recipe; each step is saved; a changed step redoes every step after it; so copy the library list first and your code last | multi-stage (in "go deeper") |
| 3 | Docker Compose (**written**) | The app needs a database, and you type two long commands every morning | One file lists every container; one command starts them all; containers find each other by name; a volume keeps the data | networks in depth |
| **M2** | **Kubernetes** | | | |
| 4 | Keep 3 copies running (**written**) | A container dies at 2 a.m. and nobody is awake | You write the number you want; Kubernetes keeps checking; too few, it starts one; too many, it stops one | control plane parts |
| 5 | Service: one fixed address (**written**) | A new pod has a new address, so callers get lost | Pods come and go; a Service stays; callers only use the Service; it sends each call to a ready pod | Ingress |
| 6 | Health checks (**written**) | The app is running but stuck | Liveness: restart me? Readiness: send me traffic? Startup: am I still starting? Never check the database in liveness | probe tuning |
| 7 | Update without downtime (**written, with simulator**) | Users see errors for a few seconds on every deploy | Start new before stopping old; send traffic only when ready; stop politely (SIGTERM), finish the work, then exit | canary, blue-green |
| 8 | CPU and memory limits (**written**) | The pod restarts with "OOMKilled" | Request = seat you book; limit = most you may use; over memory, it can be killed; over CPU, it is slowed | QoS classes |
| **M3** | **Messaging** | | | |
| 9 | Queue or log? (**written**) | Two teams need the same order event | Queue: a job is done once, then gone; log: events stay and anyone can read again; jobs go to a queue, facts go to a log | brokers |
| 10 | Kafka: topic, partition, offset (**written**) | "Paid" is processed before "created" | A topic is split into partitions; order holds inside one partition; same key, same partition; the offset is your bookmark | replication, KRaft |
| 11 | Consumer groups and lag (**written, with simulator**) | You add 12 workers and 8 do nothing | In a group, one partition has one reader; extra readers wait; lag = newest minus your bookmark | rebalancing details |
| **M4** | **Shipping code** | | | |
| 12 | CI/CD with GitHub Actions (**written**) | It worked for you, and broke `main` | Push starts the robot; it tests on a clean machine; red stops, green ships; pin versions so every build is the same | cloud login (OIDC) |
| 13 | Change the database safely, short card (**written**) | You rename a column and live users get errors | Old and new code run together; add first; move over; remove last | links to the Backend lesson |

**Simulators:** lesson 7 (watch old and new pods swap; turn readiness off and see requests fail) and lesson 11 (drag the number of partitions and readers; see who sits idle and how lag grows).

**Commands:** Docker and Kubernetes can't run in the browser. Their output is labelled "Simulated output", and the practice is a tiny Python model of the rule. Docker is not installed on this laptop, so every command must be run once on a real Docker or test cluster before a lesson goes live.

## 5. YouTube videos

Checked on YouTube on 22 Dec 2026: each one exists, plays and can be embedded, and its title, channel and length are as shown. Picked from the description, chapters, length and views. **Transcripts did not load, so nobody has watched them yet.** Each must be watched before its lesson goes live.

| # | Main video | Length | Why this one | Spare |
|---|---|---|---|---|
| 1 | [TechWorld with Nana: Give Me 8 Minutes and Docker Will Finally Make Sense](https://www.youtube.com/watch?v=0spp_CRM3tQ) | 8 min | Chapters follow our order: why, image, isolation, image vs container | [LiveOverflow: How Docker Works](https://www.youtube.com/watch?v=-YnMr1lj4Z8) (13 min, deeper) |
| 2 | [Better Stack: Docker Image BEST Practices](https://www.youtube.com/watch?v=t779DVjCKCs) | 7 min | Shrinks one image step by step | [Depot: Multi-Stage Builds](https://www.youtube.com/watch?v=_Q9KSFUZH0c) (7 min) |
| 3 | [NetworkChuck: Docker Compose](https://www.youtube.com/watch?v=DM65_JyGxCo) | 16 min | Builds small, then bigger. From 2022, so check the syntax | [Programming with Mosh](https://www.youtube.com/watch?v=HG6yIjZapSA) (33 min) |
| 4 | [Geekific: Kubernetes Explained](https://www.youtube.com/watch?v=G3VmpYzqTMI) | 10 min | Starts with why Docker alone is not enough | [ByteByteGo: Kubernetes in 6 Minutes](https://www.youtube.com/watch?v=TlHvYWVUZyc) (architecture) |
| 5 | [The Coding Gopher: Kubernetes Services Explained](https://www.youtube.com/watch?v=BYZgA2BBt4s) | 6 min | Short, one topic | [TechWorld with Nana: Services](https://www.youtube.com/watch?v=T4Z7visMM4E) (24 min) |
| 6 | [Anton Putra: Liveness vs Readiness vs Startup](https://www.youtube.com/watch?v=fqfieWP1jY4) | 3 min | One chapter per check | [SKSecOps: Probes in 6 minutes](https://www.youtube.com/watch?v=rRaUdTQAeZY) |
| 7 | [DevOps & AI Toolkit: Graceful Shutdown](https://www.youtube.com/watch?v=eQPYsGrZW_E) | 14 min | Local, then Docker, then Kubernetes | [Techi Nik: Rolling Updates](https://www.youtube.com/watch?v=wWA9JgAvuqw) (9 min) |
| 8 | [Alta3 Research: CPU Limits & Requests](https://www.youtube.com/watch?v=2CrprvnzPXY) | 5 min | Uses a sandwich picture. Mostly CPU | [The Good Guy: Requests and Limits](https://www.youtube.com/watch?v=lKH1K5R3kqg) (13 min) |
| 9 | [Hello Interview: Kafka vs RabbitMQ](https://www.youtube.com/watch?v=1HOVtQ-_fcE) | 11 min | Shows how each one works; made for interviews | [LearnThatStack: Kafka, RabbitMQ, or SQS?](https://www.youtube.com/watch?v=uvgb6O6SRcE) (14 min) |
| 10 | [KodeKloud: Apache Kafka in 6 Mins](https://www.youtube.com/watch?v=5dmQxG-2pgQ) | 6 min | Follows one letter through the post | [codebasics: Kafka Simply Explained](https://www.youtube.com/watch?v=d-NJTcTvyhw) (20 min) |
| 11 | [Stephane Maarek: Consumer Groups Explained](https://www.youtube.com/watch?v=lAdG16KaHLs) | 5 min | One topic. From 2017, so check it is still right | [Confluent: What is a Kafka Consumer](https://www.youtube.com/watch?v=XgmJWoXQVvY) (5 min) |
| 12 | [TechWorld with Nana: CI/CD in 5 Minutes](https://www.youtube.com/watch?v=ddDJxFnv-qs) | 5 min | Follows one code change | [GitHub: How to use GitHub Actions](https://www.youtube.com/watch?v=BQrohJ3PT7I) (8 min, hands-on) |
| 13 | [Software Developer Diaries: Expand-Contract](https://www.youtube.com/watch?v=ONSCQWLD9d0) | 7 min | Only this pattern | [Web Dev Cody: Zero downtime migrations](https://www.youtube.com/watch?v=cw5K2O4AHJc) (7 min) |

**In the lesson:** the format already has a video link type. It shows as a "Watch next" card with the length, at the end, so people read first and then watch. No new code is needed. A lesson has 2 link slots: 1 video and 1 docs page. The spare is used if the main video is removed or turns out weak.

## 6. Facts checked in official docs (22 Dec 2026)

- **Docker:** an image never changes once built; containers of one image share its read-only files; a container's own writes go when it is deleted; a changed build step redoes the ones after it.
- **Compose:** services find each other by name on one network; `down` keeps named volumes and `down -v` removes them; Compose waits for a container to run, not to be ready. Postgres 18 images keep data under `/var/lib/postgresql`.
- **Kubernetes:** a pod gets 30 seconds to stop by default; the preStop hook runs first, then SIGTERM, then SIGKILL. Failed liveness restarts the container; failed readiness only stops traffic. Over the memory limit a container can be killed; over the CPU limit it is slowed.
- **Kafka 4.4:** events are not deleted after reading; order holds inside a partition; each partition has exactly one reader in a group; ZooKeeper mode is gone, so we don't teach it.

## 7. Build order

1. Owner reads the sample and says what confuses. Fix the style first.
2. M1 (lessons 2 and 3), then the owner reads again.
3. M2, M3, M4, one module at a time, with the owner's 7 rules on each.
4. When all are done: move the 4 old DevOps lessons over with `legacy_ids`, after a dry run and the owner's yes.

## Sources

- Our own lesson history: `git log content/dsa/m1-coding-round-basics/pattern-printing.lesson.yaml`; [DSA_EASY_LESSONS.md](./DSA_EASY_LESSONS.md)
- Julia Evans: [Patterns in confusing explanations](https://jvns.ca/blog/confusing-explanations/), [What even is a container](https://jvns.ca/blog/2016/10/10/what-even-is-a-container/)
- Docker docs: [What is a container?](https://docs.docker.com/get-started/docker-concepts/the-basics/what-is-a-container/), [Storage drivers](https://docs.docker.com/engine/storage/drivers/), [Build cache](https://docs.docker.com/build/cache/), [Multi-platform builds](https://docs.docker.com/build/building/multi-platform/)
- Kubernetes docs: [Pod Lifecycle](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/), [Termination of Pods](https://kubernetes.io/docs/concepts/workloads/pods/pod-termination/), [Resource Management](https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/)
- Kafka docs: [Introduction](https://kafka.apache.org/intro), [Design (4.4)](https://kafka.apache.org/44/design/design/), [Upgrading (4.4)](https://kafka.apache.org/44/getting-started/upgrade/)
- [Understanding GitHub Actions](https://docs.github.com/en/actions/get-started/understand-github-actions), [Parallel Change](https://martinfowler.com/bliki/ParallelChange.html)
- Learning research (search summaries only, papers not read in full): [Raspberry Pi Foundation on worked examples](https://static.raspberrypi.org/files/curriculum/quickreads/2-Pedagogy_Summary_Worked_Examples_V6_2023.pdf), [Fyfe and Nathan on concreteness fading](https://scholarworks.iu.edu/dspace/items/f1ea5994-0d9f-4215-abec-152a03149277), [2020 critical review](https://link.springer.com/article/10.1007/s10648-020-09581-7)
