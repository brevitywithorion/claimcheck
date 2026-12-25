import { parseEstimateCsv, runDeterministicAudit } from "../src/lib/audit";
import { SAMPLE_CASES } from "../src/lib/cases";
import type { ClaimPacket, EstimateLineItem } from "../src/lib/types";
import { createHumanApprovedAuditDraft, type ComposioEnv } from "./composio";
import { analyzeClaimPhotosWithNebius, type NebiusEnv } from "./nebius";
import { fetchPriceCitationsWithTavily, type TavilyEnv } from "./tavily";

export interface Env extends NebiusEnv, TavilyEnv, ComposioEnv {
  ASSETS?: Fetcher;
}

/** Maximum accepted JSON/CSV request body for /api/* (2 MiB). */
export const MAX_BODY_BYTES = 2 * 1024 * 1024;

export const SECURITY_HEADERS: Record<string, string> = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "x-frame-options": "SAMEORIGIN",
};

const API_HEADERS: Record<string, string> = {
  ...SECURITY_HEADERS,
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type, authorization",
  "cache-control": "no-store",
};

function json(data: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return Response.json(data, { status, headers: { ...API_HEADERS, ...extra } });
}

function methodNotAllowed(allowed: string[]): Response {
  return json({ error: "Method not allowed", allowed }, 405, { allow: allowed.join(", ") });
}

/** Attach security headers to any response (static assets included) without mutating immutable headers. */
export function withSecurityHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) headers.set(k, v);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

type BodyResult = { ok: true; text: string } | { ok: false; response: Response };

/** Read a request body with a strict byte cap, rejecting early on Content-Length and on actual size. */
async function readBodyLimited(request: Request): Promise<BodyResult> {
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
    return { ok: false, response: json({ error: "Request body too large", maxBytes: MAX_BODY_BYTES }, 413) };
  }
  if (!request.body) return { ok: true, text: "" };
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      total += value.byteLength;
      if (total > MAX_BODY_BYTES) {
        await reader.cancel().catch(() => undefined);
        return { ok: false, response: json({ error: "Request body too large", maxBytes: MAX_BODY_BYTES }, 413) };
      }
      chunks.push(value);
    }
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }
  return { ok: true, text: new TextDecoder().decode(merged) };
}

async function readJsonObject(request: Request): Promise<{ ok: true; body: Record<string, unknown> } | { ok: false; response: Response }> {
  const read = await readBodyLimited(request);
  if (!read.ok) return read;
  let parsed: unknown;
  try {
    parsed = JSON.parse(read.text);
  } catch {
    return { ok: false, response: json({ error: "Invalid JSON body" }, 400) };
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, response: json({ error: "JSON body must be an object" }, 400) };
  }
  return { ok: true, body: parsed as Record<string, unknown> };
}

function findCaseById(caseId: string): ClaimPacket | undefined {
  const key = caseId.toLowerCase();
  return SAMPLE_CASES.find(
    (c) => c.claimId.toLowerCase() === key || c.scenario === key || c.benchmarkCaseId?.toLowerCase() === key,
  );
}

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/** Validate a client-supplied packet so malformed input yields 400 instead of a 500. */
function validatePacket(packet: Record<string, unknown>): string | null {
  if (typeof packet.claimId !== "string" || !packet.claimId.trim()) return "packet.claimId must be a non-empty string";
  if (!Array.isArray(packet.lineItems) || packet.lineItems.length === 0) return "packet.lineItems must be a non-empty array";
  if (packet.lineItems.length > 500) return "packet.lineItems is limited to 500 lines";
  for (const [i, raw] of packet.lineItems.entries()) {
    if (!raw || typeof raw !== "object") return "packet.lineItems[" + i + "] must be an object";
    const l = raw as Record<string, unknown>;
    if (typeof l.id !== "string" || !l.id) return "packet.lineItems[" + i + "].id must be a string";
    for (const field of ["qty", "unitPrice", "billedTotal"]) {
      if (!isFiniteNumber(l[field])) return "packet.lineItems[" + i + "]." + field + " must be a finite number";
    }
    for (const field of ["laborHours", "laborRate"]) {
      if (l[field] !== undefined && !isFiniteNumber(l[field])) return "packet.lineItems[" + i + "]." + field + " must be a finite number";
    }
    for (const field of ["opCode", "description", "panel", "unit"]) {
      if (l[field] !== undefined && typeof l[field] !== "string") return "packet.lineItems[" + i + "]." + field + " must be a string";
    }
  }
  if (packet.photos !== undefined && !Array.isArray(packet.photos)) return "packet.photos must be an array";
  if (Array.isArray(packet.photos) && packet.photos.length > 12) return "packet.photos is limited to 12 photos";
  if (packet.vehicle !== undefined && (typeof packet.vehicle !== "object" || packet.vehicle === null)) return "packet.vehicle must be an object";
  for (const field of ["taxRate", "claimedSubtotal", "claimedTotal"]) {
    if (packet[field] !== undefined && !isFiniteNumber(packet[field])) return "packet." + field + " must be a finite number";
  }
  return null;
}

