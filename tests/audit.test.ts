import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { expectedLineTotal, parseEstimateCsv, runDeterministicAudit } from "../src/lib/audit";
import { DEMO_PRICE_CITATIONS, DEMO_VISUAL_EVIDENCE, SAMPLE_CASES } from "../src/lib/cases";
import type { ClaimPacket, NebiusVisionResult } from "../src/lib/types";

function makeVision(claimId: string): NebiusVisionResult {
  return {
    mode: "demo",
    model: "nvidia/Nemotron-3.5-Super-VL",
    endpoint: "https://api.tokenfactory.nebius.com/v1/chat/completions",
    latencyMs: 15,
    note: "test",
    evidence: DEMO_VISUAL_EVIDENCE[claimId] ?? [],
  };
}

function audit(packet: ClaimPacket) {
  return runDeterministicAudit({
    packet,
    vision: makeVision(packet.claimId),
    citations: DEMO_PRICE_CITATIONS[packet.claimId] ?? [],
    tavilyMode: "demo_cached_citations",
  });
}

const byScenario = (s: string) => SAMPLE_CASES.find((c) => c.scenario === s)!;
const benchmark = JSON.parse(readFileSync(new URL("../public/media/benchmark-cases.json", import.meta.url), "utf8")) as {
  cases: Array<{ caseId: string; expected: { billedTotal: number; verifiedTotal: number | null; flaggedOvercharge: number; flagCount: number } }>;
};

describe("ClaimCheck deterministic audit engine — penny-exact benchmark alignment", () => {
  it("planted-fraud benchmark: $4,315.00 billed / $1,685.00 flagged / $2,630.00 verified payable across exactly 3 flags", () => {
    const report = audit(byScenario("planted_fraud"));
    assert.equal(report.verdict, "FLAGGED_FRAUD");
    assert.equal(report.totals.claimedSubtotal, 4315);
    assert.equal(report.totals.recoverableOverbilling, 1685);
    assert.equal(report.totals.verifiedPayable, 2630);
    assert.equal(report.findings.length, 3);
    assert.equal(report.totals.flaggedLineCount, 3);

    const byRule = Object.fromEntries(report.findings.map((f) => [f.rule, f]));
    assert.equal(byRule.uncorroborated_item.lineId, "L7");
    assert.equal(byRule.uncorroborated_item.dollarImpact, 685);
    assert.equal(byRule.duplicate_labor.lineId, "L4");
    assert.equal(byRule.duplicate_labor.dollarImpact, 240);
    assert.equal(byRule.inflated_price.lineId, "L5");
    assert.equal(byRule.inflated_price.dollarImpact, 760);
  });

  it("clean benchmark: $1,840.00 billed / $1,840.00 verified / 0 flags", () => {
    const report = audit(byScenario("clean_claim"));
    assert.equal(report.verdict, "PASS");
    assert.equal(report.totals.claimedSubtotal, 1840);
    assert.equal(report.totals.recoverableOverbilling, 0);
    assert.equal(report.totals.verifiedPayable, 1840);
    assert.equal(report.findings.length, 0);
    assert.equal(report.lines.length, 18);
  });

  it("partial-evidence benchmark: $3,120.00 billed, NEEDS_REVIEW, 1 flag on roof PDR ($1,050.00 pending)", () => {
    const report = audit(byScenario("partial_evidence"));
    assert.equal(report.verdict, "NEEDS_REVIEW");
    assert.equal(report.totals.claimedSubtotal, 3120);
    assert.equal(report.totals.recoverableOverbilling, 0);
    assert.equal(report.findings.length, 1);
    assert.equal(report.findings[0].rule, "partial_evidence");
    assert.equal(report.findings[0].lineId, "L3");
    assert.equal(report.totals.pendingVerification, 1050);
  });

  it("default cases match public/media/benchmark-cases.json ground truth and bundled estimate files line by line", () => {
    for (const c of SAMPLE_CASES) {
      const gt = benchmark.cases.find((b) => b.caseId === c.benchmarkCaseId)!;
      assert.ok(gt, "benchmark entry for " + c.benchmarkCaseId);
      const est = JSON.parse(readFileSync(new URL("../public/media/estimates/" + c.benchmarkCaseId + "-estimate.json", import.meta.url), "utf8")) as {
        lineItems: Array<{ lineNo: number; code: string; lineTotal: number }>;
        totals: { subtotal: number };
      };
      assert.equal(c.lineItems.length, est.lineItems.length);
      for (const l of est.lineItems) {
        const line = c.lineItems.find((x) => x.id === "L" + l.lineNo)!;
        assert.equal(line.opCode, l.code);
        assert.equal(line.billedTotal, l.lineTotal);
        assert.equal(expectedLineTotal(line), l.lineTotal, c.claimId + " line " + l.lineNo + " formula");
      }
      const report = audit(c);
      assert.equal(report.totals.claimedSubtotal, gt.expected.billedTotal);
      assert.equal(report.totals.recoverableOverbilling, gt.expected.flaggedOvercharge);
      assert.equal(report.findings.length, gt.expected.flagCount);
      if (gt.expected.verifiedTotal != null) assert.equal(report.totals.verifiedPayable, gt.expected.verifiedTotal);
    }
  });
});

