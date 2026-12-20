"""DSA story cards name a real company only with a cited public page (MASTER_PLAN D8/D9, AGENTS.md
"Honesty in content", PHASED_PLAN decision 9). Step 9d, plan in HANDOFF § 4.48.

Rules, checked on each story's title, context, trap, resolution and takeaway (never its id):
1. A story that names a company in COMPANIES carries both source_url and source_label. A cited story
   also ends its label with "(read <d> <Mon> <yyyy>)" (docs/CONTENT_GUIDE.md, stories rule).
2. source_url and source_label come together; source_url starts with https://, is not a link
   shortener or redirect host, and carries no tracking query.
3. A story tagged ILLUSTRATIVE carries no source_url.
4. A story that names a product in PRODUCTS carries a source, or is in KEEP_AS_USE with a reason
   (a product named as a use, not as an incident), so each kept mention is a recorded decision. A
   kept story is kept only for the products its reason names.
5. At least 3 stories per question outside world 43: already checked in
   tests/test_learning_paths.py::test_vertical_slice_stories_and_complexity_metadata, not repeated.
6. A world's story ids and count stay as recorded in STORY_ID_SNAPSHOTS, so a rewrite never drops,
   renames or renumbers a story. Each content PR adds its worlds there.

All six rules run on every DSA world. Until step 9d's last content PR (worlds 11, 12 and 44 to 46,
HANDOFF § 4.51) a PENDING_WORLDS set skipped the worlds not yet reviewed for rules 1 and 4; that PR
emptied and removed it.
"""

import re
from pathlib import Path
from urllib.parse import parse_qsl, urlsplit

import pytest

from app.content_schema import QuestionContent, StoryCase
from app.services.content_loader import content_path, load_curriculum, read_question_content

CONTENT = Path(__file__).resolve().parents[2] / "content"

# Real companies (case-sensitive, whole word). Seeded from every company name found in worlds 1 to 16
# (17 Dec 2026 scan) plus the usual Indian and US tech names; common English words (Target, Booking,
# Notion, Zoom) are left out so a plain sentence never needs a source.
COMPANIES = (
    "Airbnb", "Airtel", "Akamai", "Alibaba", "Amazon", "Anthropic", "Apple", "Atlassian", "AWS",
    "BigBasket", "Binance", "Blinkit", "ByteDance", "Cloudflare", "Coinbase", "Confluent", "CRED",
    "Databricks", "Datadog", "Delhivery", "Discord", "DoorDash", "Dropbox", "Duolingo", "eBay",
    "Expedia", "Facebook", "Fastly", "Figma", "Flipkart", "GitHub", "GitLab", "Google", "Grafana",
    "Grafana Labs", "HashiCorp", "Heroku", "Hotstar", "IBM", "Instacart", "Instagram", "Intel",
    "IRCTC", "LinkedIn", "Lyft", "MakeMyTrip", "Mastercard", "Meesho", "Meta", "Microsoft",
    "MongoDB", "Myntra", "Netflix", "Nvidia", "NVIDIA", "Okta", "OpenAI", "Oracle", "PagerDuty",
    "PayPal", "Paytm", "PhonePe", "Pinterest", "Razorpay", "Reddit", "Robinhood", "Salesforce",
    "Samsung", "Shiprocket", "Shopify", "Skyscanner", "Slack", "Snowflake", "Splitwise", "Spotify",
    "Stripe", "Swiggy", "Tencent", "Tesla", "TikTok", "Twilio", "Twitter", "Uber", "Vercel",
    "Walmart", "WhatsApp", "YouTube", "Zepto", "Zerodha", "Zomato",
)

# Real products, projects and libraries (case-sensitive, whole word). A claim about one is either a
# cited fact or a recorded use in KEEP_AS_USE. Plain language names (Java, Rust, C++) are not here:
# a story about a language's own rule (integer division, `long` overflow) is not a product claim.
PRODUCTS = (
    "Airflow", "CPython", "Flink", "Git", "H3", "ipnsort", "JDK", "JVM", "Kafka", "LevelDB",
    "MapReduce", "pdqsort", "Postgres", "PostgreSQL", "Prometheus", "Redis", "RocksDB", "Spark",
    "Terraform", "Timsort", "UPI", "V8",
)

# story id -> why the product it names stays without a source (a use, not an incident). Reviewed by step
# 9d: worlds 1 to 5 in HANDOFF § 4.49, 6 to 10 in § 4.50, 11, 12 and 44 to 46 in § 4.51.
KEEP_AS_USE: dict[str, str] = {
    # World 1
    "cd-idempotency": (
        "Redis SET NX as a seen-set for idempotency keys; "
        "redis.io 'SET' (read 17 Dec 2026): NX sets the key only if it does not exist"
    ),
    "cd-git-blobs": (
        "Git as a content-addressed store; "
        "Pro Git '10.2 Git Internals - Git Objects' (read 17 Dec 2026): a key-value store keyed by a hash of the content"
    ),
    "ga-mapreduce-shuffle": (
        "Spark and MapReduce named as the shuffle that groups records by key; "
        "Spark 4.1.0 'RDD Programming Guide' (read 17 Dec 2026), Shuffle operations"
    ),
    "sse-fintech-ledger-map": (
        "UPI names the payment rail whose payouts an auditor nets; "
        "the story makes no claim about how UPI itself settles"
    ),
    "bs-large-array-wrong": (
        "Timsort as the built-in sort; "
        "Python 3.13 'Sorting Techniques' (read 17 Dec 2026): the Timsort algorithm used in Python"
    ),
    # World 2
    "ts2-sort-merge-join": (
        "Postgres merge join and work_mem; "
        "PostgreSQL 19 '51.5. Planner/Optimizer' and '19.4. Resource Consumption' (read 17 Dec 2026)"
    ),
    # World 3
    "stock-zerodha-streaming": (
        "Flink named as a stream processor keeping a running minimum; "
        "Flink docs 'Operators' (read 17 Dec 2026): a rolling reduce on a keyed stream"
    ),
    # World 5
    "bs-sstable-kafka-win": (
        "RocksDB SSTable index blocks searched by halving; "
        "rocksdb.org 'Interpolation search for SST index blocks' (read 17 Dec 2026): binary search is the default"
    ),
    "sip-bisect-rate-tier-win": (
        "Prometheus classic histograms as sorted bucket boundaries; "
        "prometheus.io 'Histograms and summaries' (read 17 Dec 2026): fixed boundaries, le upper bound"
    ),
    # World 6
    "mtsl-sstable-compaction-win": (
        "RocksDB and LevelDB named as LSM engines whose compaction merges sorted files; "
        "RocksDB wiki 'RocksDB Overview' (read 17 Dec 2026): memtable flushed to a sorted sstfile, files read in "
        "and merged; LevelDB 'doc/impl.md' (read 17 Dec 2026): a compaction merges the picked files"
    ),
    "lru-redis-approx-map": (
        "Redis eviction as an approximated LRU; redis.io 'Key eviction | Docs' (read 17 Dec 2026): samples a "
        "few keys (maxmemory-samples), a pool of good candidates, no true LRU because it costs more memory"
    ),
    # World 8
    "kcp-geo-spatial-win": (
        "H3 named as a spatial cell index that narrows candidates; h3geo.org 'Introduction | H3' "
        "(read 17 Dec 2026): a geospatial indexing system that partitions the world into hexagonal cells"
    ),
    "mksl-sstable-compaction-win": (
        "RocksDB compaction as a merge of sorted runs; "
        "RocksDB wiki 'RocksDB Overview' (read 17 Dec 2026): files periodically read in and merged"
    ),
    # World 10
    "csch-terraform-airflow-win": (
        "Terraform's resource dependency graph; developer.hashicorp.com 'Dependency Graph | Terraform | "
        "HashiCorp Developer' (read 17 Dec 2026): validates the graph has no cycles, walks a node once its "
        "dependencies are walked"
    ),
    # World 12
    "mccs-recursion-limit-wrong": (
        "CPython's default recursion limit of 1000; github.com python/cpython 'cpython/Include/internal/"
        "pycore_ceval.h at 3.13' (read 17 Dec 2026): # define Py_DEFAULT_RECURSION_LIMIT 1000"
    ),
}

