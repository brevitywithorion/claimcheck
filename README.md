# ClaimCheck

**Evidence-grounded insurance repair-estimate auditor** built for the **Nebius AI Builder Hackathon**.

ClaimCheck links every repair-estimate line item directly to claim photo evidence using **NVIDIA Nemotron 3.5 Super VL** on **Nebius Token Factory** (direct API call, no router), runs a **deterministic math, duplicate-code, and overlapping-labor engine**, pulls live cited market part & labor price bands via **Tavily**, and drafts a **Composio** adjuster audit memo that strictly requires human approval before any write-back.

- **License:** MIT (see [LICENSE](./LICENSE))
- **Live Demo:** https://claimcheck.ahflipper.workers.dev
- **Repository:** https://github.com/brevitywithorion/claimcheck

---

## Why ClaimCheck Is Not a Wrapper

LLMs should not do arithmetic or silently send external communications. ClaimCheck separates multimodal visual reasoning from deterministic financial enforcement:

1. **Direct Nebius Token Factory Vision Grounding (worker/nebius.ts)**
   - Calls POST https://api.studio.nebius.com/v1/chat/completions directly with model nvidia/Nemotron-3.5-Super-VL (no router).
   - Evaluates each estimate line item against submitted claim photos and returns structured visual status (corroborated, uncorroborated, partial), confidence score, and rationale.
   - Runs in a clearly labeled demo mode when NEBIUS_API_KEY is not configured, and switches seamlessly to live multimodal inference once the secret is set.
2. **Deterministic Audit Engine (src/lib/audit.ts)**
   - Verifies exact line-item arithmetic (qty * unitPrice vs. billedTotal) and subtotal reconciliation.
   - Catches duplicate operation codes (e.g., R&I-RR-BMPR billed twice) and overlapping labor operations on the same panel (e.g., R&I billed alongside Overhaul).
   - Reconciles Nemotron VL visual evidence to flag phantom/uncorroborated items and partial-evidence items requiring supplemental field photos.
   - Computes exact dollar variance against cited price bands without double-counting recoverable overbilling.
3. **Tavily Live Price Citations (worker/tavily.ts)**
   - Calls POST https://api.tavily.com/search when TAVILY_API_KEY is set to fetch current OEM part and regional body labor price ranges with clickable source URLs.
   - Uses clearly labeled cached reference citations when running without a key.
4. **Composio Human-Approved Audit Drafts (worker/composio.ts)**
   - Strictly draft-only (sent: false, humanApprovalRequired: true).
   - Calls Composio (GMAIL_CREATE_EMAIL_DRAFT by default) only when an adjuster reviews and explicitly confirms the draft, or renders a local preview draft when COMPOSIO_API_KEY is unset.

---

## Bundled Synthetic Benchmark Kit (public/media/)

- **30-Second Sample Video:** public/media/claimcheck-sample-30s.mp4 (30.0s, H.264)
- **3 Inspection Cards + 10 Synthetic Claim Photos:** public/media/photos/
- **3 Full PDF & JSON Repair Estimates:** public/media/estimates/
- **Ground-Truth Benchmark Manifest:** public/media/benchmark-cases.json
  - case-planted-fraud: $4,315 billed / $1,685 flagged overcharge ($685 phantom sensor + $240 duplicate labor + $760 headlamp above $690 cited cap) / $2,630 verified
  - case-clean: $1,840 billed / $1,840 verified / 0 flags
  - case-partial-evidence: $3,120 billed / 1 needs_photo_verification flag

---

## Local Development & Tests

    npm install
    npm run typecheck
    npm test
    npm run build:worker

### Environment Secrets (Cloudflare Workers)

Copy .env.example to .dev.vars for local wrangler dev, or set Worker secrets in production:

    npx wrangler secret put NEBIUS_API_KEY
    npx wrangler secret put TAVILY_API_KEY
    npx wrangler secret put COMPOSIO_API_KEY

### API Endpoints

- GET /api/health — Service health and live/demo status of Nebius, Tavily, and Composio.
- GET /api/cases — Returns the 3 pre-loaded synthetic claim packets.
- POST /api/audit — Accepts {"caseId": "planted_fraud"}, {"packet": ClaimPacket}, or {"csv": "...", "photos": [...]}.
- POST /api/draft-note — Creates a human-approved, draft-only adjuster audit memo via Composio (or preview draft).
