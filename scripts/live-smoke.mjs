#!/usr/bin/env node
// Live smoke test for a deployed ClaimCheck Worker.
// Usage: node scripts/live-smoke.mjs [baseUrl]   (default https://claimcheck.ahflipper.workers.dev)
const base = (process.argv[2] || process.env.CLAIMCHECK_URL || "https://claimcheck.ahflipper.workers.dev").replace(/\/+$/, "");
let passed = 0;
let failed = 0;
let tavilyMode = "?";

function check(name, cond, detail = "") {
  if (cond) {
    passed++;
    console.log("  PASS  " + name + (detail ? "  (" + detail + ")" : ""));
  } else {
    failed++;
    console.log("  FAIL  " + name + (detail ? "  (" + detail + ")" : ""));
  }
}

async function req(path, init) {
  const res = await fetch(base + path, { redirect: "manual", ...init });
  return res;
}

const postJson = (path, body) =>
  req(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

console.log("ClaimCheck live smoke test against " + base);

// Landing page + static media
{
  const res = await req("/");
  const html = await res.text();
  check("GET / -> 200", res.status === 200, "HTTP " + res.status);
  check("GET / has security headers", res.headers.get("x-content-type-options") === "nosniff" && res.headers.get("x-frame-options") === "SAMEORIGIN" && res.headers.get("referrer-policy") === "strict-origin-when-cross-origin");
  check("GET / links 30s video + demo CTA", html.includes("/media/claimcheck-sample-30s.mp4") && html.includes("Try Planted-Fraud Claim Audit Demo"));
  const mp4 = await req("/media/claimcheck-sample-30s.mp4", { method: "HEAD" });
  check("HEAD /media/claimcheck-sample-30s.mp4 -> 200 video/mp4", mp4.status === 200 && (mp4.headers.get("content-type") || "").includes("video/mp4"), "HTTP " + mp4.status);
  const bench = await req("/media/benchmark-cases.json");
  const bj = bench.ok ? await bench.json() : { cases: [] };
  const fraud = bj.cases.find((c) => c.caseId === "case-planted-fraud");
  check("benchmark-cases.json planted-fraud = 4315 / 1685 / 2630", Boolean(fraud) && fraud.expected.billedTotal === 4315 && fraud.expected.flaggedOvercharge === 1685 && fraud.expected.verifiedTotal === 2630);
}

// Health
{
  const res = await req("/api/health");
  const body = await res.json().catch(() => ({}));
  check("GET /api/health -> 200 ok", res.status === 200 && body.ok === true, "HTTP " + res.status);
  check("GET /api/health Cache-Control: no-store", res.headers.get("cache-control") === "no-store");
  check("GET /api/health security headers", res.headers.get("x-content-type-options") === "nosniff" && res.headers.get("x-frame-options") === "SAMEORIGIN");
  const n = body.providers?.nebius ?? {};
  tavilyMode = body.providers?.tavily?.mode ?? "?";
  console.log("        providers: nebius=" + (n.mode ?? "?") + " (" + (n.model ?? "?") + "), tavily=" + (body.providers?.tavily?.mode ?? "?") + ", composio=" + (body.providers?.composio?.mode ?? "?"));
}

// Audits
async function audit(caseId) {
  const res = await postJson("/api/audit", { caseId });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, report: body.report ?? {}, headers: res.headers };
}
{
  const { status, report } = await audit("planted_fraud");
  const t = report.totals ?? {};
  const rules = (report.findings ?? []).map((f) => f.rule + ":" + f.lineId + "=$" + Number(f.dollarImpact).toFixed(2)).join(", ");
  check("POST /api/audit planted_fraud -> 200", status === 200, "HTTP " + status);
  check("planted_fraud verdict FLAGGED_FRAUD", report.verdict === "FLAGGED_FRAUD", report.verdict);
  check("planted_fraud billed $4,315.00", t.claimedSubtotal === 4315, String(t.claimedSubtotal));
  const findings = report.findings ?? [];
  const impacts = Object.fromEntries(findings.map((f) => [f.rule, f.dollarImpact]));
  const lineImpact = (rule, lineId) => findings.find((f) => f.rule === rule && f.lineId === lineId)?.dollarImpact;
  if (tavilyMode === "live") {
    // Live Tavily returns current market price bands, so the inflated-headlamp amount can differ
    // from the cached demo band. Check the structure instead of the cached dollar figures.
    const flagged = Number(t.recoverableOverbilling);
    const verified = Number(t.verifiedPayable);
    const inflated = Number(impacts.inflated_price);
    check("planted_fraud (live Tavily) exactly 3 flags", findings.length === 3, rules);
    check("planted_fraud (live Tavily) L4 duplicate labor $240.00", lineImpact("duplicate_labor", "L4") === 240, String(lineImpact("duplicate_labor", "L4")));
    check("planted_fraud (live Tavily) L7 phantom sensor $685.00", lineImpact("uncorroborated_item", "L7") === 685, String(lineImpact("uncorroborated_item", "L7")));
    check("planted_fraud (live Tavily) L5 inflated headlamp > $0", lineImpact("inflated_price", "L5") > 0, String(lineImpact("inflated_price", "L5")));
    check(
      "planted_fraud (live Tavily) flagged = $685 + $240 + inflated headlamp",
      Math.abs(flagged - (685 + 240 + inflated)) < 0.005,
      flagged + " vs " + (685 + 240 + inflated).toFixed(2)
    );
    check("planted_fraud (live Tavily) flagged + verified === billed $4,315.00", Math.abs(flagged + verified - 4315) < 0.005, flagged + " + " + verified);
  } else {
    check("planted_fraud flagged overcharge $1,685.00", t.recoverableOverbilling === 1685, String(t.recoverableOverbilling));
    check("planted_fraud verified payable $2,630.00", t.verifiedPayable === 2630, String(t.verifiedPayable));
    check("planted_fraud exactly 3 flags", findings.length === 3, rules);
    check("phantom sensor $685 + duplicate labor $240 + inflated headlamp $760", impacts.uncorroborated_item === 685 && impacts.duplicate_labor === 240 && impacts.inflated_price === 760);
  }
}
{
  const { status, report } = await audit("clean_claim");
  const t = report.totals ?? {};
  check("POST /api/audit clean_claim -> 200 PASS", status === 200 && report.verdict === "PASS", report.verdict);
  check("clean_claim $1,840.00 billed / $1,840.00 verified / 0 flags", t.claimedSubtotal === 1840 && t.verifiedPayable === 1840 && (report.findings ?? []).length === 0, t.claimedSubtotal + " / " + t.verifiedPayable + " / " + (report.findings ?? []).length);
}
{
  const { status, report } = await audit("partial_evidence");
  const t = report.totals ?? {};
  check("POST /api/audit partial_evidence -> 200 NEEDS_REVIEW", status === 200 && report.verdict === "NEEDS_REVIEW", report.verdict);
  check("partial_evidence $3,120.00 billed / 1 flag / $1,050.00 pending verification", t.claimedSubtotal === 3120 && (report.findings ?? []).length === 1 && t.pendingVerification === 1050, t.claimedSubtotal + " / " + (report.findings ?? []).length + " / " + t.pendingVerification);
}