# world id -> {question slug: [story ids in order]}. Each content PR records its worlds before it
# edits a story, so the ids and the count per question are proved unchanged.
STORY_ID_SNAPSHOTS: dict[int, dict[str, list[str]]] = {
    1: {
        "contains-duplicate": [
            "cd-idempotency", "cd-kafka-redelivery", "cd-insert-first-wrong", "cd-git-blobs",
        ],
        "valid-anagram": ["va-set-bug", "va-sorting-wrong", "va-unicode-win", "va-search-reconcile"],
        "two-sum": ["ts-self-match-bug", "ts-sort-index-loss", "ts-fintech-recon"],
        "majority-element": ["maj-order-bug", "maj-no-verify-wrong", "maj-cdn-heavy-hitter"],
        "group-anagrams": ["ga-list-key-crash", "ga-frozenset-wrong", "ga-mapreduce-shuffle"],
        "top-k-frequent-elements": ["tkf-shared-buckets-bug", "tkf-full-sort-wrong", "tkf-redis-topk"],
        "product-of-array-except-self": [
            "paes-zero-div-bug", "paes-extra-arrays-wrong", "paes-feature-ablation-map",
        ],
        "longest-consecutive-sequence": [
            "lcs-duplicate-walk-bug", "lcs-inner-scan-wrong", "lcs-streak-kafka-map",
        ],
        "subarray-sum-equals-k": [
            "sse-sliding-window-bug", "sse-missing-zero-seed-wrong", "sse-insert-before-lookup-bug",
            "sse-fintech-ledger-map",
        ],
        "next-permutation": ["np-gte-eq-bug", "np-gen-all-wrong", "np-qa-combinatorial-map"],
        "bubble-sort": ["bs-bound-off-by-one-bug", "bs-large-array-wrong", "bs-sorted-sensor-win"],
        "insertion-sort": ["insertion-sort-1", "insertion-sort-2", "insertion-sort-3"],
        "selection-sort": ["selection-sort-1", "selection-sort-2", "selection-sort-3"],
        "merge-sorted-array": ["merge-sorted-array-1", "merge-sorted-array-2", "merge-sorted-array-3"],
        "sort-an-array": ["sort-an-array-1", "sort-an-array-2", "sort-an-array-3"],
        "count-inversions": ["count-inversions-1", "count-inversions-2", "count-inversions-3"],
        "longest-common-prefix": [
            "longest-common-prefix-1", "longest-common-prefix-2", "longest-common-prefix-3",
        ],
        "string-to-integer-atoi": [
            "string-to-integer-atoi-1", "string-to-integer-atoi-2", "string-to-integer-atoi-3",
        ],
        "encode-and-decode-strings": [
            "encode-and-decode-strings-1", "encode-and-decode-strings-2", "encode-and-decode-strings-3",
        ],
        "set-mismatch": ["set-mismatch-1", "set-mismatch-2", "set-mismatch-3"],
        "longest-subarray-with-sum-k": [
            "longest-subarray-with-sum-k-1", "longest-subarray-with-sum-k-2",
            "longest-subarray-with-sum-k-3",
        ],
        "leaders-in-an-array": ["leaders-in-an-array-1", "leaders-in-an-array-2", "leaders-in-an-array-3"],
    },
    2: {
        "valid-palindrome": ["vp-inner-while-bug", "vp-regex-underscore-wrong", "vp-copy-ram-win"],
        "move-zeroes": ["mz-opposite-ends-wrong", "mz-missing-swap-bug", "mz-gc-compaction-map"],
        "two-sum-ii-input-array-is-sorted": [
            "ts2-zero-index-bug", "ts2-hashmap-wrong", "ts2-sort-merge-join",
        ],
        "rearrange-array-elements-by-sign": [
            "ra-swap-order-bug", "ra-split-concat-wrong", "ra-feed-blending-map",
        ],
        "sort-colors": ["sc-mid-advance-bug", "sc-overwrite-payload-wrong", "sc-pdqsort-threeway"],
        "3sum": ["3s-lookahead-skip-bug", "3s-set-tuple-wrong", "3s-recon-band-join"],
        "container-with-most-water": ["cwmw-sort-wrong", "cwmw-taller-move-bug", "cwmw-logistics-bay-map"],
        "trapping-rain-water": ["trw-negative-water-bug", "trw-global-max-wrong", "trw-dem-hydrology-map"],
        "longest-palindromic-substring": [
            "longest-palindromic-substring-1", "longest-palindromic-substring-2",
            "longest-palindromic-substring-3",
        ],
        "reverse-words-in-a-string": [
            "reverse-words-in-a-string-1", "reverse-words-in-a-string-2", "reverse-words-in-a-string-3",
        ],
        "find-the-index-of-the-first-occurrence-in-a-string": [
            "find-the-index-of-the-first-occurrence-in-a-string-1",
            "find-the-index-of-the-first-occurrence-in-a-string-2",
            "find-the-index-of-the-first-occurrence-in-a-string-3",
        ],
        "rotate-array": ["rotate-array-1", "rotate-array-2", "rotate-array-3"],
    },
    3: {
        "maximum-average-subarray-i": [
            "mas-zero-seed-bug", "mas-slice-sum-wrong", "mas-prometheus-rolling-avg",
        ],
        "best-time-to-buy-and-sell-stock": [
            "stock-global-min-wrong", "stock-negative-best-bug", "stock-zerodha-streaming",
        ],
        "max-consecutive-ones-iii": [
            "mco-score-before-shrink-bug", "mco-greedy-first-k-wrong", "mco-sre-error-budget-map",
        ],
        "fruit-into-baskets": ["fib-zero-key-bug", "fib-global-two-wrong", "fib-lru-session-map"],
        "longest-substring-without-repeating-characters": [
            "lswrc-stale-index-bug", "lswrc-full-reset-wrong", "lswrc-stream-dedup-win",
        ],
        "longest-repeating-character-replacement": [
            "lrcr-stale-maxfreq-bug", "lrcr-anchor-first-wrong", "lrcr-telemetry-burst-win",
        ],
        "permutation-in-string": ["pis-off-by-one-window", "pis-subset-check-wrong", "pis-matches-26-win"],
        "minimum-window-substring": [
            "mws-surplus-decrement-bug", "mws-missing-sentinel-wrong", "mws-record-inside-shrink-win",
        ],
    },
    4: {
        "valid-parentheses": ["vp-count-only-wrong", "vp-empty-pop-bug", "vp-compiler-delimiter-win"],
        "next-greater-element-i": [
            "nge1-value-map-dup-trap", "nge1-rescan-nums2-wrong", "nge1-partial-map-default-win",
        ],
        "min-stack": ["ms-tie-pop-bug", "ms-min-heap-wrong", "ms-undo-snapshot-win"],
        "evaluate-reverse-polish-notation": [
            "rpn-operand-order-bug", "rpn-isdigit-negative-wrong", "rpn-floor-div-trap",
        ],
        "daily-temperatures": ["dt-value-not-index-bug", "dt-lte-equal-wrong", "dt-sla-wait-win"],
        "asteroid-collision": ["ac-sign-symmetry-bug", "ac-tie-push-wrong", "ac-chain-stack-win"],
        "car-fleet": ["cf-previous-car-not-fleet-bug", "cf-int-floor-div-wrong", "cf-sort-from-back-win"],
        "largest-rectangle-in-histogram": [
            "lrh-missing-end-flush-bug", "lrh-wrong-width-from-popped-index", "lrh-matrix-row-pipeline-win",
        ],
        "implement-queue-using-stacks": [
            "implement-queue-using-stacks-1", "implement-queue-using-stacks-2",
            "implement-queue-using-stacks-3",
        ],
        "generate-parentheses": [
            "generate-parentheses-1", "generate-parentheses-2", "generate-parentheses-3",
        ],
        "sliding-window-maximum": [
            "sliding-window-maximum-1", "sliding-window-maximum-2", "sliding-window-maximum-3",
        ],
    },
    5: {
        "binary-search": ["bs-bloch-overflow-bug", "bs-missing-plus-minus-one-wrong", "bs-sstable-kafka-win"],
        "search-insert-position": [
            "sip-end-of-array-bug", "sip-two-pass-fallback-wrong", "sip-bisect-rate-tier-win",
        ],
        "search-a-2d-matrix": ["s2d-divide-by-rows-bug", "s2d-flatten-alloc-wrong", "s2d-sst-partition-win"],
        "find-first-and-last-position-of-element-in-sorted-array": [
            "fflp-scan-outward-wrong", "fflp-missing-target-bug", "fflp-equal-biased-win",
        ],
        "find-minimum-in-rotated-sorted-array": [
            "fmrsa-compare-nums0-bug", "fmrsa-plus-one-wrong", "fmrsa-wal-ring-win",
        ],
        "search-in-rotated-sorted-array": [
            "srsa-strict-lt-wrong", "srsa-missing-range-check-wrong", "srsa-one-pass-win",
        ],
        "koko-eating-bananas": [
            "koko-hi-mid-minus-one-bug", "koko-sum-overflow-ceil-wrong", "koko-worker-autoscaler-win",
        ],
        "capacity-to-ship-packages-within-d-days": [
            "cspd-lo-one-bug", "cspd-sort-weights-wrong", "cspd-shard-batch-win",
        ],
        "split-array-largest-sum": [
            "sals-zero-weight-trap", "sals-greedy-dp-choice-wrong", "sals-load-partition-win",
        ],
        "median-of-two-sorted-arrays": [
            "mtsa-search-longer-bug", "mtsa-edge-empty-wrong", "mtsa-quantile-federation-win",
        ],
    },
    6: {
        "reverse-linked-list": [
            "rll-recursion-limit-bug", "rll-overwrite-next-wrong", "rll-empty-single-win",
        ],
        "merge-two-sorted-lists": [
            "mtsl-alloc-new-nodes-bug", "mtsl-no-dummy-head-wrong", "mtsl-sstable-compaction-win",
        ],
        "middle-of-the-linked-list": [
            "mll-infinite-split-bug", "mll-unsafe-fastnext-wrong", "mll-pipeline-split-win",
        ],
        "linked-list-cycle": ["llc-val-equality-bug", "llc-visited-set-wrong", "llc-redirect-loop-win"],
        "remove-nth-node-from-end-of-list": [
            "rnfe-no-dummy-head-crash-bug", "rnfe-off-by-one-gap-wrong", "rnfe-return-head-win",
        ],
        "reorder-list": ["rl-cycle-cut-bug", "rl-array-space-wrong", "rl-zip-loop-win"],
        "copy-list-with-random-pointer": [
            "clrp-missing-none-key-bug", "clrp-shallow-alias-wrong", "clrp-interleave-o1-win",
        ],
        "lru-cache": [
            "lru-pointer-cycle-bug", "lru-overwrite-missing-evict-wrong",
            "lru-delete-dict-before-unlink-bug", "lru-redis-approx-map",
        ],
        "reverse-nodes-in-k-group": [
            "rnkg-reverse-short-tail-bug", "rnkg-lost-group-tail-wrong", "rnkg-intrusive-splice-win",
        ],
        "find-the-duplicate-number": [
            "find-the-duplicate-number-1", "find-the-duplicate-number-2", "find-the-duplicate-number-3",
        ],
        "add-two-numbers": ["add-two-numbers-1", "add-two-numbers-2", "add-two-numbers-3"],
        "palindrome-linked-list": [
            "palindrome-linked-list-1", "palindrome-linked-list-2", "palindrome-linked-list-3",
        ],
        "intersection-of-two-linked-lists": [
            "intersection-of-two-linked-lists-1", "intersection-of-two-linked-lists-2",
            "intersection-of-two-linked-lists-3",
        ],
    },
    7: {
        "maximum-depth-of-binary-tree": [
            "mdbt-recursion-skewed-bug", "mdbt-zero-vs-neg-min-wrong", "mdbt-bottom-up-postorder-win",
        ],
        "invert-binary-tree": [
            "ibt-sequential-assign-bug", "ibt-missing-return-assign-wrong", "ibt-bfs-shallow-skewed-win",
        ],
        "same-tree": ["st-null-marker-omission-bug", "st-single-null-guard-wrong", "st-merkle-subtree-win"],
        "subtree-of-another-tree": [
            "sat-substring-digit-bug", "sat-shortcircuit-on-val-wrong", "sat-merkle-dom-win",
        ],
        "diameter-of-binary-tree": [
            "dbt-assume-root-bug", "dbt-recompute-heights-wrong", "dbt-edges-not-nodes-win",
        ],
        "balanced-binary-tree": ["bbt-root-only-bug", "bbt-topdown-on2-wrong", "bbt-sentinel-early-exit-win"],
        "binary-tree-level-order-traversal": [
            "btlot-aliasing-level-bug", "btlot-empty-double-bracket-wrong", "btlot-len-snapshot-win",
        ],
        "binary-tree-right-side-view": [
            "btrsv-follow-right-only-bug", "btrsv-null-root-wrong", "btrsv-right-dfs-depth-win",
        ],
        "lowest-common-ancestor-of-a-binary-search-tree": [
            "lcabst-ancestor-self-bug", "lcabst-recursive-skew-wrong", "lcabst-trie-routing-win",
        ],
        "count-good-nodes-in-binary-tree": [
            "cgn-zero-seed-bug", "cgn-shared-mutated-max-wrong", "cgn-tie-equality-win",
        ],
        "validate-binary-search-tree": [
            "vbst-local-child-bug", "vbst-int32-sentinel-wrong", "vbst-inorder-monotonic-win",
        ],
        "binary-tree-maximum-path-sum": [
            "btmps-zero-init-negative-bug", "btmps-return-split-wrong", "btmps-single-pass-win",
        ],
        "binary-tree-inorder-traversal": [
            "binary-tree-inorder-traversal-1", "binary-tree-inorder-traversal-2",
            "binary-tree-inorder-traversal-3",
        ],
        "binary-tree-preorder-traversal": [
            "binary-tree-preorder-traversal-1", "binary-tree-preorder-traversal-2",
            "binary-tree-preorder-traversal-3",
        ],
        "binary-tree-postorder-traversal": [
            "binary-tree-postorder-traversal-1", "binary-tree-postorder-traversal-2",
            "binary-tree-postorder-traversal-3",
        ],
        "kth-smallest-element-in-a-bst": [
            "kth-smallest-element-in-a-bst-1", "kth-smallest-element-in-a-bst-2",
            "kth-smallest-element-in-a-bst-3",
        ],
        "construct-binary-tree-from-preorder-and-inorder-traversal": [
            "construct-binary-tree-from-preorder-and-inorder-traversal-1",
            "construct-binary-tree-from-preorder-and-inorder-traversal-2",
            "construct-binary-tree-from-preorder-and-inorder-traversal-3",
        ],
        "serialize-and-deserialize-binary-tree": [
            "serialize-and-deserialize-binary-tree-1", "serialize-and-deserialize-binary-tree-2",
            "serialize-and-deserialize-binary-tree-3",
        ],
        "insert-into-a-binary-search-tree": [
            "insert-into-a-binary-search-tree-1", "insert-into-a-binary-search-tree-2",
            "insert-into-a-binary-search-tree-3",
        ],
        "delete-node-in-a-bst": [
            "delete-node-in-a-bst-1", "delete-node-in-a-bst-2", "delete-node-in-a-bst-3",
        ],
    },
    8: {
        "kth-largest-element-in-a-stream": [
            "kles-max-heap-wrong-end-bug", "kles-constructor-over-k-wrong", "kles-k-minus-one-init-win",
        ],
        "last-stone-weight": [
            "lsw-double-negation-bug", "lsw-all-smashed-index-wrong", "lsw-greedy-sort-shift-win",
        ],
        "kth-largest-element-in-an-array": [
            "klea-quickselect-dup-bug", "klea-distinct-set-wrong", "klea-threshold-push-win",
        ],
        "k-closest-points-to-origin": [
            "kcp-tie-tuple-crash-bug", "kcp-min-heap-k-wrong", "kcp-geo-spatial-win",
        ],
        "task-scheduler": [
            "ts-off-by-one-cooldown-bug", "ts-zero-idle-floor-wrong", "ts-cfs-kernel-queue-map",
        ],
        "merge-k-sorted-lists": [
            "mksl-python-listnode-typeerror-bug", "mksl-missing-empty-filter-wrong",
            "mksl-sstable-compaction-win",
        ],
        "find-median-from-data-stream": [
            "fmfds-direct-half-push-bug", "fmfds-int-floor-median-wrong", "fmfds-streaming-quantile-win",
        ],
    },
    9: {
        "subsets": ["sub-mutable-alias-bug", "sub-shared-pop-missing-wrong", "sub-bitmask-lex-win"],
        "subsets-ii": ["sub2-forgot-sort-bug", "sub2-skip-global-index-wrong", "sub2-sort-prune-win"],
        "permutations": ["perm-append-alias-bug", "perm-start-index-wrong", "perm-used-vs-in-win"],
        "combination-sum": [
            "cs-zero-reuse-dup-bug", "cs-unpruned-loop-wrong", "cs-reuse-plus-one-contrast-win",
        ],
        "combination-sum-ii": [
            "cs2-tle-hundred-ones-bug", "cs2-reuse-same-index-wrong", "cs2-early-break-win",
        ],
        "palindrome-partitioning": [
            "pp-slice-alias-bug", "pp-min-cut-confusion-wrong", "pp-dp-pal-table-win",
        ],
        "word-search": ["ws-forgot-unmark-bug", "ws-aaa-redos-wrong", "ws-inplace-vs-set-win"],
        "n-queens": ["nq-shared-board-ref-bug", "nq-scan-board-wrong", "nq-csp-row-win"],
    },
    10: {
        "flood-fill": ["ff-same-color-inf-bug", "ff-visited-after-pop-wrong", "ff-stale-start-color-win"],
        "number-of-islands": [
            "noi-dfs-stack-overflow-bug", "noi-str-vs-int-grid-wrong", "noi-enqueue-mark-win",
        ],
        "max-area-of-island": ["mai-recursion-cap-bug", "mai-bfs-dup-area-wrong", "mai-sentinel-return-win"],
        "rotting-oranges": [
            "ro-phantom-last-minute-bug", "ro-zero-fresh-minus-one-wrong", "ro-enqueue-rot-win",
        ],
        "number-of-provinces": [
            "nop-reincrement-uf-bug", "nop-direct-parent-array-wrong", "nop-vpc-partition-win",
        ],
        "clone-graph": ["cg-register-after-bug", "cg-shallow-list-wrong", "cg-empty-none-win"],
        "pacific-atlantic-water-flow": [
            "pawf-strict-inequality-bug", "pawf-per-cell-flood-wrong", "pawf-corner-dual-seed-win",
        ],
        "course-schedule": [
            "csch-two-color-dfs-bug", "csch-isolated-node-drop-wrong", "csch-terraform-airflow-win",
        ],
        "course-schedule-ii": [
            "cs2-reversed-edge-bug", "cs2-partial-order-wrong", "cs2-kahn-vs-postorder-win",
        ],
        "network-delay-time": ["ndt-stale-pop-bug", "ndt-bfs-weighted-wrong", "ndt-early-unreachable-win"],
        "cheapest-flights-within-k-stops": [
            "cfwks-in-place-bf-bug", "cfwks-naive-dijkstra-wrong", "cfwks-stop-to-edge-win",
        ],
        "word-ladder": ["wl-pairwise-n2-bug", "wl-revisit-wordset-wrong", "wl-bidir-bfs-win"],
        "min-cost-to-connect-all-points": [
            "min-cost-to-connect-all-points-1", "min-cost-to-connect-all-points-2",
            "min-cost-to-connect-all-points-3",
        ],
        "redundant-connection": [
            "redundant-connection-1", "redundant-connection-2", "redundant-connection-3",
        ],
        "swim-in-rising-water": [
            "swim-in-rising-water-1", "swim-in-rising-water-2", "swim-in-rising-water-3",
        ],
        "alien-dictionary": ["alien-dictionary-1", "alien-dictionary-2", "alien-dictionary-3"],
    },
    11: {
        "assign-cookies": ["asck-overprovisioned-starve", "asck-unsorted-scan-wrong", "asck-exchange-win"],
        "maximum-subarray": ["maxsub-zero-seed-bug", "maxsub-prefix-quad-wrong", "maxsub-streaming-win"],
        "jump-game": ["jg1-deadzone-scan-bug", "jg1-memo-timeout-wrong", "jg1-backward-shrink-win"],
        "jump-game-ii": ["jg2-phantom-last-hop-bug", "jg2-greedy-value-wrong", "jg2-implicit-bfs-win"],
        "gas-station": ["gas-step-one-timeout", "gas-no-global-check-wrong", "gas-single-pass-win"],
        "merge-intervals": ["mgiv-unsorted-feed-bug", "mgiv-overwrite-end-wrong", "mgiv-sort-sweep-win"],
        "insert-interval": ["insiv-tail-drop-bug", "insiv-touching-semantic-wrong", "insiv-three-phase-win"],
        "non-overlapping-intervals": [
            "noiv-strict-touch-bug", "noiv-sort-start-wrong", "noiv-complement-win",
        ],
        "minimum-number-of-arrows-to-burst-balloons": [
            "mnab-zero-sentinel-bug", "mnab-sort-start-wrong", "mnab-deadline-batch-win",
        ],
    },
    12: {
        "climbing-stairs": ["clst-lru-self-leak-bug", "clst-full-array-wrong", "clst-rolling-win"],
        "min-cost-climbing-stairs": [
            "mccs-last-stair-bug", "mccs-recursion-limit-wrong", "mccs-nonmutating-win",
        ],
        "house-robber": ["hr1-odd-even-bug", "hr1-dp1-base-wrong", "hr1-two-scalar-win"],
        "house-robber-ii": ["hr2-singleton-slice-bug", "hr2-3d-state-wrong", "hr2-symm-split-win"],
        "unique-paths": ["upath-shallow-row-bug", "upath-comb-only-wrong", "upath-rolling-row-win"],
        "coin-change": ["cc1-greedy-trap-bug", "cc1-neg-sentinel-wrong", "cc1-range-guard-win"],
        "coin-change-ii": ["cc2-loop-flip-bug", "cc2-backward-01-wrong", "cc2-canonical-sweep-win"],
        "longest-increasing-subsequence": [
            "lis-bisect-right-bug", "lis-tails-literal-wrong", "lis-patience-win",
        ],
        "word-break": ["wbrk-greedy-prefix-bug", "wbrk-list-scan-wrong", "wbrk-len-cap-win"],
        "partition-equal-subset-sum": ["pess-forward-loop-bug", "pess-odd-total-wrong", "pess-bitset-win"],
        "target-sum": ["tsum-zero-item-bug", "tsum-negative-index-wrong", "tsum-algebra-win"],
        "longest-common-subsequence": ["lcs-unpadded-wrap-bug", "lcs-1d-overwrite-wrong", "lcs-min-dim-win"],
        "best-time-to-buy-and-sell-stock-with-cooldown": [
            "stcd-inplace-overwrite-bug", "stcd-greedy-peaks-wrong", "stcd-fsm-win",
        ],
        "edit-distance": ["edist-cur0-rollover-bug", "edist-zero-index-wrong", "edist-tworow-win"],
        "maximum-product-subarray": [
            "maximum-product-subarray-1", "maximum-product-subarray-2", "maximum-product-subarray-3",
        ],
        "longest-palindromic-subsequence": [
            "longest-palindromic-subsequence-1", "longest-palindromic-subsequence-2",
            "longest-palindromic-subsequence-3",
        ],
        "distinct-subsequences": [
            "distinct-subsequences-1", "distinct-subsequences-2", "distinct-subsequences-3",
        ],
        "interleaving-string": ["interleaving-string-1", "interleaving-string-2", "interleaving-string-3"],
        "burst-balloons": ["burst-balloons-1", "burst-balloons-2", "burst-balloons-3"],
    },
    43: {
        "reverse-a-number": [],
        "palindrome-string": [],
        "nth-fibonacci": [],
        "factorial": [],
        "primes-up-to-n": [],
        "gcd-and-lcm": [],
        "armstrong-number": [],
        "sum-of-digits": [],
        "character-frequency": [],
        "first-unique-character": [],
        "second-largest": [],
        "remove-duplicates-keep-order": [],
        "decimal-to-binary": [],
        "binary-to-decimal": [],
        "compress-string": [],
        "reverse-words": [],
        "matrix-transpose": [],
        "matrix-multiplication": [],
        "right-triangle-pattern": [],
        "pyramid-pattern": [],
        "inverted-pyramid-pattern": [],
        "diamond-pattern": [],
        "floyds-triangle": [],
        "number-pyramid": [],
        "hollow-square-pattern": [],
        "leap-year": [],
    },
    44: {
        "implement-trie-prefix-tree": [
            "implement-trie-prefix-tree-1", "implement-trie-prefix-tree-2", "implement-trie-prefix-tree-3",
        ],
        "design-add-and-search-words-data-structure": [
            "design-add-and-search-words-data-structure-1", "design-add-and-search-words-data-structure-2",
            "design-add-and-search-words-data-structure-3",
        ],
        "word-search-ii": ["word-search-ii-1", "word-search-ii-2", "word-search-ii-3"],
    },
    45: {
        "single-number": ["single-number-1", "single-number-2", "single-number-3"],
        "number-of-1-bits": ["number-of-1-bits-1", "number-of-1-bits-2", "number-of-1-bits-3"],
        "counting-bits": ["counting-bits-1", "counting-bits-2", "counting-bits-3"],
        "missing-number": ["missing-number-1", "missing-number-2", "missing-number-3"],
        "reverse-bits": ["reverse-bits-1", "reverse-bits-2", "reverse-bits-3"],
        "sum-of-two-integers": ["sum-of-two-integers-1", "sum-of-two-integers-2", "sum-of-two-integers-3"],
    },
    46: {
        "rotate-image": ["rotate-image-1", "rotate-image-2", "rotate-image-3"],
        "spiral-matrix": ["spiral-matrix-1", "spiral-matrix-2", "spiral-matrix-3"],
        "set-matrix-zeroes": ["set-matrix-zeroes-1", "set-matrix-zeroes-2", "set-matrix-zeroes-3"],
        "pascals-triangle": ["pascals-triangle-1", "pascals-triangle-2", "pascals-triangle-3"],
        "powx-n": ["powx-n-1", "powx-n-2", "powx-n-3"],
        "plus-one": ["plus-one-1", "plus-one-2", "plus-one-3"],
        "happy-number": ["happy-number-1", "happy-number-2", "happy-number-3"],
    },
}

