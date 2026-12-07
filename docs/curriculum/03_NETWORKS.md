# Sprint 3 — Computer Networking

> **Status:** blueprint drafted (7 Dec 2026). **STOP: needs owner approval.**
> **Track:** `networking` · **Citadel ID (kept):** `computer_networking` → display name **"Computer Networking"**.
> **Replaces** the thin 7-item track (5 lessons + 2 puzzle questions) and the artificial DNS/TCP state-machine puzzles.

**Guardrails (from the directive, enforced in review):**
- HTTP/2 solves **application-layer** head-of-line blocking through multiplexing over a single TCP connection. **TCP-level** HoL blocking remains: one lost segment stalls every stream. HTTP/3 (QUIC over UDP) solves **transport-layer** HoL because streams are independent at the transport.
- TLS 1.3 0-RTT data is **replayable**. Teach that it's only for idempotent requests.
- VLANs and BGP/OSPF are single Tier C cards. Post-quantum TLS gets **one sentence at most**.

---

## 1. Module & lesson plan

| Module | Lesson ID | Concept | Tier | Prereqs |
| :--- | :--- | :--- | :---: | :--- |
| **M1 How Data Moves** | `net-m1-lan-wan` | LAN vs WAN; what "the internet" physically is | C | — |
| | `net-m1-switch-vs-router` | Switch vs router; MAC vs IP (local delivery vs routing) | B | `net-m1-lan-wan` |
| | `net-m1-layers` | OSI vs TCP/IP models (what each layer adds) | B | `net-m1-switch-vs-router` |
| | `net-m1-encapsulation` | Encapsulation (headers inside headers) | B | `net-m1-layers` |
| | `net-m1-bandwidth-latency` | Bandwidth vs latency vs throughput | B | `net-m1-lan-wan` |
| | `net-m1-vlans` | VLANs (1 card) | C | `net-m1-switch-vs-router` |
| **M2 Addressing & Local Networks** | `net-m2-ip-addresses` | IPv4 / IPv6; public vs private | B | `net-m1-layers` |
| | `net-m2-cidr` | CIDR intuition (`/24` = how many hosts) | B | `net-m2-ip-addresses` |
| | `net-m2-nat` | NAT (many private → one public; port mapping) | B | `net-m2-ip-addresses` |
| | `net-m2-arp` | ARP (IP → MAC on the local link) | B | `net-m1-switch-vs-router`, `net-m2-ip-addresses` |
| | `net-m2-dhcp` | DHCP (DORA) | B | `net-m2-ip-addresses` |
| | `net-m2-routing-tables` | Routing tables; default gateway | B | `net-m2-cidr` |
| | `net-m2-bgp-ospf` | BGP vs OSPF (1 card) | C | `net-m2-routing-tables` |
| | `net-m2-icmp` | ICMP; `ping` and `traceroute` (TTL trick) | B (Command Cards) | `net-m2-routing-tables` |
| **M3 Transport & Ports** | `net-m3-ports-sockets` | Ports & sockets (4-tuple) | B | `net-m2-nat` |
| | `net-m3-tcp-vs-udp` | TCP vs UDP | B | `net-m3-ports-sockets` |
| | `net-m3-tcp-lifecycle` | 3-way handshake, 4-way teardown, `TIME_WAIT` / `CLOSE_WAIT` | **A** (**TcpLifecycleSimulator**) | `net-m3-tcp-vs-udp` |
| | `net-m3-keepalive-reuse` | Keep-alive & connection reuse/pooling | B | `net-m3-tcp-lifecycle` |
| | `net-m3-reliability` | ACKs, retransmission, sequence numbers | B | `net-m3-tcp-lifecycle` |
| | `net-m3-flow-vs-congestion` | Flow control vs congestion control | B | `net-m3-reliability` |
| **M4 Web & API Protocols** | `net-m4-type-a-url` | What happens when you type a URL (end to end) | **A** (**UrlJourneyFlow**, `@xyflow/react`) | `net-m3-tcp-lifecycle` |
| | `net-m4-dns` | DNS hierarchy, record types, TTL & caching | B | `net-m2-ip-addresses` |
| | `net-m4-http-versions` | HTTP/1.1 vs 2 vs 3 + TCP-vs-QUIC packet-loss simulator | **A** (**HolBlockingSimulator**) | `net-m3-reliability`, `net-m4-type-a-url` |
| | `net-m4-sse-websockets` | SSE vs WebSockets vs long polling | B | `net-m4-http-versions` |
| | `net-m4-grpc-rest-graphql` | gRPC vs REST vs GraphQL | B | `net-m4-http-versions` |
| | `net-m4-debugging-tools` | `curl -v`, `dig`, `ss`, `tcpdump`, `ssh` | B (Command Cards) | `net-m4-dns`, `net-m3-tcp-lifecycle` |
| **M5 Security & Traffic Infra** | `net-m5-tls13` | TLS 1.3 handshake: asymmetric → symmetric, CA/certificates, SNI, mTLS, 0-RTT caveat | **A** (Mermaid sequence + **TlsHandshakeStepper**) | `net-m4-type-a-url` |
| | `net-m5-firewalls` | Stateless vs stateful firewalls | B | `net-m3-ports-sockets` |
| | `net-m5-proxies` | Forward vs reverse proxy | B | `net-m4-http-versions` |
| | `net-m5-load-balancers` | L4 vs L7 load balancing (mechanics; scale trade-offs → System Design) | B | `net-m5-proxies` |
| | `net-m5-cdn` | CDN: edge caching, cache keys, invalidation | B | `net-m5-proxies`, `net-m4-dns` |
| **M6 Cloud & Real-Time** | `net-m6-vpc-subnets` | VPC; public vs private subnets | B | `net-m2-cidr`, `net-m2-routing-tables` |
| | `net-m6-nat-gateway` | NAT gateways | C | `net-m6-vpc-subnets`, `net-m2-nat` |
| | `net-m6-security-groups` | Security groups vs network ACLs | C | `net-m5-firewalls`, `net-m6-vpc-subnets` |
| | `net-m6-vpn` | VPNs (site-to-site, client) | C | `net-m5-tls13` |