// Draft note (draft-only)
{
  const res = await postJson("/api/draft-note", { claimId: "CLM-2026-089037", to: "adjuster@example.com", subject: "Smoke test draft", body: "Review findings." });
  const body = await res.json().catch(() => ({}));
  check("POST /api/draft-note -> 200 draft-only", res.status === 200 && body.draft?.sent === false && body.draft?.humanApprovalRequired === true, "HTTP " + res.status + ", mode " + body.draft?.mode);
}

// Guards
{
  const bad = await req("/api/audit", { method: "POST", headers: { "content-type": "application/json" }, body: "{bad json" });
  check("POST /api/audit invalid JSON -> 400", bad.status === 400, "HTTP " + bad.status);
  const wrong = await req("/api/audit", { method: "GET" });
  check("GET /api/audit -> 405", wrong.status === 405, "HTTP " + wrong.status);
  const big = await req("/api/audit", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ csv: "x".repeat(2 * 1024 * 1024 + 100) }) });
  check("POST /api/audit > 2 MiB -> 413", big.status === 413, "HTTP " + big.status);
  const missing = await req("/api/does-not-exist");
  check("GET /api/does-not-exist -> 404", missing.status === 404, "HTTP " + missing.status);
}

console.log("\n" + passed + " passed, " + failed + " failed");
process.exit(failed === 0 ? 0 : 1);