STORY_TEXT_FIELDS = ("title", "context", "trap", "resolution", "takeaway")
# Hosts that hide where a link goes: shorteners and click-redirect services.
REDIRECT_HOSTS = {
    "aka.ms", "amzn.to", "bit.ly", "buff.ly", "cutt.ly", "dlvr.it", "goo.gl", "href.li", "is.gd",
    "l.facebook.com", "lm.facebook.com", "lnkd.in", "ow.ly", "rb.gy", "rebrand.ly", "shorturl.at",
    "t.co", "t.ly", "tiny.cc", "tinyurl.com", "youtu.be",
}
GOOGLE_HOST = re.compile(r"(^|\.)google(\.[a-z]{2,3}){1,2}$")
TRACKING_KEYS = ("utm_", "fbclid", "gclid", "mc_cid", "mc_eid", "ref_src")
READ_DATE = re.compile(r"\(read \d{1,2} (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{4}\)$")


def _names(words: tuple[str, ...]) -> re.Pattern[str]:
    # Longest first, so "Grafana Labs" is reported as itself rather than as "Grafana".
    alternatives = "|".join(re.escape(w) for w in sorted(words, key=len, reverse=True))
    return re.compile(rf"\b({alternatives})\b")


COMPANY_RE = _names(COMPANIES)
PRODUCT_RE = _names(PRODUCTS)


