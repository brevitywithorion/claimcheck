import type {
  AuditFinding,
  AuditReport,
  ClaimPacket,
  EstimateLineItem,
  LineAuditSummary,
  LineCategory,
  NebiusVisionResult,
  PriceBandCitation,
  VisualEvidenceItem,
} from "./types";

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

const OVERLAP_PAIRS: Array<{ a: RegExp; b: RegExp; label: string }> = [
  {
    a: /\b(r&i|remove\s*&?\s*install|r\s*&\s*i)\b/i,
    b: /\b(overhaul|o\/h|replace\s+complete|full\s+assembly\s+replace)\b/i,
    label: "R&I labor overlaps with Overhaul/Full Replacement on the same panel",
  },
  {
    a: /\b(blend|refinish\s+blend)\b/i,
    b: /\b(full\s+refinish|complete\s+refinish)\b/i,
    label: "Blend labor overlaps with Full Refinish on the same panel",
  },
];

/** Expected line total: qty * unitPrice, plus laborHours * laborRate when a line bills a part and labor together. */
export function expectedLineTotal(line: EstimateLineItem): number {
  const labor = (line.laborHours ?? 0) * (line.laborRate ?? 0);
  return round2(line.qty * line.unitPrice + labor);
}

function describeFormula(line: EstimateLineItem): string {
  const parts: string[] = [];
  if (line.unitPrice !== 0 || !(line.laborHours && line.laborRate)) parts.push(line.qty + " " + line.unit + " x $" + line.unitPrice.toFixed(2));
  if (line.laborHours && line.laborRate) parts.push(line.laborHours + " hrs x $" + line.laborRate.toFixed(2));
  return parts.join(" + ");
}