function normalizePacket(raw: Record<string, unknown>): ClaimPacket {
  const lineItems = (raw.lineItems as Array<Record<string, unknown>>).map((l, i) => ({
    ...(l as unknown as EstimateLineItem),
    opCode: typeof l.opCode === "string" ? l.opCode : "OP-" + (i + 1),
    description: typeof l.description === "string" ? l.description : "Line " + (i + 1),
    panel: typeof l.panel === "string" ? l.panel : "General",
    unit: typeof l.unit === "string" ? l.unit : "ea",
    category: (["part", "labor", "paint", "sublet", "diagnostic"].includes(String(l.category)) ? l.category : "part") as EstimateLineItem["category"],
  }));
  const v = (raw.vehicle && typeof raw.vehicle === "object" ? raw.vehicle : {}) as Record<string, unknown>;
  return {
    ...(raw as unknown as ClaimPacket),
    claimId: String(raw.claimId).trim().slice(0, 80),
    title: typeof raw.title === "string" ? raw.title : "Custom Claim Packet",
    scenario: "custom",
    vehicle: {
      year: isFiniteNumber(v.year) ? v.year : 2024,
      make: typeof v.make === "string" ? v.make : "Custom",
      model: typeof v.model === "string" ? v.model : "Vehicle",
      ...(typeof v.vin === "string" ? { vin: v.vin } : {}),
    },
    incidentSummary: typeof raw.incidentSummary === "string" ? raw.incidentSummary : "Custom claim packet submitted via workbench.",
    shopName: typeof raw.shopName === "string" ? raw.shopName : "Submitted Estimate Shop",
    shopLocation: typeof raw.shopLocation === "string" ? raw.shopLocation : "US",
    estimateDate: typeof raw.estimateDate === "string" ? raw.estimateDate : new Date().toISOString().slice(0, 10),
    taxRate: isFiniteNumber(raw.taxRate) ? raw.taxRate : 0,
    photos: Array.isArray(raw.photos)
      ? (raw.photos as Array<Record<string, unknown>>).filter((p) => p && typeof p === "object").map((p, i) => ({
          id: typeof p.id === "string" ? p.id : "UP-" + (i + 1),
          label: typeof p.label === "string" ? p.label : "Photo " + (i + 1),
          angle: typeof p.angle === "string" ? p.angle : "custom_upload",
          caption: typeof p.caption === "string" ? p.caption : "",
          ...(typeof p.url === "string" ? { url: p.url } : {}),
          ...(typeof p.dataUrl === "string" ? { dataUrl: p.dataUrl } : {}),
          ...(Array.isArray(p.annotations) ? { annotations: p.annotations as ClaimPacket["photos"][number]["annotations"] } : {}),
        }))
      : [],
    lineItems,
  };
}

const ROUTES: Record<string, string[]> = {
  "/api/health": ["GET", "HEAD"],
  "/healthz": ["GET", "HEAD"],
  "/api/cases": ["GET", "HEAD"],
  "/api/audit": ["POST"],
  "/api/draft-note": ["POST"],
};