def story_text(story: StoryCase) -> str:
    return "\n".join(getattr(story, f) or "" for f in STORY_TEXT_FIELDS)


def is_cited(story: StoryCase) -> bool:
    return bool(story.source_url and story.source_label)


def is_redirect(host: str, path: str) -> bool:
    if any(host == h or host.endswith("." + h) for h in REDIRECT_HOSTS):
        return True
    # Google's click redirect, on any country domain: google.com/url, www.google.co.in/url.
    return bool(GOOGLE_HOST.search(host)) and path == "/url"


def source_problems(story: StoryCase) -> list[str]:
    """Rules 2 and 3: the shape of a story's source, checked on every DSA world."""
    problems = []
    if bool(story.source_url) != bool(story.source_label):
        problems.append("rule 2: source_url and source_label must come together")
    if story.source_url:
        parts = urlsplit(story.source_url)
        host = (parts.hostname or "").lower()
        # A literal lowercase "https://", as the frontend's storyCitation reads it.
        if not story.source_url.startswith("https://") or not host or parts.username or parts.port:
            problems.append(f"rule 2: source_url must be a plain https:// address: {story.source_url}")
        if is_redirect(host, parts.path):
            problems.append(f"rule 2: source_url is a shortener or redirect: {story.source_url}")
        if any(key.lower().startswith(TRACKING_KEYS) for key, _ in parse_qsl(parts.query, keep_blank_values=True)):
            problems.append(f"rule 2: source_url carries a tracking query: {story.source_url}")
        if story.tag.strip().upper() == "ILLUSTRATIVE":
            problems.append("rule 3: an ILLUSTRATIVE story carries no source_url")
    return problems


