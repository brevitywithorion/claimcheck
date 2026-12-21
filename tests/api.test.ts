import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { handleApiRequest } from "../worker/index";

describe("ClaimCheck Worker API endpoints", () => {
  it("GET /api/health returns 200 with provider status", async () => {
    const res = await handleApiRequest(new Request("https://claimcheck.test/api/health"), {});
    assert.equal(res.status, 200);
    const body = (await res.json()) as { ok: boolean; service: string; sampleCases: unknown[] };
    assert.equal(body.ok, true);
    assert.equal(body.service, "claimcheck");
    assert.equal(body.sampleCases.length, 3);
  });

  it("POST /api/audit with planted_fraud catches all planted anomalies", async () => {
    const res = await handleApiRequest(
      new Request("https://claimcheck.test/api/audit", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ caseId: "planted_fraud" }),
      }),
      {},
    );
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      report: { verdict: string; totals: { recoverableOverbilling: number }; findings: Array<{ rule: string }> };
    };
    assert.equal(body.report.verdict, "FLAGGED_FRAUD");
    assert.equal(body.report.totals.recoverableOverbilling, 1601.2);
    assert.ok(body.report.findings.some((f) => f.rule === "uncorroborated_item"));
  });

  it("POST /api/draft-note returns draft-only human-approval result", async () => {
    const res = await handleApiRequest(
      new Request("https://claimcheck.test/api/draft-note", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          claimId: "CLM-2027-88412",
          to: "adjuster@example.com",
          subject: "Audit Draft",
          body: "Review findings.",
        }),
      }),
      {},
    );
    assert.equal(res.status, 200);
    const body = (await res.json()) as { draft: { sent: boolean; humanApprovalRequired: boolean } };
    assert.equal(body.draft.sent, false);
    assert.equal(body.draft.humanApprovalRequired, true);
  });
});