export async function handleApiRequest(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const method = request.method.toUpperCase();

  if (method === "OPTIONS") {
    return new Response(null, { status: 204, headers: API_HEADERS });
  }

  const allowed = ROUTES[path];
  if (!allowed) return json({ error: "Not found", path }, 404);
  if (!allowed.includes(method)) return methodNotAllowed(allowed);

  if (path === "/api/health" || path === "/healthz") {
    return json({
      ok: true,
      service: "claimcheck",
      version: "1.1.0",
      providers: {
        nebius: {
          configured: Boolean(env.NEBIUS_API_KEY?.trim()),
          mode: env.NEBIUS_API_KEY?.trim() ? "live" : "demo",
          model: env.NEBIUS_MODEL || "nvidia/Nemotron-3.5-Super-VL",
          endpoint: (env.NEBIUS_BASE_URL || "https://api.tokenfactory.nebius.com/v1").replace(/\/+$/, "") + "/chat/completions",
        },
        tavily: {
          configured: Boolean(env.TAVILY_API_KEY?.trim()),
          mode: env.TAVILY_API_KEY?.trim() ? "live" : "demo_cached_citations",
        },
        composio: {
          configured: Boolean(env.COMPOSIO_API_KEY?.trim()),
          mode: "draft_only_human_approved",
        },
      },
      limits: { maxBodyBytes: MAX_BODY_BYTES },
      sampleCases: SAMPLE_CASES.map((c) => ({
        claimId: c.claimId,
        benchmarkCaseId: c.benchmarkCaseId,
        scenario: c.scenario,
        title: c.title,
      })),
    });
  }

  if (path === "/api/cases") {
    return json({ cases: SAMPLE_CASES });
  }

  if (path === "/api/audit") {
    const parsed = await readJsonObject(request);
    if (!parsed.ok) return parsed.response;
    const body = parsed.body;

    let packet: ClaimPacket | undefined;
    if (typeof body.caseId === "string" && body.caseId.trim()) {
      packet = findCaseById(body.caseId.trim());
      if (!packet) {
        return json({ error: "Unknown caseId: " + body.caseId.trim().slice(0, 80) }, 404);
      }
    } else if (body.packet && typeof body.packet === "object" && !Array.isArray(body.packet)) {
      const raw = body.packet as Record<string, unknown>;
      const problem = validatePacket(raw);
      if (problem) return json({ error: problem }, 400);
      packet = normalizePacket(raw);
    } else if (typeof body.csv === "string" && body.csv.trim()) {
      try {
        const lineItems = parseEstimateCsv(body.csv);
        if (lineItems.length === 0) return json({ error: "CSV contained no line items" }, 400);
        if (lineItems.some((l) => !Number.isFinite(l.qty) || !Number.isFinite(l.unitPrice) || !Number.isFinite(l.billedTotal))) {
          return json({ error: "CSV line items must have numeric qty, unitPrice and billedTotal" }, 400);
        }
        packet = {
          claimId: typeof body.claimId === "string" && body.claimId.trim() ? body.claimId.trim().slice(0, 80) : "CLM-CUSTOM-" + Date.now().toString(36).toUpperCase(),
          title: typeof body.title === "string" && body.title.trim() ? body.title.trim() : "Custom Uploaded Estimate Audit",
          scenario: "custom",
          vehicle: (body.vehicle && typeof body.vehicle === "object" ? body.vehicle : { year: 2024, make: "Custom", model: "Vehicle" }) as ClaimPacket["vehicle"],
          incidentSummary: typeof body.incidentSummary === "string" ? body.incidentSummary : "Custom claim packet submitted via workbench.",
          shopName: typeof body.shopName === "string" ? body.shopName : "Submitted Estimate Shop",
          shopLocation: typeof body.shopLocation === "string" ? body.shopLocation : "US",
          estimateDate: new Date().toISOString().slice(0, 10),
          taxRate: isFiniteNumber(body.taxRate) ? body.taxRate : 0,
          photos: Array.isArray(body.photos) ? (body.photos as ClaimPacket["photos"]).slice(0, 12) : [],
          lineItems,
        };
      } catch (err) {
        return json({ error: err instanceof Error ? err.message : "Failed to parse CSV" }, 400);
      }
    }

    if (!packet || !Array.isArray(packet.lineItems) || packet.lineItems.length === 0) {
      return json(
        { error: "Provide caseId (e.g. 'planted_fraud', 'case-planted-fraud' or 'CLM-2026-089037'), packet with lineItems[], or csv." },
        400,
      );
    }

    const [vision, pricing] = await Promise.all([
      analyzeClaimPhotosWithNebius(packet, env, url.origin, env.ASSETS),
      fetchPriceCitationsWithTavily(packet, env),
    ]);

    const report = runDeterministicAudit({
      packet,
      vision,
      citations: pricing.citations,
      tavilyMode: pricing.mode,
      composioConfigured: Boolean(env.COMPOSIO_API_KEY?.trim()),
    });

    return json({ packet, report }, 200);
  }

  // /api/draft-note
  const parsed = await readJsonObject(request);
  if (!parsed.ok) return parsed.response;
  const body = parsed.body;

  const claimId = String(body.claimId ?? "").trim().slice(0, 80);
  const to = String(body.to ?? "adjuster-review@carrier-claims.example").trim().slice(0, 200);
  const subject = String(body.subject ?? "").trim().slice(0, 300);
  const noteBody = String(body.body ?? "").trim().slice(0, 20000);
  if (!claimId || !subject || !noteBody) {
    return json({ error: "claimId, subject, and body are required" }, 400);
  }

  const draft = await createHumanApprovedAuditDraft(
    { claimId, to, subject, body: noteBody, approvedByHuman: Boolean(body.approvedByHuman) },
    env,
  );
  return json({ draft }, 200);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    try {
      if (url.pathname.startsWith("/api/") || url.pathname === "/healthz") {
        return await handleApiRequest(request, env);
      }
      if (env.ASSETS) {
        return withSecurityHeaders(await env.ASSETS.fetch(request));
      }
      return withSecurityHeaders(
        new Response("ClaimCheck API Worker running. Static assets binding not mounted.", {
          status: 200,
          headers: { "content-type": "text/plain; charset=utf-8" },
        }),
      );
    } catch {
      // Never surface internals or secrets.
      if (url.pathname.startsWith("/api/")) return json({ error: "Internal error" }, 500);
      return withSecurityHeaders(new Response("Internal error", { status: 500 }));
    }
  },
};