def name_problems(story: StoryCase, keep_as_use: dict[str, str]) -> list[str]:
    """Rules 1 and 4: a named company needs a source; a named product a source or a recorded use."""
    text = story_text(story)
    problems = []
    companies = sorted(set(COMPANY_RE.findall(text)))
    if companies and not is_cited(story):
        problems.append(f"rule 1: names {', '.join(companies)} with no source")
    products = sorted(set(PRODUCT_RE.findall(text)))
    if products and not is_cited(story):
        if story.id not in keep_as_use:
            problems.append(f"rule 4: names {', '.join(products)} with no source and no KEEP_AS_USE reason")
        else:
            # A kept story is kept for the products its reason names, not for any product.
            unexplained = [p for p in products if not re.search(rf"\b{re.escape(p)}\b", keep_as_use[story.id])]
            if unexplained:
                problems.append(f"rule 4: names {', '.join(unexplained)}, which its KEEP_AS_USE reason does not cover")
    if is_cited(story) and not READ_DATE.search(story.source_label.strip()):
        problems.append(f"rule 1: source_label must end with '(read <d> <Mon> <yyyy>)': {story.source_label}")
    return problems


def _dsa_questions() -> list[tuple[int, str, QuestionContent]]:
    curriculum = load_curriculum(CONTENT)
    out = []
    for world in curriculum["worlds"]:
        if world.get("citadel_id") != "dsa":
            continue
        for q in world["questions"]:
            path = content_path(CONTENT, world["id"], world["slug"], q["slug"])
            out.append((world["id"], q["slug"], read_question_content(path, q["slug"], q["lc"])))
    return out


