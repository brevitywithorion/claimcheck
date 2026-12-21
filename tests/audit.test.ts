import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseEstimateCsv, runDeterministicAudit } from "../src/lib/audit";
import { DEMO_PRICE_CITATIONS, DEMO_VISUAL_EVIDENCE, SAMPLE_CASES } from "../src/lib/cases";
import type { ClaimPacket, NebiusVisionResult } from "../src/lib/types";

function makeVision(claimId: string): NebiusVisionResult {
  return {
    mode: "demo",
    model: "nvidia/Nemotron-3.5-Super-VL",
    endpoint: "https://api.studio.nebius.com/v1/chat/completions",
    latencyMs: 15,
    note: "test",
    evidence: DEMO_VISUAL_EVIDENCE[claimId] ?? [],
  };
}

describe("ClaimCheck deterministic audit engine", () => {
  it("catches all 4 planted fraud anomalies on CLM-2027-88412", () => {
    const packet = SAMPLE_CASES.find((c) => c.scenario === "planted_fraud")!;
    const report = runDeterministicAudit({
      packet,
      vision: makeVision(packet.claimId),
      citations: DEMO_PRICE_CITATIONS[packet.claimId],
      tavilyMode: "demo_cached_citations",
    });

    assert.equal(report.verdict, "FLAGGED_FRAUD");
    assert.ok(report.riskScore >= 80, `expected high riskScore, got ${report.riskScore}`);

    const rules = new Set(report.findings.map((f) => f.rule));
    assert.ok(rules.has("uncorroborated_item"), "must catch phantom front headlamp");
    assert.ok(rules.has("duplicate_labor"), "must catch duplicate R&I-RR-BMPR");
    assert.ok(rules.has("math_mismatch"), "must catch $120 refinish math error");
    assert.ok(rules.has("inflated_price"), "must catch inflated $640 energy absorber");

    // Exact recoverable: $890 (phantom) + $211.20 (dup labor) + $120 (math) + $380 (inflated above $260 band) = $1,601.20
    assert.equal(report.totals.recoverableOverbilling, 1601.2);
  });

  it("passes clean legitimate claim CLM-2027-88409 with zero findings", () => {
    const packet = SAMPLE_CASES.find((c) => c.scenario === "clean_claim")!;
    const report = runDeterministicAudit({
      packet,
      vision: makeVision(packet.claimId),
      citations: DEMO_PRICE_CITATIONS[packet.claimId],
      tavilyMode: "demo_cached_citations",
    });

    assert.equal(report.verdict, "PASS");
    assert.equal(report.riskScore, 0);
    assert.equal(report.findings.length, 0);
    assert.equal(report.totals.recoverableOverbilling, 0);
  });

  it("routes partial-evidence claim CLM-2027-88415 to NEEDS_REVIEW", () => {
    const packet = SAMPLE_CASES.find((c) => c.scenario === "partial_evidence")!;
    const report = runDeterministicAudit({
      packet,
      vision: makeVision(packet.claimId),
      citations: DEMO_PRICE_CITATIONS[packet.claimId],
      tavilyMode: "demo_cached_citations",
    });

    assert.equal(report.verdict, "NEEDS_REVIEW");
    assert.equal(report.totals.reviewLineCount, 2);
    assert.equal(report.totals.flaggedLineCount, 0);
    assert.ok(report.findings.every((f) => f.rule === "partial_evidence"));
  });

  it("detects overlapping labor operations (R&I + Overhaul on same panel)", () => {
    const packet: ClaimPacket = {
      claimId: "CLM-OVERLAP-1",
      title: "Overlap test",
      scenario: "custom",
      vehicle: { year: 2024, make: "Ford", model: "Escape" },
      incidentSummary: "Rear bumper hit",
      shopName: "Test Shop",
      shopLocation: "Austin, TX",
      estimateDate: "2027-02-20",
      taxRate: 0.0825,
      photos: [],
      lineItems: [
        {
          id: "O1",
          opCode: "RI-BMPR",
          description: "Rear Bumper R&I",
          category: "labor",
          panel: "Rear Bumper",
          qty: 2,
          unit: "hrs",
          unitPrice: 90,
          billedTotal: 180,
        },
        {
          id: "O2",
          opCode: "OH-BMPR",
          description: "Rear Bumper Overhaul Complete",
          category: "labor",
          panel: "Rear Bumper",
          qty: 3.5,
          unit: "hrs",
          unitPrice: 90,
          billedTotal: 315,
        },
      ],
    };

    const report = runDeterministicAudit({
      packet,
      vision: {
        mode: "demo",
        model: "nvidia/Nemotron-3.5-Super-VL",
        endpoint: "https://api.studio.nebius.com/v1/chat/completions",
        latencyMs: 5,
        note: "test",
        evidence: [
          { lineId: "O1", visualStatus: "corroborated", confidence: 0.9, observedDamage: "ok", rationale: "ok" },
          { lineId: "O2", visualStatus: "corroborated", confidence: 0.9, observedDamage: "ok", rationale: "ok" },
        ],
      },
      citations: [],
      tavilyMode: "demo_cached_citations",
    });

    assert.equal(report.verdict, "FLAGGED_FRAUD");
    assert.ok(report.findings.some((f) => f.rule === "overlapping_labor"));
    assert.equal(report.totals.recoverableOverbilling, 180);
  });

  it("parses CSV repair estimates accurately", () => {
    const csv = [
      "id,opCode,description,category,panel,qty,unit,unitPrice,billedTotal",
      'L1,R&I-RR,Rear Bumper R&I,labor,Rear Bumper,2.5,hrs,90,225',
      'L2,PART-HL,"OEM Front Headlamp, Right",part,Front Right,1,ea,$850,$850',
    ].join("\n");
    const items = parseEstimateCsv(csv);
    assert.equal(items.length, 2);
    assert.equal(items[0].billedTotal, 225);
    assert.equal(items[1].description, "OEM Front Headlamp, Right");
    assert.equal(items[1].unitPrice, 850);
  });
});
