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
   - Calls POST https://api.tokenfactory.nebius.com/v1/chat/completions directly with model nvidia/Nemotron-3.5-Super-VL (no router).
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

## Default Workbench Cases (penny-aligned with the bundled benchmark kit)

The interactive workbench ships with the 3 bundled benchmark packets from public/media/benchmark-cases.json (plus custom photo + CSV/JSON upload). POST /api/audit accepts the scenario name, the benchmark case id, or the claim number.

| Case | Packet | Result |
| --- | --- | --- |
| planted_fraud / case-planted-fraud | CLM-2026-089037, 2022 Honda CR-V EX (24 lines) | FLAGGED_FRAUD: $4,315.00 billed, $1,685.00 flagged overcharge, $2,630.00 verified payable. Three flags: phantom rear parking sensor (line 7, $685.00), duplicate front bumper cover R&I (line 4 repeats line 3, $240.00), inflated OEM front-right headlamp (line 5, $1,450.00 vs cited $520-$690 cap = $760.00). |
| clean_claim / case-clean | CLM-2026-088412, 2021 Toyota Camry SE (18 lines) | PASS: $1,840.00 billed, $1,840.00 verified, 0 flags. |
| partial_evidence / case-partial-evidence | CLM-2026-089455, 2020 Subaru Outback Premium (15 lines) | NEEDS_REVIEW: $3,120.00 billed, 1 flag (Needs Photo Verification on roof PDR, line 3, $1,050.00 pending). |

Line totals follow the benchmark formula: qty * unitPrice + laborHours * laborRate.

## Production Hardening

- Security headers on every response (static and API): X-Content-Type-Options: nosniff, Referrer-Policy: strict-origin-when-cross-origin, X-Frame-Options: SAMEORIGIN; Cache-Control: no-store on /api/*.
- /api/* request bodies are capped at 2 MiB (413 above the cap); invalid JSON, non-object JSON, and malformed packets return 400; wrong methods return 405 with an Allow header; unknown routes return 404.
- Nebius, Tavily, and Composio calls use AbortSignal.timeout (20 s). Upstream error bodies are never echoed, and configured secret values are redacted from any error text returned to clients.
- Live mode is genuinely multimodal: when NEBIUS_API_KEY is set, every claim photo is sent to nvidia/Nemotron-3.5-Super-VL as an image_url content part. Bundled benchmark photos (/media/...) are read from the Worker static-assets binding and inlined as base64 data URIs, user uploads are forwarded as their base64 data URIs, and absolute https photo URLs are fetched and inlined (falling back to the URL). The audit report's Nebius note states how many image_url parts were sent. Enable with: npx wrangler secret put NEBIUS_API_KEY.

## Live Smoke Test

    node scripts/live-smoke.mjs https://claimcheck.ahflipper.workers.dev
    # or: npm run smoke

Checks the landing page, 30 s video, benchmark manifest, /api/health, all 3 audit cases (exact $1,685 flagged on planted_fraud, 0 flags on clean, NEEDS_REVIEW on partial), draft-only Composio note, and the 400/405/413/404 guards.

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