DSA_QUESTIONS = _dsa_questions()
DSA_WORLDS = {world_id for world_id, _, _ in DSA_QUESTIONS}
STORY_WORLDS = {world_id for world_id, _, content in DSA_QUESTIONS if content.stories}
DSA_STORY_IDS = {s.id for _, _, content in DSA_QUESTIONS for s in content.stories}


def story_ids_by_slug(world_id: int) -> dict[str, list[str]]:
    """The snapshot shape for STORY_ID_SNAPSHOTS: question slug -> its story ids in order."""
    return {slug: [s.id for s in content.stories] for wid, slug, content in DSA_QUESTIONS if wid == world_id}


def test_dsa_worlds_come_from_the_curriculum():
    # The 16 DSA worlds of citadel "dsa" (plan § 0); 43 is the warm-up and has no stories.
    assert DSA_WORLDS == {1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 43, 44, 45, 46}
    assert STORY_WORLDS == DSA_WORLDS - {43}


def test_keep_list_is_not_stale():
    stories = {s.id: s for _, _, c in DSA_QUESTIONS for s in c.stories}
    for story_id, reason in KEEP_AS_USE.items():
        assert story_id in DSA_STORY_IDS, f"KEEP_AS_USE names {story_id}, which is not a DSA story id"
        assert reason.strip(), f"KEEP_AS_USE[{story_id!r}] needs a one-line reason"
        # A kept story still names a product, so a story reworded to drop it also drops its entry.
        assert PRODUCT_RE.search(story_text(stories[story_id])), f"KEEP_AS_USE[{story_id!r}]: the story names no product"


