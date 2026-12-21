import assert from "node:assert/strict";
import { describe, it } from "node:test";
import worker, { handleApiRequest, MAX_BODY_BYTES } from "../worker/index";
import { describeError, redactSecrets } from "../worker/safe";

const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  handleApiRequest(
    new Request("https://claimcheck.test" + path, {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    {},
  );

async function auditCase(caseId: string) {
  const res = await post("/api/audit", { caseId });
  assert.equal(res.status, 200);
  return (await res.json()) as { report: { verdict: string; findings: Array<{ rule: string; dollarImpact: number }>; totals: Record<string, number> } };
}

describe("ClaimCheck Worker API endpoints", () => {
  it("GET /api/health returns 200 with provider status and security headers", async () => {
    const res = await handleApiRequest(new Request("https://claimcheck.test/api/health"), {});
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
    assert.equal(res.headers.get("referrer-policy"), "strict-origin-when-cross-origin");
    assert.equal(res.headers.get("x-frame-options"), "SAMEORIGIN");
    assert.equal(res.headers.get("cache-control"), "no-store");
    const body = (await res.json()) as { ok: boolean; service: string; sampleCases: unknown[]; providers: { nebius: { mode: string } } };
    assert.equal(body.ok, true);
    assert.equal(body.service, "claimcheck");
    assert.equal(body.sampleCases.length, 3);
    assert.equal(body.providers.nebius.mode, "demo");
  });

  it("POST /api/audit planted_fraud (and benchmark alias) returns exact $1,685 flagged / $2,630 verified", async () => {
    for (const id of ["planted_fraud", "case-planted-fraud", "CLM-2026-089037"]) {
      const { report } = await auditCase(id);
      assert.equal(report.verdict, "FLAGGED_FRAUD");
      assert.equal(report.totals.claimedSubtotal, 4315);
      assert.equal(report.totals.recoverableOverbilling, 1685);
      assert.equal(report.totals.verifiedPayable, 2630);
      assert.equal(report.findings.length, 3);
    }
  });

  it("POST /api/audit clean_claim returns PASS with $1,840 and 0 flags", async () => {
    const { report } = await auditCase("clean_claim");
    assert.equal(report.verdict, "PASS");
    assert.equal(report.totals.claimedSubtotal, 1840);
    assert.equal(report.findings.length, 0);
  });

  it("POST /api/audit partial_evidence returns NEEDS_REVIEW with 1 flag on $3,120", async () => {
    const { report } = await auditCase("partial_evidence");
    assert.equal(report.verdict, "NEEDS_REVIEW");
    assert.equal(report.totals.claimedSubtotal, 3120);
    assert.equal(report.findings.length, 1);
    assert.equal(report.totals.pendingVerification, 1050);
  });

  it("POST /api/draft-note returns draft-only human-approval result", async () => {
    const res = await post("/api/draft-note", { claimId: "CLM-2026-089037", to: "adjuster@example.com", subject: "Audit Draft", body: "Review findings." });
    assert.equal(res.status, 200);
    const body = (await res.json()) as { draft: { sent: boolean; humanApprovalRequired: boolean } };
    assert.equal(body.draft.sent, false);
    assert.equal(body.draft.humanApprovalRequired, true);
  });
});

describe("ClaimCheck Worker hardening guards", () => {
  it("rejects bodies over 2 MiB with 413 (declared Content-Length)", async () => {
    const res = await post("/api/audit", { caseId: "planted_fraud" }, { "content-length": String(MAX_BODY_BYTES + 1) });
    assert.equal(res.status, 413);
  });

  it("rejects bodies over 2 MiB with 413 (actual streamed size)", async () => {
    const big = JSON.stringify({ csv: "x".repeat(MAX_BODY_BYTES + 10) });
    const req = new Request("https://claimcheck.test/api/audit", { method: "POST", headers: { "content-type": "application/json" }, body: big });
    req.headers.delete("content-length");
    const res = await handleApiRequest(req, {});
    assert.equal(res.status, 413);
  });

  it("returns 400 for invalid JSON, non-object JSON, and missing inputs", async () => {
    assert.equal((await post("/api/audit", "{not json")).status, 400);
    assert.equal((await post("/api/audit", [1, 2])).status, 400);
    assert.equal((await post("/api/audit", {})).status, 400);
    assert.equal((await post("/api/draft-note", { claimId: "x" })).status, 400);
  });

  it("returns 400 for malformed custom packets instead of 500", async () => {
    assert.equal((await post("/api/audit", { packet: { claimId: "C1", lineItems: [{ id: "L1", qty: "two" }] } })).status, 400);
    assert.equal((await post("/api/audit", { packet: { lineItems: [] } })).status, 400);
  });

  it("returns 404 for unknown caseId and unknown API routes", async () => {
    assert.equal((await post("/api/audit", { caseId: "nope" })).status, 404);
    assert.equal((await handleApiRequest(new Request("https://claimcheck.test/api/unknown"), {})).status, 404);
  });

  it("returns 405 with Allow header for wrong methods", async () => {
    const r1 = await handleApiRequest(new Request("https://claimcheck.test/api/audit", { method: "GET" }), {});
    assert.equal(r1.status, 405);
    assert.equal(r1.headers.get("allow"), "POST");
    const r2 = await handleApiRequest(new Request("https://claimcheck.test/api/health", { method: "POST" }), {});
    assert.equal(r2.status, 405);
    const r3 = await handleApiRequest(new Request("https://claimcheck.test/api/draft-note", { method: "DELETE" }), {});
    assert.equal(r3.status, 405);
  });

  it("adds security headers to static asset responses", async () => {
    const env = { ASSETS: { fetch: async () => new Response("<html></html>", { headers: { "content-type": "text/html" } }) } as unknown as Fetcher };
    const res = await worker.fetch(new Request("https://claimcheck.test/"), env);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
    assert.equal(res.headers.get("referrer-policy"), "strict-origin-when-cross-origin");
    assert.equal(res.headers.get("x-frame-options"), "SAMEORIGIN");
  });

  it("redacts secret values from provider error text", () => {
    const secret = "nb-secret-value-123";
    assert.ok(!redactSecrets("bad key " + secret, [secret]).includes(secret));
    assert.ok(!describeError(new Error("Authorization Bearer " + secret + " rejected"), [secret]).includes(secret));
    const timeout = new Error("timed out");
    timeout.name = "TimeoutError";
    assert.match(describeError(timeout), /timeout/);
  });
});
