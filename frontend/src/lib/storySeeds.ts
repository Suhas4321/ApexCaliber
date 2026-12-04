import type { StoryCase } from '../api/types'

/**
 * Curated production story seeds keyed by question slug.
 * Supplements YAML content without breaking strict backend Pydantic schemas.
 */
export const QUESTION_STORY_SEEDS: Record<string, StoryCase[]> = {
  'contains-duplicate': [
    {
      id: 'cd-idempotency',
      kind: 'system-map',
      tag: 'PRODUCTION MAP',
      title: 'API Idempotency Keys at Stripe & Razorpay',
      context:
        'Payment gateways receive duplicate POST /charges retries whenever mobile clients lose connectivity mid-checkout and automatically replay the request.',
      trap:
        'Scanning recent transactions linearly on every incoming payment turns burst retries into O(N²) database scans and risks double-charging customers.',
      resolution:
        'Gateways store each processed Idempotency-Key in a Redis hash set (SET NX). Checking membership before charging makes duplicate detection O(1) and aborts repeats immediately.',
      takeaway:
        'When identical requests can arrive out of order, check membership in a seen set before side effects.',
    },
    {
      id: 'cd-kafka-redelivery',
      kind: 'production-bug',
      tag: '2 AM BUG',
      title: 'Distributed Queue Redelivery Double-Processing',
      context:
        'A Kafka consumer worker processes order_shipped events and dispatches confirmation emails to buyers as batches stream in.',
      trap:
        'After a consumer rebalance, at-least-once delivery replays the last batch of event IDs. Inserting an ID after sending—or checking duplicates per batch only—emails customers twice.',
      resolution:
        'Maintaining a seen set of event_id keys and checking `if event_id in seen: continue` before executing side effects ensures early exit on every replay.',
      takeaway:
        'Always check `x in seen` strictly before `seen.add(x)` and downstream side effects.',
    },
    {
      id: 'cd-git-blobs',
      kind: 'architecture-win',
      tag: 'SYSTEM MAP',
      title: 'Git Content-Addressable Blob Deduplication',
      context:
        'Every `git commit` snapshots thousands of files across branches even when 99% of those files have not changed since the prior commit.',
      trap:
        'Comparing raw file contents pairwise against historical snapshots would stall commits in O(N² · size) disk reads and bloat repository storage.',
      resolution:
        'Git hashes each file into a content digest and looks it up in an O(1) object set. When the digest already exists, Git skips writing the blob and reuses the stored object.',
      takeaway:
        'Hashing converts expensive value-by-value equality scans into constant-time set membership checks.',
    },
  ],
}