def test_sources_are_well_formed_in_every_dsa_world():
    # Rules 2 and 3 hold for all 517 DSA stories.
    problems = [
        f"W{world_id:02d} {slug} {story.id}: {p}"
        for world_id, slug, content in DSA_QUESTIONS
        for story in content.stories
        for p in source_problems(story)
    ]
    assert not problems, "\n".join(problems)


def test_named_companies_and_products_are_cited_or_kept():
    problems = [
        f"W{world_id:02d} {slug} {story.id}: {p}"
        for world_id, slug, content in DSA_QUESTIONS
        for story in content.stories
        for p in name_problems(story, KEEP_AS_USE)
    ]
    assert not problems, "\n".join(problems)


def test_worlds_1_to_5_named_stories_are_resolved():
    # The two stories the 17 Dec 2026 scan singled out in worlds 1 to 5: the Datadog/Grafana use
    # is now generic and tagged ILLUSTRATIVE; the JDK binary-search story cites Bloch's 2006 post.
    stories = {s.id: s for wid, _, c in DSA_QUESTIONS if wid in {1, 5} for s in c.stories}
    topk = stories["tkf-redis-topk"]
    assert topk.tag == "ILLUSTRATIVE" and not topk.source_url and not COMPANY_RE.search(story_text(topk))
    bloch = stories["bs-bloch-overflow-bug"]
    assert is_cited(bloch) and bloch.source_url.startswith("https://research.google/blog/")
    assert not name_problems(bloch, {}) and not source_problems(bloch)


def test_worlds_6_to_10_named_stories_are_resolved():
    # The two world 9 stories compared an invented solver to the Cloudflare outage of 2 July 2019; the
    # incident they tell is invented, so they keep the comparison without the company and are tagged
    # ILLUSTRATIVE with no link (HANDOFF § 4.48 owner question 1, § 4.50).
    stories = {s.id: s for wid, _, c in DSA_QUESTIONS if wid == 9 for s in c.stories}
    for story_id in ("cs2-tle-hundred-ones-bug", "ws-aaa-redos-wrong"):
        story = stories[story_id]
        assert story.tag == "ILLUSTRATIVE" and not story.source_url and not story.source_label
        assert not COMPANY_RE.search(story_text(story)) and "regex backtracking" in story.trap


def test_story_ids_match_their_snapshot():
    for world_id, expected in STORY_ID_SNAPSHOTS.items():
        assert story_ids_by_slug(world_id) == expected, f"world {world_id}: story ids or count changed"


def test_snapshot_helper_reads_real_story_ids():
    # The helper later PRs paste from: world 9 holds the two stories that cited Cloudflare until
    # step 9d worlds 6 to 10 made them generic.
    world9 = story_ids_by_slug(9)
    assert "ws-aaa-redos-wrong" in world9["word-search"]
    assert "cs2-tle-hundred-ones-bug" in world9["combination-sum-ii"]
    assert all(len(ids) == len(set(ids)) for ids in world9.values())