**Proposed Tier A (4):** `net-m3-tcp-lifecycle`, `net-m4-type-a-url`, `net-m4-http-versions`, `net-m5-tls13`.

### Visual intent

- **UrlJourneyFlow:** React Flow nodes Browser → OS stub resolver → recursive resolver → root/TLD/authoritative → TCP/QUIC connect → TLS → HTTP request → reverse proxy/LB → app → response. Packets move along custom `<animateMotion>` edges; each hop has a label and icon. *Predict:* "Second visit 30 s later: which hops are skipped?" (DNS cache, connection reuse). Reduced motion: numbered static steps.
- **HolBlockingSimulator:** three lanes, all loading 3 resources: HTTP/1.1 (6 parallel connections, or 1 if pipelined), HTTP/2 (1 TCP connection, 3 streams), HTTP/3 (QUIC, 3 independent streams). The learner drops one packet of stream 1. *Predict:* "In HTTP/2, do streams 2 and 3 keep rendering?" → no (TCP delivers in order). In HTTP/3 they do.
- **TcpLifecycleSimulator:** two endpoints with state badges (`LISTEN`, `SYN_SENT`, `ESTABLISHED`, `FIN_WAIT_1/2`, `CLOSE_WAIT`, `LAST_ACK`, `TIME_WAIT`). *Predict:* "Server code never calls `close()`; which state piles up?" → `CLOSE_WAIT` on the server.
- **TlsHandshakeStepper:** 1-RTT handshake in a Mermaid sequence plus a stepper that shows which keys exist at each step; mTLS toggle; 0-RTT toggle with replay warning.

---

## 2. Migration Table (real data, 7 Dec 2026)

Progress check: **no progress rows** on either networking question or on any `net-*` lesson in the local DB.

### 2.1 Questions & worlds

| old_id | title | action | reason |
| :--- | :--- | :--- | :--- |
| `dns-recursive-resolver` (W40) | Recursive DNS Resolver with Hierarchical TTL Caching | **archive** | Directive: artificial state-machine puzzle. Replaced by `net-m4-dns` + UrlJourneyFlow. The existing `DnsResolutionMotionGraphic.tsx` may be reused as a reference |
| `tcp-three-way-handshake` (W41) | TCP 3-Way Handshake Connection State Machine | **archive** | Directive. Replaced by TcpLifecycleSimulator; `TcpHandshakeMotionGraphic.tsx` is a reference |
| W40 `dns-resolution` | DNS & Domain Resolution | archive | Empty |
| W41 `tcp-handshake` | TCP 3-Way Handshake & Sockets | archive | Empty |

The Networking citadel becomes **lessons-only**; `tiers/edges` become empty (same UI note as OS).

### 2.2 Concept lessons (all 5)

