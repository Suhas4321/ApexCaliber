# Sprint 3 — Computer Networking

> **Status (11 Dec 2026):** **content complete on `review/networks`, not merged.** 45 lessons in M0–M7, 4 simulators, migration (§ 9) done.
> - Every lesson passes `check_lessons`, `validate_curriculum` and `scripts/prose_check.py`; all VERIFY lines checked and removed.
> - Visuals: flow diagrams use 4 px outline nodes, 1 px edges and a packet-shaped marker; the four simulators are hairline grids or sequence diagrams.
> - Migration: W40/W41 archived, `network-foundations` removed, `legacy_ids` on 5 lessons; dry run on a copy of the real database moved no progress (there was none).
> - **Open:** owner review, then merge `review/networks` → `curriculum/sprint-3-networks` → `main`.
> **Track:** `networking` · **Citadel ID (kept):** `computer_networking`, display name **"Computer Networking"**.
> **Track rule:** no coding puzzles. Learning happens through simulators, flow diagrams, Command Scenario Cards (simulated output), numeric checks and interview decks, exactly as in OS.
> **Teaching method:** the 10-step arc, two depths and psychology rules of [01_GENAI.md § 2](./01_GENAI.md), as applied in [02_OS_AND_LINUX.md § 2](./02_OS_AND_LINUX.md). Step 7 is "**Backend engineer must know**".
> **Who writes what:** Claude researches, writes this blueprint and reviews every draft. The Antigravity worker drafts lessons from it ([03_NETWORKS_WORKER_BRIEF.md](./03_NETWORKS_WORKER_BRIEF.md)). Lesson text goes in `content/networking/`, never here.

**Guardrails (kept from the directive, enforced in review):**
- HTTP/2 removes **application-layer** head-of-line blocking by multiplexing streams over one TCP connection. **TCP-level** head-of-line blocking remains: one lost segment stalls every stream. HTTP/3 (QUIC over UDP) removes it because QUIC streams are independent.
- TLS 1.3 0-RTT data is **replayable**, so it is only for idempotent requests.
- VLANs and BGP/OSPF are single Tier C cards. Post-quantum TLS gets **one sentence at most**.

---

## 1. What the research says (10 Dec 2026)