function normalizeKey(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

export function runDeterministicAudit(params: {
  packet: ClaimPacket;
  vision: NebiusVisionResult;
  citations: PriceBandCitation[];
  tavilyMode: "live" | "demo_cached_citations";
  composioConfigured?: boolean;
}): AuditReport {
  const { packet, vision, citations, tavilyMode, composioConfigured = false } = params;

  const evidenceMap = new Map<string, VisualEvidenceItem>();
  for (const item of vision.evidence) {
    evidenceMap.set(item.lineId, item);
  }

  const citationMap = new Map<string, PriceBandCitation>();
  for (const cite of citations) {
    citationMap.set(cite.lineId, cite);
  }

  const findings: AuditFinding[] = [];
  const lineFindings = new Map<string, AuditFinding[]>();
  const pushFinding = (finding: AuditFinding) => {
    findings.push(finding);
    if (finding.lineId) {
      const existing = lineFindings.get(finding.lineId) ?? [];
      existing.push(finding);
      lineFindings.set(finding.lineId, existing);
    }
  };

  let findingSeq = 1;
  const nextId = () => `F-${String(findingSeq++).padStart(3, "0")}`;

  // 1. Line-item arithmetic check
  let sumBilledLines = 0;
  let sumExpectedLines = 0;
  for (const line of packet.lineItems) {
    const expectedTotal = expectedLineTotal(line);
    const billedTotal = round2(line.billedTotal);
    sumBilledLines = round2(sumBilledLines + billedTotal);
    sumExpectedLines = round2(sumExpectedLines + expectedTotal);

    const diff = round2(billedTotal - expectedTotal);
    if (Math.abs(diff) > 0.01) {
      pushFinding({
        id: nextId(),
        lineId: line.id,
        rule: "math_mismatch",
        severity: diff > 0 ? "high" : "medium",
        title: `Arithmetic mismatch on ${line.opCode}`,
        detail: `${describeFormula(line)} = $${expectedTotal.toFixed(2)}, but estimate bills $${billedTotal.toFixed(2)} (${diff > 0 ? "+" : ""}$${diff.toFixed(2)}).`,
        dollarImpact: diff > 0 ? diff : 0,
      });
    }
  }

  // 2. Subtotal reconciliation check (if claimedSubtotal supplied)
  const claimedSubtotal = packet.claimedSubtotal != null ? round2(packet.claimedSubtotal) : sumBilledLines;
  const subtotalDiff = round2(claimedSubtotal - sumBilledLines);
  if (Math.abs(subtotalDiff) > 0.02) {
    pushFinding({
      id: nextId(),
      lineId: null,
      rule: "subtotal_mismatch",
      severity: "high",
      title: "Estimate subtotal does not equal sum of line items",
      detail: `Sum of line items is $${sumBilledLines.toFixed(2)}, while estimate claims subtotal $${claimedSubtotal.toFixed(2)} (variance $${subtotalDiff.toFixed(2)}).`,
      dollarImpact: subtotalDiff > 0 ? subtotalDiff : 0,
    });
  }

  // 3. Duplicate labor/operation codes & overlapping panel operations
  const seenOpCode = new Map<string, EstimateLineItem>();
  const seenDescPanel = new Map<string, EstimateLineItem>();
  const laborByPanel = new Map<string, EstimateLineItem[]>();

  for (const line of packet.lineItems) {
    const codeKey = normalizeKey(line.opCode);
    const descPanelKey = `${normalizeKey(line.panel)}::${normalizeKey(line.description)}`;

    if (line.category === "labor" || line.category === "paint" || line.category === "diagnostic") {
      const panelKey = normalizeKey(line.panel);
      const list = laborByPanel.get(panelKey) ?? [];
      list.push(line);
      laborByPanel.set(panelKey, list);
    }

    if (codeKey && seenOpCode.has(codeKey)) {
      const first = seenOpCode.get(codeKey)!;
      pushFinding({
        id: nextId(),
        lineId: line.id,
        rule: "duplicate_labor",
        severity: "critical",
        title: `Duplicate operation code ${line.opCode}`,
        detail: `"${line.description}" (${line.id}) repeats operation code ${line.opCode} already billed on line ${first.id} ($${line.billedTotal.toFixed(2)} duplicate charge).`,
        dollarImpact: round2(line.billedTotal),
      });
    } else if (codeKey) {
      seenOpCode.set(codeKey, line);
    }

    if (descPanelKey && seenDescPanel.has(descPanelKey) && seenDescPanel.get(descPanelKey)!.opCode !== line.opCode) {
      const first = seenDescPanel.get(descPanelKey)!;
      pushFinding({
        id: nextId(),
        lineId: line.id,
        rule: "duplicate_labor",
        severity: "high",
        title: `Duplicate operation on ${line.panel}`,
        detail: `"${line.description}" (${line.id}) duplicates line ${first.id} on panel "${line.panel}" under a different code.`,
        dollarImpact: round2(line.billedTotal),
      });
    } else if (descPanelKey) {
      seenDescPanel.set(descPanelKey, line);
    }
  }

  for (const [panelKey, panelLines] of laborByPanel.entries()) {
    if (panelLines.length < 2) continue;
    for (let i = 0; i < panelLines.length; i++) {
      for (let j = i + 1; j < panelLines.length; j++) {
        const l1 = panelLines[i];
        const l2 = panelLines[j];
        if (normalizeKey(l1.opCode) === normalizeKey(l2.opCode)) continue; // already caught as exact duplicate
        const text1 = `${l1.opCode} ${l1.description}`;
        const text2 = `${l2.opCode} ${l2.description}`;
        for (const pair of OVERLAP_PAIRS) {
          if ((pair.a.test(text1) && pair.b.test(text2)) || (pair.b.test(text1) && pair.a.test(text2))) {
            const smaller = l1.billedTotal <= l2.billedTotal ? l1 : l2;
            pushFinding({
              id: nextId(),
              lineId: smaller.id,
              rule: "overlapping_labor",
              severity: "high",
              title: `Overlapping labor on ${smaller.panel}`,
              detail: `${pair.label} (lines ${l1.id} & ${l2.id} on panel "${panelKey}"). Potential overlap charge: $${smaller.billedTotal.toFixed(2)}.`,
              dollarImpact: round2(smaller.billedTotal),
            });
          }
        }
      }
    }
  }

  // 4. Visual evidence grounding check (from Nemotron 3.5 Super VL)
  for (const line of packet.lineItems) {
    const ev = evidenceMap.get(line.id);
    if (!ev) continue;
    if (ev.visualStatus === "uncorroborated") {
      pushFinding({
        id: nextId(),
        lineId: line.id,
        rule: "uncorroborated_item",
        severity: "critical",
        title: `Uncorroborated / phantom item: ${line.description}`,
        detail: `Nemotron 3.5 Super VL (${Math.round(ev.confidence * 100)}% conf.) found no visual damage supporting this line: ${ev.rationale}`,
        dollarImpact: round2(line.billedTotal),
      });
    } else if (ev.visualStatus === "partial") {
      pushFinding({
        id: nextId(),
        lineId: line.id,
        rule: "partial_evidence",
        severity: "medium",
        title: `Insufficient photo evidence: ${line.description}`,
        detail: `Nemotron 3.5 Super VL (${Math.round(ev.confidence * 100)}% conf.) requires supplemental field photo or scan: ${ev.rationale}`,
        dollarImpact: 0,
      });
    }
  }

  // 5. Cited price-band variance check (from Tavily)
  for (const line of packet.lineItems) {
    const cite = citationMap.get(line.id);
    if (!cite) continue;
    const threshold = round2(cite.bandHigh);
    if (line.unitPrice > threshold) {
      const unitOver = round2(line.unitPrice - cite.bandHigh);
      const totalOver = round2(unitOver * line.qty);
      pushFinding({
        id: nextId(),
        lineId: line.id,
        rule: "inflated_price",
        severity: totalOver >= 150 ? "high" : "medium",
        title: `Price above cited market band: ${line.description}`,
        detail: `Billed $${line.unitPrice.toFixed(2)}/${cite.unit} vs. cited range $${cite.bandLow.toFixed(2)}–$${cite.bandHigh.toFixed(2)} (${cite.sourceTitle}). Variance above high band: $${totalOver.toFixed(2)}.`,
        dollarImpact: totalOver,
        citationUrl: cite.sourceUrl,
      });
    }
  }

  // 6. Per-line summary with capped recoverable amount (prevents double-counting a phantom + inflated line)
  const lines: LineAuditSummary[] = [];
  let totalRecoverable = subtotalDiff > 0.02 ? subtotalDiff : 0;
  let flaggedLineCount = 0;
  let reviewLineCount = 0;
  let verifiedLineCount = 0;
  let pendingVerification = 0;

  for (const line of packet.lineItems) {
    const expectedTotal = expectedLineTotal(line);
    const ev = evidenceMap.get(line.id) ?? {
      lineId: line.id,
      visualStatus: "partial" as const,
      confidence: 0.5,
      observedDamage: "Not evaluated",
      rationale: "No vision assessment returned for this line item.",
    };
    const lFindings = lineFindings.get(line.id) ?? [];
    const rawImpact = lFindings.reduce((acc, f) => acc + f.dollarImpact, 0);
    const recoverableAmount = round2(Math.min(line.billedTotal, rawImpact));
    totalRecoverable = round2(totalRecoverable + recoverableAmount);

    const hasCriticalOrHigh = lFindings.some((f) => f.severity === "critical" || f.severity === "high");
    const hasMedium = lFindings.some((f) => f.severity === "medium");
    const status: LineAuditSummary["status"] = hasCriticalOrHigh
      ? "flagged"
      : hasMedium || ev.visualStatus === "partial"
        ? "review"
        : "verified";

    if (status === "flagged") flaggedLineCount++;
    else if (status === "review") {
      reviewLineCount++;
      if (lFindings.some((f) => f.rule === "partial_evidence")) pendingVerification = round2(pendingVerification + line.billedTotal);
    }
    else verifiedLineCount++;

    lines.push({
      lineId: line.id,
      opCode: line.opCode,
      description: line.description,
      category: line.category,
      panel: line.panel,
      qty: line.qty,
      unitPrice: line.unitPrice,
      expectedTotal,
      pricingLabel: describeFormula(line),
      billedTotal: round2(line.billedTotal),
      visualStatus: ev.visualStatus,
      visualConfidence: ev.confidence,
      visualRationale: ev.rationale,
      priceBand: citationMap.get(line.id),
      status,
      findings: lFindings,
      recoverableAmount,
    });
  }

  // 7. Compute risk score & verdict
  let riskScore = 0;
  for (const f of findings) {
    if (f.severity === "critical") riskScore += 32;
    else if (f.severity === "high") riskScore += 20;
    else if (f.severity === "medium") riskScore += 12;
    else riskScore += 4;
  }
  riskScore = Math.min(100, riskScore);

  const hasFraudSignal = findings.some(
    (f) =>
      f.rule === "uncorroborated_item" ||
      f.rule === "duplicate_labor" ||
      f.rule === "overlapping_labor" ||
      f.rule === "math_mismatch" ||
      f.rule === "inflated_price",
  );
  const verdict: AuditReport["verdict"] = hasFraudSignal
    ? "FLAGGED_FRAUD"
    : reviewLineCount > 0 || findings.length > 0
      ? "NEEDS_REVIEW"
      : "PASS";

  const claimedTotal =
    packet.claimedTotal != null
      ? round2(packet.claimedTotal)
      : round2(claimedSubtotal * (1 + packet.taxRate));
  const recommendedSubtotal = round2(Math.max(0, claimedSubtotal - totalRecoverable));

  const draftAuditNote = buildAuditNoteDraft({
    packet,
    verdict,
    riskScore,
    claimedSubtotal,
    recommendedSubtotal,
    totalRecoverable,
    findings,
  });

  return {
    claimId: packet.claimId,
    auditedAt: new Date().toISOString(),
    verdict,
    riskScore,
    totals: {
      claimedSubtotal,
      computedSubtotal: sumExpectedLines,
      claimedTotal,
      recommendedSubtotal,
      recoverableOverbilling: totalRecoverable,
      verifiedPayable: round2(Math.max(0, claimedSubtotal - totalRecoverable)),
      pendingVerification,
      flaggedLineCount,
      reviewLineCount,
      verifiedLineCount,
    },
    providers: {
      nebius: {
        mode: vision.mode,
        model: vision.model,
        endpoint: vision.endpoint,
        latencyMs: vision.latencyMs,
        note: vision.note,
      },
      tavily: {
        mode: tavilyMode,
        citationsCount: citations.length,
        note:
          tavilyMode === "live"
            ? "Live market price bands fetched from Tavily Search API."
            : "Demo mode: using clearly labeled cached OEM & industry reference citations (set TAVILY_API_KEY for live web search).",
      },
      composio: {
        mode: composioConfigured ? "live_draft" : "preview_draft",
        humanApprovalRequired: true,
        note: composioConfigured
          ? "Composio runtime ready — creates draft-only adjuster note awaiting human approval."
          : "Preview draft mode (set COMPOSIO_API_KEY to save human-approved drafts via Composio).",
      },
    },
    findings,
    lines,
    draftAuditNote,
  };
}

function buildAuditNoteDraft(params: {
  packet: ClaimPacket;
  verdict: AuditReport["verdict"];
  riskScore: number;
  claimedSubtotal: number;
  recommendedSubtotal: number;
  totalRecoverable: number;
  findings: AuditFinding[];
}) {
  const { packet, verdict, riskScore, claimedSubtotal, recommendedSubtotal, totalRecoverable, findings } = params;
  const v = packet.vehicle;
  const vehicleLabel = `${v.year} ${v.make} ${v.model}${v.trim ? " " + v.trim : ""}`;
  const subject = `[DRAFT — HUMAN APPROVAL REQUIRED] ClaimCheck Audit: ${packet.claimId} (${verdict}) — ${vehicleLabel}`;

  const findingLines =
    findings.length === 0
      ? ["- All estimate line items visually corroborated, mathematically accurate, and within cited price bands."]
      : findings.map(
          (f) =>
            `- [${f.severity.toUpperCase()} | ${f.rule}] ${f.title}: ${f.detail}${f.citationUrl ? ` (Source: ${f.citationUrl})` : ""}`,
        );

  const body = [
    `CLAIMCHECK EVIDENCE AUDIT MEMO (DRAFT — REQUIRES ADJUSTER REVIEW & APPROVAL)`,
    `===========================================================================`,
    `Claim ID: ${packet.claimId}`,
    `Vehicle: ${vehicleLabel}${v.vin ? ` (VIN: ${v.vin})` : ""}`,
    `Repair Facility: ${packet.shopName} (${packet.shopLocation})`,
    `Audit Verdict: ${verdict} (Risk Score: ${riskScore}/100)`,
    `Claimed Subtotal: $${claimedSubtotal.toFixed(2)}`,
    `Recommended Subtotal: $${recommendedSubtotal.toFixed(2)}`,
    `Identified Recoverable Overbilling: $${totalRecoverable.toFixed(2)}`,
    ``,
    `FINDINGS:`,
    ...findingLines,
    ``,
    `NEXT STEP: Adjuster must verify highlighted claim photos and approve before any shop counter-estimate or claim file write-back.`,
  ].join("\n");

  return {
    subject,
    to: "adjuster-review@carrier-claims.example",
    body,
    approvalNotice: "Draft only — ClaimCheck never sends external communications or writes back to claim systems without explicit human approval.",
  };
}

/**
 * Parse a simple CSV repair estimate into EstimateLineItem[].
 * Expected header: id,opCode,description,category,panel,qty,unit,unitPrice,billedTotal
 */
export function parseEstimateCsv(csvText: string): EstimateLineItem[] {
  const rawLines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (rawLines.length < 2) {
    throw new Error("CSV must contain a header row and at least one line item.");
  }

  const parseRow = (row: string): string[] => {
    const out: string[] = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < row.length; i++) {
      const ch = row[i];
      if (ch === '"') {
        if (inQuotes && row[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === "," && !inQuotes) {
        out.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const headers = parseRow(rawLines[0]).map((h) => h.toLowerCase());
  const col = (name: string) => headers.indexOf(name.toLowerCase());

  const validCategories = new Set<LineCategory>(["part", "labor", "paint", "sublet", "diagnostic"]);
  const items: EstimateLineItem[] = [];

  for (let i = 1; i < rawLines.length; i++) {
    const cells = parseRow(rawLines[i]);
    const get = (name: string, fallback = "") => {
      const idx = col(name);
      return idx >= 0 && idx < cells.length ? cells[idx] : fallback;
    };
    const qty = Number(get("qty", "1"));
    const unitPrice = Number(get("unitPrice", "0").replace(/[$,]/g, ""));
    const billedRaw = get("billedTotal", "");
    const billedTotal = billedRaw ? Number(billedRaw.replace(/[$,]/g, "")) : round2(qty * unitPrice);
    const catRaw = get("category", "part").toLowerCase() as LineCategory;

    items.push({
      id: get("id", `L${i}`) || `L${i}`,
      opCode: get("opCode", `OP-${i}`) || `OP-${i}`,
      description: get("description", `Line Item ${i}`),
      category: validCategories.has(catRaw) ? catRaw : "part",
      panel: get("panel", "General"),
      qty: Number.isFinite(qty) ? qty : 1,
      unit: get("unit", catRaw === "labor" || catRaw === "paint" ? "hrs" : "ea"),
      unitPrice: Number.isFinite(unitPrice) ? unitPrice : 0,
      billedTotal: Number.isFinite(billedTotal) ? billedTotal : 0,
      partNumber: get("partNumber", "") || undefined,
    });
  }

  return items;
}
