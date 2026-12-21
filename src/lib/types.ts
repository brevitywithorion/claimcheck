export type LineCategory = "part" | "labor" | "paint" | "sublet" | "diagnostic";

export interface EstimateLineItem {
  id: string;
  opCode: string;
  description: string;
  category: LineCategory;
  panel: string;
  qty: number;
  unit: string;
  unitPrice: number;
  billedTotal: number;
  /** Optional labor component when a line bills both a part and labor: lineTotal = qty*unitPrice + laborHours*laborRate */
  laborHours?: number;
  laborRate?: number;
  /** Original estimate category label (e.g. "Materials", "Sublet") when imported from an estimate */
  estimateCategory?: string;
  partNumber?: string;
}

export interface ClaimPhoto {
  id: string;
  label: string;
  angle: string;
  url?: string;
  dataUrl?: string;
  caption: string;
  /** Optional bounding boxes in normalized 0..100 coordinates for visual grounding overlays */
  annotations?: Array<{
    lineId: string;
    label: string;
    status: "corroborated" | "uncorroborated" | "partial";
    x: number;
    y: number;
    w: number;
    h: number;
  }>;
}

export interface ClaimPacket {
  claimId: string;
  /** Benchmark kit case id (e.g. "case-planted-fraud") when sourced from public/media/benchmark-cases.json */
  benchmarkCaseId?: string;
  title: string;
  scenario: "planted_fraud" | "clean_claim" | "partial_evidence" | "custom";
  vehicle: {
    year: number;
    make: string;
    model: string;
    trim?: string;
    vin?: string;
  };
  incidentSummary: string;
  shopName: string;
  shopLocation: string;
  estimateDate: string;
  inspectionCard?: string;
  estimatePdf?: string;
  taxRate: number;
  claimedSubtotal?: number;
  claimedTotal?: number;
  photos: ClaimPhoto[];
  lineItems: EstimateLineItem[];
}

export type VisualStatus = "corroborated" | "uncorroborated" | "partial";

export interface VisualEvidenceItem {
  lineId: string;
  visualStatus: VisualStatus;
  confidence: number;
  observedDamage: string;
  photoId?: string;
  rationale: string;
}

export interface NebiusVisionResult {
  mode: "live" | "demo";
  model: string;
  endpoint: string;
  latencyMs: number;
  note: string;
  evidence: VisualEvidenceItem[];
  /** Number of image_url content parts sent to Nemotron VL (live mode). */
  imagesSent?: number;
  /** Of imagesSent, how many were inlined as base64 data URIs. */
  imagesInlined?: number;
}

export interface PriceBandCitation {
  lineId: string;
  query: string;
  bandLow: number;
  bandHigh: number;
  currency: "USD";
  unit: string;
  sourceTitle: string;
  sourceUrl: string;
  snippet: string;
  mode: "live" | "demo_cached_citations";
}

export type FindingSeverity = "critical" | "high" | "medium" | "info";
export type FindingRule =
  | "math_mismatch"
  | "subtotal_mismatch"
  | "duplicate_labor"
  | "overlapping_labor"
  | "uncorroborated_item"
  | "partial_evidence"
  | "inflated_price";

export interface AuditFinding {
  id: string;
  lineId: string | null;
  rule: FindingRule;
  severity: FindingSeverity;
  title: string;
  detail: string;
  dollarImpact: number;
  citationUrl?: string;
}

export interface LineAuditSummary {
  lineId: string;
  opCode: string;
  description: string;
  category: LineCategory;
  panel: string;
  qty: number;
  unitPrice: number;
  expectedTotal: number;
  /** Human-readable pricing formula, e.g. "3 hrs x $80.00" or "1 ea x $548.00 + 2 hrs x $68.50" */
  pricingLabel?: string;
  billedTotal: number;
  visualStatus: VisualStatus;
  visualConfidence: number;
  visualRationale: string;
  priceBand?: PriceBandCitation;
  status: "verified" | "flagged" | "review";
  findings: AuditFinding[];
  recoverableAmount: number;
}

export interface AuditReport {
  claimId: string;
  auditedAt: string;
  verdict: "PASS" | "NEEDS_REVIEW" | "FLAGGED_FRAUD";
  riskScore: number;
  totals: {
    claimedSubtotal: number;
    computedSubtotal: number;
    claimedTotal: number;
    recommendedSubtotal: number;
    recoverableOverbilling: number;
    /** claimedSubtotal - recoverableOverbilling (verified payable amount) */
    verifiedPayable: number;
    /** Sum of billed amounts on lines awaiting supplemental photo evidence (not counted as overcharge) */
    pendingVerification: number;
    flaggedLineCount: number;
    reviewLineCount: number;
    verifiedLineCount: number;
  };
  providers: {
    nebius: {
      mode: "live" | "demo";
      model: string;
      endpoint: string;
      latencyMs: number;
      note: string;
    };
    tavily: {
      mode: "live" | "demo_cached_citations";
      citationsCount: number;
      note: string;
    };
    composio: {
      mode: "live_draft" | "preview_draft";
      humanApprovalRequired: true;
      note: string;
    };
  };
  findings: AuditFinding[];
  lines: LineAuditSummary[];
  draftAuditNote: {
    subject: string;
    to: string;
    body: string;
    approvalNotice: string;
  };
}

export interface ComposioDraftResult {
  mode: "live_draft" | "preview_draft";
  humanApprovalRequired: true;
  sent: false;
  action: string;
  draftId: string;
  subject: string;
  to: string;
  body: string;
  note: string;
}
