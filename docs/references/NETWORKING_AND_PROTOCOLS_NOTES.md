# Networking & Protocols Study Notes

> **Curriculum v3 note (7 Dec 2026):** these are background study notes, not rendered lesson content. The owning plan is [03_NETWORKS.md](../curriculum/03_NETWORKS.md). Concept homes follow the Concept Ownership Matrix in [MASTER_PLAN § 2](../curriculum/MASTER_PLAN.md#2-concept-ownership-matrix). Version-sensitive claims here (GIL, HTTP/3, MCP, OWASP, etc.) must be re-checked against the sprint fact-check lists before they go into a lesson.


> **Purpose:** Dedicated topic reference for ApexCaliber's Networking & Protocols track, linking DNS, IP/TCP/HTTP, Proxies, L4/L7 Load Balancing, CDNs, and Real-Time Transport to System Design scaling steps.
> **Primary Video Grounding:** AlgoMaster (`https://youtu.be/s9Qh9fWeOAk` — Group 1: Networking Foundations), Piyush Garg (`https://youtu.be/lFeYU31TnQ8` — Ch. 1–5), Shivansh Vasu (`https://youtu.be/AA24OlKrRfo` — `02:31:16–03:28:43`), ByteByteGo Playlist (`https://youtube.com/playlist?list=PLCRMIe5FDPsd0gVs500xeOewfySTsmEjf` — HTTP/HTTPS, DNS, API Gateway).

---

## 1. Progressive Packet Flow (ByteByteGo Left-to-Right Diagram Standard)

Never dump acronyms as definitions first. Walk one user click left-to-right across the wire:

### Stage A: DNS Lookup (Piyush Garg Ch. 1 + ByteByteGo DNS Flow)
```text
[ Browser ] -> (1) [ Local / OS Cache ]
                  | (miss)
                  v
             (2) [ Recursive Resolver (ISP / 1.1.1.1 / 8.8.8.8) ]
                  |---> (3) [ Root Nameserver (.) ] --------+
                  |                                         |
                  |---> (4) [ TLD Nameserver (.com) ] <-----+
                  |
                  +---> (5) [ Authoritative Nameserver ] ---> Returns IP (e.g. 93.184.216.34)
```
- **Why learners care:** Before a single HTTP byte leaves the browser, DNS resolves a human hostname to an IPv4/IPv6 address, cached according to **TTL (Time to Live)**.
- **Failure / Bug Story (`DNS Propagation Lag`):** Lower DNS TTL *before* migrating servers (`3600s -> 60s`), otherwise half your users keep hammering the dead IP for an hour.

### Stage B: Client-Server, IP, TCP/TLS & HTTP/HTTPS (AlgoMaster Group 1 + Shivansh Vasu)
- **IP & Port:** IP locates the machine; Port (`80`, `443`, `5432`) routes to the exact listening process on that machine.
- **HTTP vs. HTTPS:** Plain HTTP transmits headers, JWT cookies, and JSON bodies in cleartext. HTTPS wraps HTTP in TLS (`handshake + symmetric session keys + server certificate verification`) to prevent eavesdropping and tampering.
- **Latency Budgets (AlgoMaster Group 1):** Distinguish *network propagation delay* (physical distance across fiber) from *server processing time*. Keeping payloads small + terminating TLS at nearby edges cuts tail latency fast.

---

## 2. Forward Proxy vs. Reverse Proxy (AlgoMaster Group 1 + Piyush Garg Ch. 5)

| Dimension | Forward Proxy | Reverse Proxy |
| :--- | :--- | :--- |
| **Who it protects** | Sits in front of **Clients** (browser/office LAN). | Sits in front of **Backend Servers**. |
| **Hidden party** | Hides client identity from upstream websites. | Hides backend server topology/IPs from clients. |
| **Common jobs** | Outbound filtering, corporate policy, anonymization. | TLS termination, caching, compression, rate limiting, routing (`/auth` vs. `/api`). |
| **Concrete tools** | Squid, corporate HTTP proxies. | Nginx, Envoy, HAProxy, Cloudflare Edge. |

```text
Forward Proxy:  [ Client ] ---> [ Forward Proxy ] =====internet=====> [ External Sites ]
Reverse Proxy:  [ Clients ] =====internet=====> [ Reverse Proxy ] ---> [ App Pool / DB ]
```

---

## 3. L4 vs. L7 Load Balancing (Shivansh Vasu `03:07:18` + Piyush Garg Ch. 4–5)

- **L4 Load Balancer (Transport Layer — IP + TCP/UDP Port):**
  - Inspects packet 5-tuple (`src IP, src port, dst IP, dst port, protocol`) without decrypting TLS or reading HTTP URLs.
  - Ultra-fast packet forwarding; cannot route by URL path or cookie header.
- **L7 Load Balancer (Application Layer — HTTP Headers, Path, Method):**
  - Terminates TLS, inspects URI paths, headers, JWT claims, or cookies.
  - Supports smart routing: `/auth/*` -> Auth Pool, `/api/orders/*` -> Order Pool (Piyush Garg Ch. 5), canary percentage splits, and health-aware failover.

---

## 4. Communication Patterns Beyond Request/Response (AlgoMaster Group 2)

| Protocol / Pattern | Direction & Connection Model | Best Production Fit | Avoid When |
| :--- | :--- | :--- | :--- |
| **HTTP Request/Response (REST)** | Client initiates short-lived / pooled request; server responds. | CRUD APIs, cacheable reads, public SaaS endpoints. | Server needs instant sub-second push without polling. |
| **WebSockets** | Single persistent full-duplex TCP connection upgraded from HTTP (`101 Switching Protocols`). | Live chat, collaborative cursors, trading tickers, multiplayer state. | Simple periodic dashboards (keep connections stateless if possible). |
| **Server-Sent Events (SSE)** | Long-lived HTTP response pushing server -> client text frames. | Live AI token streaming, log tails, one-way notifications. | Bidirectional high-frequency binary telemetry. |
| **Webhooks** | Reverse HTTP POST callback triggered by server event to consumer URL. | Payment confirmation (`Stripe`), Git push CI triggers, async job completion. | Consumer cannot expose a reliable HTTPS endpoint (`always verify HMAC signatures + handle duplicate deliveries`). |

---

## 5. CDN & Edge Architecture (AlgoMaster Group 4 + ByteByteGo YouTube Case)

```text
[ User in Bengaluru ] ---> [ Nearest Edge PoP (CDN) ]
                               | (HIT: static JS / video chunk in <20ms)
                               v
                         Returns cached asset

                               | (MISS)
                               v
                      [ Origin Server / Object Store (S3) ] ---> Caches at PoP + Returns
```
- **Why it matters:** Video streaming (`ByteByteGo YouTube`), static frontend bundles, and public images saturate origin bandwidth without a CDN Edge tier.
- **Invalidation Trade-off:** Immutable content-hashed filenames (`app.9f31c.js` with `Cache-Control: max-age=31536000, immutable`) eliminate stale cache purge bugs.

---

## 6. ApexCaliber Curriculum & `<StoryDeck/>` Hooks (For Checkpoint 7)

When authoring Networking lessons, every protocol includes one concrete **4-Card Production Story**:
1. **Stale DNS After Deploy (`TTL = 24h`)** — Why half of users hit the decommissioned server even after traffic cutover (`Symptom -> Root Cause -> Pre-migration TTL Lowering -> Result`).
2. **Nginx Worker Port Exhaustion (`499 / 502` on Keep-Alive Mismatch)** — Idle timeout race between Reverse Proxy and Upstream App Pool.
3. **Thundering Webhook Retries** — PSP fires the same webhook twice after a 5s timeout -> needs HMAC verification + idempotency ledger check.