describe("ClaimCheck deterministic audit engine — rule coverage", () => {
  const base = (lineItems: ClaimPacket["lineItems"]): ClaimPacket => ({
    claimId: "CLM-TEST",
    title: "test",
    scenario: "custom",
    vehicle: { year: 2024, make: "Ford", model: "Escape" },
    incidentSummary: "Rear bumper hit",
    shopName: "Test Shop",
    shopLocation: "Austin, TX",
    estimateDate: "2027-02-20",
    taxRate: 0,
    photos: [],
    lineItems,
  });
  const vision = (ids: string[]): NebiusVisionResult => ({
    mode: "demo",
    model: "nvidia/Nemotron-3.5-Super-VL",
    endpoint: "https://api.tokenfactory.nebius.com/v1/chat/completions",
    latencyMs: 5,
    note: "test",
    evidence: ids.map((lineId) => ({ lineId, visualStatus: "corroborated" as const, confidence: 0.9, observedDamage: "ok", rationale: "ok" })),
  });

  it("detects overlapping labor operations (R&I + Overhaul on same panel)", () => {
    const packet = base([
      { id: "O1", opCode: "RI-BMPR", description: "Rear Bumper R&I", category: "labor", panel: "Rear Bumper", qty: 2, unit: "hrs", unitPrice: 90, billedTotal: 180 },
      { id: "O2", opCode: "OH-BMPR", description: "Rear Bumper Overhaul Complete", category: "labor", panel: "Rear Bumper", qty: 3.5, unit: "hrs", unitPrice: 90, billedTotal: 315 },
    ]);
    const report = runDeterministicAudit({ packet, vision: vision(["O1", "O2"]), citations: [], tavilyMode: "demo_cached_citations" });
    assert.equal(report.verdict, "FLAGGED_FRAUD");
    assert.ok(report.findings.some((f) => f.rule === "overlapping_labor"));
    assert.equal(report.totals.recoverableOverbilling, 180);
  });

  it("detects line-item arithmetic errors (qty x unitPrice != billedTotal)", () => {
    const packet = base([
      { id: "M1", opCode: "RFN-QTR", description: "Quarter refinish", category: "paint", panel: "Quarter", qty: 3.5, unit: "hrs", unitPrice: 92, billedTotal: 442 },
    ]);
    const report = runDeterministicAudit({ packet, vision: vision(["M1"]), citations: [], tavilyMode: "demo_cached_citations" });
    const f = report.findings.find((x) => x.rule === "math_mismatch");
    assert.ok(f);
    assert.equal(f!.dollarImpact, 120);
  });

  it("handles part + labor lines (qty*unitPrice + laborHours*laborRate)", () => {
    const line = { id: "P1", opCode: "PSNS", description: "Sensor", category: "part" as const, panel: "Rear", qty: 1, unit: "ea", unitPrice: 548, laborHours: 2, laborRate: 68.5, billedTotal: 685 };
    assert.equal(expectedLineTotal(line), 685);
    const report = runDeterministicAudit({ packet: base([line]), vision: vision(["P1"]), citations: [], tavilyMode: "demo_cached_citations" });
    assert.equal(report.findings.length, 0);
  });

  it("parses CSV repair estimates accurately", () => {
    const csv = [
      "id,opCode,description,category,panel,qty,unit,unitPrice,billedTotal",
      "L1,R&I-RR,Rear Bumper R&I,labor,Rear Bumper,2.5,hrs,90,225",
      'L2,PART-HL,"OEM Front Headlamp, Right",part,Front Right,1,ea,$850,$850',
    ].join("\n");
    const items = parseEstimateCsv(csv);
    assert.equal(items.length, 2);
    assert.equal(items[0].billedTotal, 225);
    assert.equal(items[1].description, "OEM Front Headlamp, Right");
    assert.equal(items[1].unitPrice, 850);
  });
});