| old_id | title | action | reason |
| :--- | :--- | :--- | :--- |
| `net-client-server` | What happens when you open a website? | migrate → `net-m4-type-a-url` | Same concept, upgraded to Tier A. **Cross-track:** `backend-http` requires it; the alias keeps the edge valid (Backend is after Networking) |
| `net-address-port` | What are an IP address and a port? | migrate → `net-m3-ports-sockets` | Address half → `net-m2-ip-addresses` (new) |
| `net-dns` | How does a name lead to a server address? | migrate → `net-m4-dns` | Same concept |
| `net-transport` | How does information cross the network? | migrate → `net-m3-tcp-vs-udp` | Its "HTTP/3 exception" paragraph moves to `net-m4-http-versions` |
| `net-handshake` | How does a TCP connection begin? | migrate → `net-m3-tcp-lifecycle` | Upgraded to Tier A |

Module `network-foundations` is archived after migration.

> **Ordering note:** `net-m4-type-a-url` is an end-to-end lesson that needs M2/M3 first, but the legacy `net-client-server` was a *first* lesson. Add a small **Tier C on-ramp card** `net-m1-client-server-basics` (prereqs: none) so beginners still have an entry point, and alias `net-client-server → net-m1-client-server-basics` instead if the owner prefers (Q2). Either way the Backend prereq stays valid.

---

## 3. Concept ownership (this track)

Owns: `osi-tcpip`, `ip-addressing`, `cidr`, `nat`, `arp`, `dhcp`, `routing`, `icmp`, `ports-sockets`, `tcp-udp`, `tcp-lifecycle`, `congestion-control`, `dns`, `http-versions`, `sse-websockets-long-polling`, `grpc-rest-graphql`, `cli-net-tools`, `tls-handshake`, `firewalls`, `load-balancer-reverse-proxy-cdn` (mechanics), `vpc`.
`See also` from elsewhere: FastAPI (REST semantics, status codes, idempotency, CORS); System Design (LB/CDN scale trade-offs); OS (sockets as IPC, `epoll`).

---

## 4. Definition of Done

Sprint 0 gates, plus: 4 Tier A lessons with predict checkpoints · UrlJourneyFlow and HolBlockingSimulator use `<animateMotion>` edges with reduced-motion stepped fallbacks · no color-only state in any packet view · `as_of: 2026-12` on HTTP/3, QUIC, TLS, and PQ statements · W40/W41 and the 2 questions archived with redirects · browser checks at 1440/390.

---

## 5. Sources & fact-check list

| Claim | Source | Notes / as of Dec 2026 |
| :--- | :--- | :--- |
| TCP state machine, `TIME_WAIT` = 2×MSL on the active closer | RFC 9293 | `CLOSE_WAIT` = peer sent FIN, local app hasn't closed |
| HTTP/2 multiplexing; TCP HoL persists | RFC 9113 (+ RFC 9110 semantics) | Guardrail above |
| QUIC streams independent; runs over UDP; integrates TLS 1.3 | RFC 9000, RFC 9001 | |
| HTTP/3 over QUIC | RFC 9114 | |
| TLS 1.3: 1-RTT handshake, 0-RTT replay risk | RFC 8446 (§ 2.3, § 8, Appendix E.5) | |
| SNI | RFC 6066 § 3 | |
| Post-quantum hybrid key exchange | RFC 10024 (Aug 2026) defines `X25519MLKEM768` and related hybrids for TLS 1.3 | **One sentence max:** "Modern browsers and servers increasingly add a post-quantum hybrid key exchange (e.g. X25519MLKEM768) inside the same TLS 1.3 handshake." Verify the RFC number against rfc-editor.org when authoring |
| DHCP DORA | RFC 2131 | |
| CIDR | RFC 4632 | |
| NAT | RFC 3022 (traditional NAT) | |
| ARP | RFC 826 | |
| ICMP; `traceroute` uses TTL expiry | RFC 792; `traceroute(8)` | |
| DNS hierarchy, records, TTL | RFC 1034/1035 (+ RFC 2308 negative caching) | |
| Congestion control: CUBIC (Linux default), BBR exists | RFC 9438 (CUBIC); kernel docs | Don't overclaim BBR adoption |
| WebSockets; SSE | RFC 6455; WHATWG HTML spec (server-sent events) | |
| gRPC uses HTTP/2 | grpc.io docs | |
| VPC, subnets, NAT gateway, security groups vs NACLs | AWS VPC documentation (pick one cloud's terms, say so) | Note that terms differ by cloud |

---

## 6. Open questions

1. Approve the 4 Tier A picks?
2. Map legacy `net-client-server` → `net-m4-type-a-url` (Tier A) or → a new on-ramp card `net-m1-client-server-basics`?
3. Cloud vocabulary for M6: AWS terms (recommended for concreteness, with a "names differ on GCP/Azure" note) or cloud-neutral?