def _story(**overrides) -> StoryCase:
    base = dict(
        id="made-up", kind="production-bug", tag="2 AM BUG", title="A queue backs up",
        context="An invented payments team at PayNest saw the queue grow.", trap="It retried forever.",
        resolution="It capped retries.", takeaway="Cap retries.",
    )
    return StoryCase.model_validate(base | overrides)


CITED = dict(
    source_label="Details of the Cloudflare outage on July 2, 2019 (read 17 Dec 2026)",
    source_url="https://blog.cloudflare.com/details-of-the-cloudflare-outage-on-july-2-2019/",
)


def test_checker_catches_made_up_bad_stories():
    # Rule 1: a real company with no source.
    assert any(p.startswith("rule 1") for p in name_problems(_story(context="Swiggy saw the queue grow."), {}))
    # Rule 1 counts a name in any text field, not only the context.
    assert name_problems(_story(takeaway="Stripe caps retries."), {})
    # A word that only contains a name is not that name.
    assert not name_problems(_story(context="Metadata and Googlebot logs grew; stripes of rows."), {})
    # Rule 2: one field without the other, a plain http link, a shortener, a tracking query.
    assert source_problems(_story(source_label="Some page (read 17 Dec 2026)"))
    assert source_problems(_story(source_url="https://example.com/postmortem"))
    assert any("https" in p for p in source_problems(_story(**(CITED | {"source_url": "http://blog.cloudflare.com/x/"}))))
    for redirect in ("https://bit.ly/3xyz", "https://www.bit.ly/3xyz", "https://www.google.co.in/url?q=x"):
        assert any("shortener" in p for p in source_problems(_story(**(CITED | {"source_url": redirect})))), redirect
    assert not source_problems(_story(**(CITED | {"source_url": "https://notgoogle.com/url"})))
    for query in ("?utm_source=x", "?fbclid=", "?utm_medium"):
        assert any("tracking" in p for p in source_problems(_story(**(CITED | {"source_url": CITED["source_url"] + query})))), query
    assert source_problems(_story(**(CITED | {"source_url": "HTTPS://blog.cloudflare.com/x/"})))
    # Rule 3: an ILLUSTRATIVE story with a source.
    assert any(p.startswith("rule 3") for p in source_problems(_story(tag="ILLUSTRATIVE", **CITED)))
    # Rule 4: a product with no source is caught unless kept as a use.
    redis = _story(id="made-up-redis", context="A Redis cache sampled keys.")
    assert any(p.startswith("rule 4") for p in name_problems(redis, {}))
    assert not name_problems(redis, {"made-up-redis": "Redis named as a use"})
    # A kept story is kept only for the products its reason names.
    redis_kafka = _story(id="made-up-redis", context="A Redis cache fed a Kafka topic.")
    assert any("Kafka" in p for p in name_problems(redis_kafka, {"made-up-redis": "Redis named as a use"}))
    # A cited story passes every rule; a cited label with no read date does not.
    good = _story(context="Cloudflare's WAF regex backtracked.", **CITED)
    assert not source_problems(good) and not name_problems(good, {})
    assert name_problems(_story(context="Cloudflare.", **(CITED | {"source_label": "Cloudflare outage report"})), {})


def test_worlds_11_12_44_to_46_named_story_is_resolved():
    # The one named story the 17 Dec 2026 scan found in worlds 11, 12 and 44 to 46: CPython's default
    # recursion limit, kept as a use whose reason names the CPython source read (HANDOFF § 4.51). Rule 4
    # still flags it once its reason is taken away, so the keep-list, not a blind checker, passes it.
    story = next(
        (s for wid, _, c in DSA_QUESTIONS if wid == 12 for s in c.stories if s.id == "mccs-recursion-limit-wrong"), None
    )
    assert story is not None, "mccs-recursion-limit-wrong not found in world 12"
    assert "CPython" in story.context and not is_cited(story) and not name_problems(story, KEEP_AS_USE)
    without = {k: v for k, v in KEEP_AS_USE.items() if k != story.id}
    assert any(p.startswith("rule 4") and "CPython" in p for p in name_problems(story, without))


def test_rules_1_and_4_run_on_every_story_world():
    # With no world pending any more, prove the scan is not blind in any DSA story world: in each one, a
    # real uncited story that passes today is flagged by rule 1 and rule 4 once a company and a product
    # are put into its text.
    for world_id in sorted(STORY_WORLDS):
        story = next(
            (s for wid, _, c in DSA_QUESTIONS if wid == world_id for s in c.stories
             if not is_cited(s) and s.id not in KEEP_AS_USE and not name_problems(s, KEEP_AS_USE)),
            None,
        )
        assert story is not None, f"world {world_id}: no uncited story left to test the scan on"
        named = story.model_copy(update={"context": f"{story.context} Swiggy ran it on Kafka."})
        problems = name_problems(named, KEEP_AS_USE)
        assert any(p.startswith("rule 1") and "Swiggy" in p for p in problems), (world_id, problems)
        assert any(p.startswith("rule 4") and "Kafka" in p for p in problems), (world_id, problems)


# The trap of world 9's cs2-tle-hundred-ones-bug as it read before step 9d worlds 6 to 10 removed the
# company: real story text, kept here so the company list is still proved on it.
CLOUDFLARE_TRAP_BEFORE = (
    "Much like catastrophic regex backtracking (Cloudflare 2019), 100 duplicate `1`s triggered `2^100` "
    "identical paths before any leaf could return—hanging workers with CPU 100%."
)


def test_company_list_fires_on_real_story_text():
    # No DSA story names a company any more, so rule 1 is proved on a story that did: the old
    # Cloudflare trap, put into a real DSA story that has no source.
    story = next((s for _, _, c in DSA_QUESTIONS for s in c.stories if not is_cited(s)), None)
    assert story is not None, "no uncited DSA story left to carry the old Cloudflare trap"
    assert not COMPANY_RE.search(story_text(story))
    named = story.model_copy(update={"trap": CLOUDFLARE_TRAP_BEFORE})
    assert COMPANY_RE.findall(story_text(named)) == ["Cloudflare"]
    assert any(p.startswith("rule 1") and "Cloudflare" in p for p in name_problems(named, KEEP_AS_USE))