**Who asks networking questions, and how.**
- **Backend and SRE rounds** ask by following a request: "what happens when you type a URL", "the site won't load, how do you debug it", DNS, TCP vs UDP, TLS, load balancers. A good answer walks the request path and names the first layer that breaks, rather than reciting the OSI model ([PracHub, Aug 2026](https://prachub.com/resources/networking-interview-questions-for-sre-and-backend-engineers-dns-tcp-tls-and-load-balancing), [Hyring 2026](https://hyring.com/jobseeker-toolkit/interview-questions/technical/computer-networks), [GoLinuxCloud](https://www.golinuxcloud.com/computer-networks-interview-questions/)).
- **Campus and service-company rounds** ask the classic list: OSI vs TCP/IP layers, IPv4 vs IPv6, subnetting and CIDR, NAT, DHCP, ARP, ICMP, TCP vs UDP and the three-way handshake, DNS, HTTP vs HTTPS, GET vs POST ([Naukri 2026](https://www.naukri.com/blog/networking-interview-questions-and-answers/), [InterviewBit](https://www.interviewbit.com/networking-interview-questions), [Masai, Dec 2026](https://www.masaischool.com/resources/computer-networks-interview-questions)).
- **Applied questions that keep appearing for backend roles** (from the same lists plus our own OS M8 experience):
  - "My API works on my laptop but not in Docker" (bound to 127.0.0.1, port not published);
  - "Lots of connections stuck in CLOSE_WAIT / TIME_WAIT";
  - "Why reuse an HTTP client / a connection pool?";
  - "A dependency got slow and our whole service hung" (no timeouts);
  - "We changed DNS an hour ago and some users still hit the old server" (TTL);
  - "SSE or WebSockets for streaming?" (and LLM token streaming);
  - "Our certificate expired and the site went down".

**Caveat.** These are prep sites, not hiring surveys. Lessons say "commonly asked", never "most asked".

**What the 7 Dec draft got right:** the topic list, the 4 Tier A picks, the HTTP/2 vs HTTP/3 guardrail, archiving the two puzzles.

**What it missed:**
- **No beginner on-ramp.** It started with LAN vs WAN and the OSI model before saying why a backend engineer should care.
- **No teaching method:** no analogies, stories, Command Cards, numeric checks, interview ladders or go-deeper links.
- **Missing backend topics:** timeouts and retries, `127.0.0.1` vs `0.0.0.0`, Docker port publishing, certificates expiring, DNS debugging, a "can't connect" debugging lesson, and an interview map.
- **Numbers:** campus rounds compute subnets and transfer times. The draft had no numeric practice.
- **A new dependency:** it proposed React Flow and Mermaid. Plain SVG and the existing `FlowDiagram` are enough (same decision as OS).

---

## 2. How lessons teach

Same arc, depths, levels, routes and psychology rules as OS. Additions for this track:

- **Follow the request.** Every lesson says where in the journey "browser → DNS → TCP → TLS → HTTP → proxy → app" it lives. The journey figure recurs, with the current hop highlighted.
- **Command Scenario Cards** (`ping`, `traceroute`, `dig`, `curl -v`, `ss`, `ip route`, `tcpdump`): situation, command, **simulated** output, "Look for". Always labelled simulated.
- **Numeric checks** where campus rounds compute: addresses in a CIDR block, usable hosts, transfer time = latency + size ÷ bandwidth, round trips before the first byte. The explanation shows the working.
- **Two interview flavours in the deck** where they differ: a theory card ("Name the TCP/IP layers") and a backend card ("Your API is reachable from the server but not from your laptop: what do you check?").

**Levels:** Beginner (understand it), Builder (job-ready), Advanced (stand out).
**Routes:** ★ fast track (23 lessons, about a week) · Builder route (all Beginner and Builder) · Full route.

---

## 3. Lesson plan, beginner to advanced

Columns: **Lvl** B = Beginner, J = Builder, A = Advanced. **Tier** A = flagship with a simulator; B = full arc; C = card. **Deeper** keys into § 7. ★ = fast track.

### M0 · Start here: how computers talk

| ID | Lesson | Lvl | Tier | Backend angle | Analogy | Visual | Deeper |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- |
| `net-m0-client-server` ★ | What happens when you open a website, in five plain steps: client, server, request, response | B | B | Every API you build is a server answering clients | Ordering at a café counter: you ask, the kitchen answers | Flow (browser → internet → server) | R1, R2 |
| `net-m0-layers` ★ | Layers: why networking is split into jobs (the 4 TCP/IP layers; OSI as shared vocabulary) | B | B | "Is it DNS, TCP, TLS or the app?" is layer thinking | The postal system: letter, envelope, sorting office, van | Flow (stack) | R2, R3 |
| `net-m0-packets` | Packets and encapsulation: headers inside headers | B | B | Why big responses are split, and what MTU means | Envelopes inside envelopes | Flow (nesting) | R3 |
| `net-m0-latency-bandwidth` ★ | Latency vs bandwidth vs throughput, and why distance costs | B | B | A chatty API with 20 round trips is slow across continents; numeric check | Motorway lanes (bandwidth) vs the distance to drive (latency) | Bars (round-trip time by distance) | R2 |

### M1 · Addresses: how a packet finds a machine

| ID | Lesson | Lvl | Tier | Backend angle | Analogy | Visual | Deeper |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- |
| `net-m1-ip-addresses` ★ | IP addresses: IPv4, IPv6, public vs private, `127.0.0.1` and `0.0.0.0` | B | B | An API bound to `127.0.0.1` inside Docker can't be reached from outside | A street address vs a flat number inside one building | Flow | R4 |
| `net-m1-cidr-subnets` ★ | CIDR and subnets: what `/24` means and how many addresses it holds | B | B | Sizing a cloud subnet (AWS keeps 5 addresses per subnet); numeric check | A postcode prefix: same prefix, same area | Code figure (bit split) | R4, R22 |
| `net-m1-mac-arp` | Local delivery: MAC addresses, switches and ARP | B | B | Rare in backend rounds, common in campus rounds | The name on a class register vs the school's address | Flow | R3 |
| `net-m1-routing` | Routers, routing tables and the default gateway | B | B | `ip route` on a server; why traffic leaves through one gateway | Signposts at each junction | Flow (hop by hop) | R3, R24 |
| `net-m1-nat` ★ | NAT: many private devices behind one public address; `docker run -p` | J | B | Why your laptop can't be reached from the internet; how Docker publishes a port | An office switchboard: one public number, extensions inside | Flow | R5 |
| `net-m1-dhcp` | DHCP: how a device gets its address (discover, offer, request, acknowledge) | B | C | — | — | Table | R3 |
| `net-m1-ping-traceroute` | `ping` and `traceroute`: ICMP and the TTL trick | J | B (Command Cards) | First check for "unreachable"; ICMP is often blocked, so silence proves nothing | A postcard that self-destructs after N post offices and reports where | Command Cards | R6 |
| `net-m1-bgp-ospf` | How networks route between companies: BGP vs OSPF | A | C | Some of the biggest outages are routing mistakes | — | — | R3 |
| `net-m1-vlans` | VLANs: several networks on one switch | A | C | — | — | — | R3 |

### M2 · Transport: ports, TCP and UDP

| ID | Lesson | Lvl | Tier | Backend angle | Analogy | Visual | Deeper |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- |
| `net-m2-ports-sockets` ★ | Ports and sockets: the 4-tuple; listening vs connected sockets | B | B | "Address already in use"; a socket is a file descriptor (OS M6) | A building address plus a flat number; one phone line per call | Flow | R7 |
| `net-m2-tcp-vs-udp` ★ | TCP vs UDP: a reliable stream vs fast datagrams, and when to pick which | B | B | DNS, video calls and QUIC use UDP; APIs and databases use TCP | Registered post vs shouting across a room | Side-by-side figure | R2, R7 |
| `net-m2-tcp-lifecycle` ★ | TCP's life: the 3-way handshake, teardown, `TIME_WAIT` and `CLOSE_WAIT` | J | **A** (TcpLifecycleSimulator) | Piles of `CLOSE_WAIT` mean your code never closes sockets | A phone call: "Hello?" / "Hi, hear me?" / "Yes", then two goodbyes | Simulator | R7, R8 |
| `net-m2-reliability` | Sequence numbers, ACKs and retransmission | J | B | Packet loss shows up as latency, not errors | Numbered pages sent with return receipts | Flow | R8 |
| `net-m2-flow-congestion` | Flow control vs congestion control: windows, slow start, CUBIC and BBR | J | B | A new connection starts slow; why long-distance transfers underuse bandwidth | "Slow down, my desk is full" vs a traffic jam on the road | Bars (window growth) | R2, R9 |
| `net-m2-connection-reuse` ★ | Keep-alive and connection pools: why opening a connection is expensive | J | B | Reuse one `httpx` client; database pools; a fresh TLS connection costs extra round trips | Keeping a phone line open instead of redialling | Bars (new vs reused) | R2 |
| `net-m2-timeouts` ★ | Timeouts, retries and backoff: connect vs read timeouts | J | B | Without a timeout, one slow dependency hangs the whole service; retry only idempotent requests | Hang up after N rings and call back later, not instantly | Flow | R10 |
| `net-m2-socket-options` | Socket options you'll meet: `SO_REUSEADDR`, `TCP_NODELAY`, the listen backlog | A | C | Restarting a server into "Address already in use"; Nagle delaying small writes | — | — | R8 |

### M3 · DNS: from a name to an address

| ID | Lesson | Lvl | Tier | Backend angle | Analogy | Visual | Deeper |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- |
| `net-m3-dns` ★ | DNS: how a name becomes an address (stub, recursive resolver, root, TLD, authoritative) | B | B | "It's always DNS": the first suspect in many outages | Asking a librarian, who checks the catalogue, which points to the shelf | Flow (moving dot) | R11, R12 |
| `net-m3-records` | Record types: A, AAAA, CNAME, MX, TXT, NS | B | C | Pointing a domain at your app; TXT records for verification | — | Table | R11 |
| `net-m3-ttl-caching` ★ | TTL and caching: why DNS changes take time to spread | J | B | Lower the TTL before a migration; "doesn't exist" answers are cached too | Numbers saved in your contacts that go stale | Flow (timeline) | R11 |
| `net-m3-dns-debugging` | When DNS breaks: `dig`, `/etc/resolv.conf` and the usual suspects | J | B (Command Cards) | `dig +trace`; a container using a different resolver than the host | — | Command Cards | R12, R13 |

### M4 · HTTP and APIs on the wire

| ID | Lesson | Lvl | Tier | Backend angle | Analogy | Visual | Deeper |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- |
| `net-m4-http-wire` ★ | HTTP on the wire: one request and one response, line by line | B | B | What `curl -v` shows. Status codes and REST semantics belong to the FastAPI track (`See also`) | A form letter: subject line, details, then the body | Code figure (raw HTTP) | R14 |
| `net-m4-http-versions` ★ | HTTP/1.1 vs HTTP/2 vs HTTP/3: head-of-line blocking at two layers | J | **A** (HolBlockingSimulator) | HTTP/2 helps many small requests but suffers on lossy mobile links; gRPC needs HTTP/2 | Supermarket checkouts: separate lanes vs one shared belt vs independent belts | Simulator | R14, R16 |
| `net-m4-realtime` ★ | Polling, long polling, SSE and WebSockets: pushing data to the client | J | B | LLM token streaming uses SSE (`See also` `genai-m4-ai-service-fastapi`); chat uses WebSockets | Checking the letterbox vs a doorbell vs an open phone line | Timeline figure | R17 |
| `net-m4-grpc-rest-graphql` | REST vs gRPC vs GraphQL: what each puts on the wire | J | B | gRPC between services, REST for public APIs | — | Code figure | R18 |
| `net-m4-curl-debugging` | Debug a request with `curl`: `-v`, the timing breakdown, headers | J | B (Command Cards) | `curl -w` splits a slow request into DNS, connect, TLS and first byte | — | Command Cards | R19 |

### M5 · TLS, and the whole journey

| ID | Lesson | Lvl | Tier | Backend angle | Analogy | Visual | Deeper |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- |
| `net-m5-tls` ★ | TLS 1.3: what it protects and how the 1-RTT handshake agrees on keys | J | **A** (TlsHandshakeStepper) | HTTPS everywhere; where TLS terminates (M6) | Agreeing a secret code in public, then whispering in it | Simulator | R25, R26 |
| `net-m5-certificates` ★ | Certificates and certificate authorities: the chain of trust, SNI, expiry | J | B | An expired certificate takes a site down; certificate lifetimes are shrinking (200 days now, 47 by 2029), so renewal must be automatic | A passport checked against the issuing country's list | Flow (chain) | R26, R27 |
| `net-m5-mtls-0rtt` | Mutual TLS and 0-RTT, and why 0-RTT can be replayed | A | C | Service-to-service auth; 0-RTT only for idempotent requests | — | — | R25 |
| `net-m5-type-a-url` ★ | What happens when you type a URL: the whole journey, hop by hop | J | **A** (UrlJourneySimulator) | The most common networking interview question; ties M0–M5 together | — (it's the capstone) | Simulator | R1, R2 |

### M6 · Traffic infrastructure and the cloud

| ID | Lesson | Lvl | Tier | Backend angle | Analogy | Visual | Deeper |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- |
| `net-m6-firewalls` | Firewalls: stateless vs stateful | B | C | Why replies get through a stateful firewall without their own rule | — | Table | R22 |
| `net-m6-proxies` ★ | Forward vs reverse proxy: Nginx in front of Uvicorn | J | B | TLS termination, `X-Forwarded-For`, body-size limits | A reception desk that forwards visitors to the right office | Flow | R20 |
| `net-m6-load-balancers` ★ | Load balancers: L4 vs L7, health checks, sticky sessions | J | B | A health check that lies keeps sending traffic to a broken instance; WebSockets need long-lived connections | A restaurant host seating guests across tables | Flow (moving dot) | R20 |
| `net-m6-cdn` | CDNs: edge caching, cache keys and invalidation | J | B | `Cache-Control` decides what the edge keeps | Local warehouses near customers | Flow | R21 |
| `net-m6-vpc-subnets` | Cloud networks: VPC, public vs private subnets, NAT gateway | J | B | The database lives in a private subnet. AWS terms, with "names differ on GCP and Azure" | An office building: public lobby, staff-only floors | Flow | R22 |
| `net-m6-security-groups` | Security groups vs network ACLs (stateful vs stateless) | J | C | — | — | Table | R22 |
| `net-m6-vpn` | VPNs: site-to-site and client | A | C | — | — | — | R22 |

### M7 · Debugging and getting hired

| ID | Lesson | Lvl | Tier | Backend angle | Analogy | Visual | Deeper |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- |
| `net-m7-cant-connect` ★ | "It won't connect": a layer-by-layer method (DNS → TCP → TLS → HTTP) | J | B (Command Cards) | The live-debugging round; mirrors OS `os-m8-slow-server-first-minute` | A doctor's checklist, one system at a time | Flow + Command Cards | R13, R19 |
| `net-m7-packet-capture` | Seeing packets: `tcpdump` and Wireshark basics | A | C | — | — | Command Card | R23 |
| `net-m7-interview-map` ★ | The networking interview map: theory vs backend rounds, the 15 recurring questions, the answer shape | J | B | Each question links to its lesson | — | Flow | R1 |
| `net-m7-numericals` | Numeric practice: subnets, transfer time, round trips before the first byte | J | B | Campus rounds | — | Code tables | R4, R2 |

**Totals:** 45 lessons.
- **By tier:** Tier A 4, Tier B 31, Tier C 10.
- **By level:** Beginner 15, Builder 24, Advanced 6.
- **Fast track:** 23 lessons (★).

---

## 4. Order and prerequisites

Modules run M0 → M7. Inside a module, lessons run in table order. Key prerequisites:

- `net-m0-client-server` → `net-m0-layers` → `net-m0-packets`; `net-m0-client-server` → `net-m0-latency-bandwidth`.
- `net-m0-layers` → `net-m1-ip-addresses` → `net-m1-cidr-subnets` → `net-m1-routing` → `net-m1-ping-traceroute`.
- `net-m1-ip-addresses` → `net-m1-nat`; `net-m1-ip-addresses` + `net-m0-packets` → `net-m1-mac-arp`.
- `net-m1-ip-addresses` + `os-m6-file-descriptors` → `net-m2-ports-sockets` → `net-m2-tcp-vs-udp` → `net-m2-tcp-lifecycle` → `net-m2-reliability` → `net-m2-flow-congestion`.
- `net-m2-tcp-lifecycle` + `net-m0-latency-bandwidth` → `net-m2-connection-reuse`; `net-m2-tcp-lifecycle` → `net-m2-timeouts`.
- `net-m2-tcp-vs-udp` → `net-m3-dns` → `net-m3-ttl-caching` → `net-m3-dns-debugging`.
- `net-m2-tcp-lifecycle` → `net-m4-http-wire` → `net-m4-http-versions` (+ `net-m2-reliability`) → `net-m4-realtime`, `net-m4-grpc-rest-graphql`.
- `net-m4-http-wire` → `net-m5-tls` → `net-m5-certificates`; `net-m3-dns` + `net-m4-http-wire` + `net-m5-tls` → `net-m5-type-a-url`.
- `net-m4-http-wire` → `net-m6-proxies` → `net-m6-load-balancers`, `net-m6-cdn`; `net-m1-cidr-subnets` + `net-m1-nat` → `net-m6-vpc-subnets`.
- `net-m5-type-a-url` + `net-m4-curl-debugging` → `net-m7-cant-connect`; `net-m2-tcp-lifecycle` + `net-m7-cant-connect` → `net-m7-packet-capture`; `net-m5-type-a-url` + `net-m7-cant-connect` → `net-m7-interview-map`; `net-m1-cidr-subnets` + `net-m0-latency-bandwidth` + `net-m5-type-a-url` → `net-m7-numericals`.
- Added while drafting (11 Dec): `net-m4-http-wire` → `net-m4-curl-debugging`; `net-m5-tls` + `net-m5-certificates` → `net-m5-mtls-0rtt`; `net-m1-ip-addresses` → `net-m6-firewalls`; `net-m6-firewalls` + `net-m6-vpc-subnets` → `net-m6-security-groups`; `net-m6-vpc-subnets` → `net-m6-vpn`.

The fast track is a valid path on its own: each ★ lesson's prerequisites are ★, or the lesson's intro says "skim X first". Only two ★ lessons have a non-★ prerequisite: `net-m4-http-versions` (skim `net-m2-reliability`) and `net-m7-cant-connect` (skim `net-m4-curl-debugging`).

**Cross-track:**
- OS comes before Networking, so lessons may require OS lessons: `os-m6-file-descriptors` (sockets are file descriptors), `os-m6-io-models-epoll` (`See also` from `net-m2-ports-sockets`), `os-m8-process-tools` (`ss`, `lsof`).
- GenAI only as `See also` (`genai-m4-ai-service-fastapi` for streaming).
- Later tracks build on these: DBMS connection pools → `net-m2-connection-reuse`; FastAPI (`backend-http` and its successors) → `net-m0-client-server`; System Design (scale trade-offs of load balancers and CDNs) → `net-m6-load-balancers`, `net-m6-cdn`.

---

## 5. Practice

No coding puzzles. Practice is:
- the 4 Tier A simulators;
- numeric checks in lessons, plus `net-m7-numericals`;
- Command Scenario Cards in M1, M3, M4 and M7.

The two old puzzles are archived (§ 9).

---

## 6. Interactives

All four follow the OS simulators: logic in a `.ts` file with a `frontend/tests/*.test.mjs` test, an SVG view with `cv-sim … data-zone="night"`, runtime palette, one green accent, no violet, keyboard-operable, no colour-only state, nothing looping under reduced motion. No new dependency.

- **TcpLifecycleSimulator** (`net-m2-tcp-lifecycle`):
  - Client and server with state badges (`LISTEN`, `SYN_SENT`, `SYN_RECEIVED`, `ESTABLISHED`, `FIN_WAIT_1`, `FIN_WAIT_2`, `CLOSE_WAIT`, `LAST_ACK`, `TIME_WAIT`, `CLOSED`). The learner sends each segment by hand; arrows show SYN, SYN-ACK, ACK, FIN.
  - A toggle "server code never calls `close()`".
  - *Predict:* "The server never closes: which state piles up, and on which side?" → `CLOSE_WAIT`, on the server.
  - Test: the transition table matches RFC 9293 for the normal open, the normal close, and the never-closes case.
- **HolBlockingSimulator** (`net-m4-http-versions`):
  - Three lanes load the same 3 resources: HTTP/1.1 (separate connections), HTTP/2 (one TCP connection, 3 streams) and HTTP/3 (QUIC, 3 independent streams). The learner drops one packet of stream 1.
  - Shows when each resource completes, in round trips.
  - *Predict:* "HTTP/2: do streams 2 and 3 keep arriving?" → no, TCP holds everything after the gap until the retransmit. In HTTP/3 they do.
  - Honesty note on screen: separate HTTP/1.1 connections also isolate loss, but each costs its own handshake, and browsers cap them per host.
  - Test: completion times per lane for "no loss" and "one loss on stream 1".
- **TlsHandshakeStepper** (`net-m5-tls`):
  - Steps through ClientHello (with key share) → ServerHello (key share) → both sides derive keys → encrypted certificate, CertificateVerify, Finished → application data. A panel shows which keys each side knows at each step.
  - Toggles: mutual TLS (client certificate added), 0-RTT on resumption (early data marked "can be replayed").
  - *Predict:* "When can the server first read encrypted application data from a new client?" → after one round trip; with 0-RTT, in the first flight, at the cost of replay risk.
  - Test: step lists and round-trip counts for full, mutual TLS and 0-RTT handshakes.
- **UrlJourneySimulator** (`net-m5-type-a-url`):
  - The hops of a first visit: DNS lookup, TCP handshake, TLS handshake, HTTP request, reverse proxy, app, response. Each hop costs round trips; a bar shows time to first byte for a chosen round-trip time (20 ms nearby, 150 ms across the world, labelled "illustrative").
  - Toggles: "second visit 30 s later" (DNS cached, connection reused), "HTTP/3" (QUIC combines the transport and TLS handshakes).
  - *Predict:* "On the second visit, which hops are skipped?" → DNS and both handshakes.
  - Test: round-trip counts for first visit, second visit and HTTP/3 first visit.

Flow figures with a moving dot (`motion: dot`) are used for data paths (DNS resolution, load balancing). Everything else is static.

---

## 7. Go-deeper resources (links checked 10 Dec 2026)

Every URL below returned HTTP 200 to a script on 10 Dec 2026, except where noted. The YouTube title and length were confirmed through YouTube itself. Re-check before shipping.

| Key | Resource | Kind | Level | Notes |
| :--- | :--- | :--- | :--- | :--- |
| R1 | [alex/what-happens-when](https://github.com/alex/what-happens-when) | article | Builder | The classic long-form answer; very detailed |
| R2 | [Ilya Grigorik, *High Performance Browser Networking*](https://hpbn.co/) (free online) | book | Builder | Latency, TCP, TLS, HTTP/2. Written 2013 with later updates: check dates on HTTP/2 and HTTP/3 details |
| R3 | [Kurose & Ross, lecture videos and slides](https://gaia.cs.umass.edu/kurose_ross/lectures.php) | course | Beginner | The standard textbook's own lectures |
| R4 | [RFC 4632 (CIDR)](https://www.rfc-editor.org/rfc/rfc4632) and [RFC 1918 (private addresses)](https://www.rfc-editor.org/rfc/rfc1918) | docs | Builder | |
| R5 | [RFC 3022 (traditional NAT)](https://www.rfc-editor.org/rfc/rfc3022) | docs | Advanced | |
| R6 | [RFC 792 (ICMP)](https://www.rfc-editor.org/rfc/rfc792) | docs | Advanced | |
| R7 | [Beej's Guide to Network Programming](https://beej.us/guide/bgnet/) | book | Builder | Sockets from the programmer's side |
| R8 | [RFC 9293 (TCP)](https://www.rfc-editor.org/rfc/rfc9293) and [`tcp(7)`](https://man7.org/linux/man-pages/man7/tcp.7.html) | docs | Advanced | |
| R9 | [RFC 9438 (CUBIC)](https://www.rfc-editor.org/rfc/rfc9438) | docs | Advanced | |
| R10 | [AWS Builders' Library, "Timeouts, retries and backoff with jitter"](https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/) | article | Builder | |
| R11 | [How DNS works (comic)](https://howdns.works/), [RFC 1034](https://www.rfc-editor.org/rfc/rfc1034) / [RFC 1035](https://www.rfc-editor.org/rfc/rfc1035), [RFC 2308 (negative caching)](https://www.rfc-editor.org/rfc/rfc2308) | article, docs | Beginner → Advanced | |
| R12 | [Julia Evans, "Implement DNS in a weekend"](https://implement-dns.wizardzines.com/) | article | Builder | |
| R13 | [`ss(8)`](https://man7.org/linux/man-pages/man8/ss.8.html), [BIND 9 manual pages (`dig`)](https://bind9.readthedocs.io/en/latest/manpages.html) | docs | Builder | |
| R14 | [MDN, An overview of HTTP](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Overview), [RFC 9110 (HTTP semantics)](https://www.rfc-editor.org/rfc/rfc9110) | article, docs | Beginner | |
| R16 | [RFC 9113 (HTTP/2)](https://www.rfc-editor.org/rfc/rfc9113), [RFC 9000 (QUIC)](https://www.rfc-editor.org/rfc/rfc9000), [RFC 9114 (HTTP/3)](https://www.rfc-editor.org/rfc/rfc9114) | docs | Advanced | |
| R17 | [MDN, Server-sent events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events), [MDN, WebSockets API](https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API), [RFC 6455](https://www.rfc-editor.org/rfc/rfc6455) | docs | Builder | |
| R18 | [gRPC core concepts](https://grpc.io/docs/what-is-grpc/core-concepts/) | docs | Builder | |
| R19 | [`curl` manual](https://curl.se/docs/manpage.html) | docs | Builder | `-v`, `-w` timing variables |
| R20 | [Nginx `ngx_http_proxy_module`](https://nginx.org/en/docs/http/ngx_http_proxy_module.html) | docs | Builder | |
| R21 | [MDN, HTTP caching](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Caching), [RFC 9111](https://www.rfc-editor.org/rfc/rfc9111) | docs | Builder | |
| R22 | [AWS VPC: how it works](https://docs.aws.amazon.com/vpc/latest/userguide/how-it-works.html), [subnet sizing](https://docs.aws.amazon.com/vpc/latest/userguide/subnet-sizing.html), [network ACLs](https://docs.aws.amazon.com/vpc/latest/userguide/vpc-network-acls.html) | docs | Builder | |
| R23 | [`tcpdump(1)`](https://www.tcpdump.org/manpages/tcpdump.1.html) | docs | Advanced | |
| R24 | [`ip-route(8)`](https://man7.org/linux/man-pages/man8/ip-route.8.html) | docs | Builder | |
| R25 | [RFC 8446 (TLS 1.3)](https://www.rfc-editor.org/rfc/rfc8446), [RFC 10024 (post-quantum hybrid key exchange, Aug 2026)](https://www.rfc-editor.org/rfc/rfc10024) | docs | Advanced | |
| R26 | [Let's Encrypt FAQ](https://letsencrypt.org/docs/faq/) | docs | Beginner | |
| R27 | [CA/Browser Forum Baseline Requirements](https://cabforum.org/working-groups/server/baseline-requirements/requirements/) | docs | Advanced | Source for the lifetime schedule |
| R28 | [freeCodeCamp, "Computer Networking Fundamentals Course"](https://www.youtube.com/watch?v=fQbBPa0ADvs) | video | Beginner | 12 h 18 min; optional. Over the schema's 600-minute resource cap, so cite one chapter of it, not the whole course |

Not used: Cloudflare's Learning Center pages answer HTTP 403 to scripts, so they couldn't be checked automatically. Check them in a browser before citing any.

---

## 8. Fact-check list (verify while authoring)

Checked 10 Dec 2026 unless marked "verify".

| Claim | Source | Notes |
| :--- | :--- | :--- |
| `/n` leaves `32 − n` host bits: `/24` = 256 addresses, `/28` = 16 | RFC 4632 | Classic networks reserve the network and broadcast addresses (254 usable in a `/24`) |
| AWS reserves 5 addresses in every subnet (first 4 and the last); a `/28` leaves 11 usable; subnets range from `/28` to `/16` | R22 (subnet sizing) | Say "on AWS"; other clouds differ |
| Private IPv4 ranges: `10/8`, `172.16/12`, `192.168/16` | RFC 1918 | |
| TCP states and transitions; `TIME_WAIT` is held by the side that closes first, for 2 × MSL | RFC 9293 | Linux holds `TIME_WAIT` for 60 s (`TCP_TIMEWAIT_LEN` in [include/net/tcp.h](https://github.com/torvalds/linux/blob/master/include/net/tcp.h), checked 10 Dec 2026) |
| `CLOSE_WAIT` = the peer sent FIN and the local application hasn't closed yet | RFC 9293 | |
| HTTP/2 multiplexes streams over one TCP connection; TCP head-of-line blocking remains | RFC 9113 | Guardrail |
| QUIC runs over UDP, streams are independent, TLS 1.3 is built in | RFC 9000, RFC 9001 | |
| TLS 1.3 full handshake is 1 round trip; 0-RTT early data can be replayed | RFC 8446 § 2.3, § 8, Appendix E.5 | |
| Post-quantum hybrid key exchange for TLS 1.3 (`X25519MLKEM768` and others) is defined in RFC 10024, August 2026 | R25 | **One sentence at most** |
| Public TLS certificate maximum lifetime: 200 days from 15 Mar 2026, 100 days from 15 Mar 2027, 47 days from 15 Mar 2029 (CA/B Forum ballot SC-081) | R27; [Sectigo](https://www.sectigo.com/blog/200-day-ssl-certificate-expiration-risk), [DigiCert](https://www.digicert.com/blog/tls-certificate-lifetimes-will-officially-reduce-to-47-days) | `as_of: 2026-12` |
| SNI lets one IP serve many certificates | RFC 6066 § 3 | |
| DNS: recursive resolution, TTL, negative caching | RFC 1034/1035, RFC 2308 | |
| `traceroute` works by sending packets with increasing TTL and reading ICMP "time exceeded" replies | RFC 792; `traceroute(8)` | |
| DHCP's four messages: Discover, Offer, Request, Acknowledge | RFC 2131 | |
| Linux's default congestion control is CUBIC; BBR exists and is used by some large services | RFC 9438; kernel docs | Don't overclaim BBR adoption |
| Light in fibre travels at about two-thirds of its speed in a vacuum (about 200,000 km/s) | R2 | Use for the latency numeric check |
| Linux's default ephemeral port range is 32768–60999 (`ip_local_port_range`) | [ip-sysctl docs](https://docs.kernel.org/networking/ip-sysctl.html) | Checked 10 Dec 2026 |
| gRPC runs over HTTP/2 | R18 | |
| Security groups are stateful; network ACLs are stateless | R22 | |

---

## 9. Migration (old content → new IDs)

Data checked 10 Dec 2026: **no** progress, submission, draft or note row on either networking question, and **no** progress on any `net-*` lesson. Re-check with `scripts/migrate_lesson_aliases.py` before merging.

### 9.1 Questions and worlds

| old_id | Action | Reason |
| :--- | :--- | :--- |
| `dns-recursive-resolver` (W40) | archive (set W40 `status: archived`) | Directive: artificial state-machine puzzle. Replaced by `net-m3-dns` |
| `tcp-three-way-handshake` (W41) | archive (W41) | Replaced by the TcpLifecycleSimulator |

The Networking citadel becomes **lessons-only**, like OS. Same mechanism as OS: world status, no rows deleted.

### 9.2 Concept lessons → new IDs (by `legacy_ids`, as in OS)

| old_id | new_id |
| :--- | :--- |
| `net-client-server` | `net-m0-client-server` (the on-ramp keeps Backend's `backend-http` prerequisite beginner-friendly) |
| `net-address-port` | `net-m2-ports-sockets` |
| `net-dns` | `net-m3-dns` |
| `net-transport` | `net-m2-tcp-vs-udp` |
| `net-handshake` | `net-m2-tcp-lifecycle` |

Done early (10 Dec): the old module `network-foundations` moved to position 9, so the new M0–M7 take positions 1–8. At migration, `network-foundations` leaves `learning_paths.yaml`. Its links are rewritten: `backend-http → net-m0-client-server`, and the two archived questions' practice locks point at the new lessons. The startup sync then removes the old rows (OS mechanism, `retire_aliased_lessons`). Tests in `backend/tests/test_learning_paths.py` that name `net-*` lessons are updated in the same commit.

---

## 10. Definition of Done

- Every Tier A and B lesson follows the arc, has at least 1 checked resource and an interview ladder with a follow-up.
- Numeric checks show their working. Command Cards say "simulated output".
- `as_of: 2026-12` on the HTTP/3, QUIC, TLS, certificate-lifetime and post-quantum statements.
- Both old questions archived; old lesson URLs open their replacement; the track page counts 45 lessons.
- The four simulators have logic tests and are browser-checked at 1440 px and 390 px, with reduced motion and a clean console.
- Build order: one module per commit, M0 → M7. Each worker commit is reviewed by Claude before it is merged into `curriculum/sprint-3-networks`.

---

## 11. Who builds what

| Work | Owner |
| :--- | :--- |
| Research, this blueprint, fact-check list, resource links | Claude |
| Lesson YAML drafts, module by module, from the rows above | Antigravity worker ([brief](./03_NETWORKS_WORKER_BRIEF.md)) |
| Simulator logic + test, from § 6 | Antigravity worker drafts; Claude reviews |
| Fact and link verification of every draft, browser checks, fixes, merges | Claude |
| Migration (§ 9), tests, MASTER_PLAN | Claude |

---

## 12. Owner decisions (10 Dec 2026)

Approved with the recommended answer to each question below. Q5 changed: instead of an M0-only pilot, Claude writes M0 and the worker writes M1 at the same time, and M1 is the quality check before M2–M7 are handed out.


1. **Size:** 45 lessons with a 23-lesson fast track. OK, or trim the Advanced cards (6)?
2. **Tier A picks:** TCP lifecycle, HTTP versions, TLS handshake, URL journey. OK?
3. **Old `net-client-server`:** map it to the new beginner on-ramp `net-m0-client-server` (recommended), or to the URL-journey capstone?
4. **Cloud vocabulary in M6:** AWS terms with a "names differ on GCP and Azure" note (recommended), or cloud-neutral?
5. **Pilot:** let the worker draft **M0 only** first, so we can judge its quality before handing it M1–M7 (recommended)?
