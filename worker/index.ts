import { parseEstimateCsv, runDeterministicAudit } from "../src/lib/audit";
import { SAMPLE_CASES } from "../src/lib/cases";
import type { ClaimPacket } from "../src/lib/types";
import { createHumanApprovedAuditDraft, type ComposioEnv } from "./composio";
import { analyzeClaimPhotosWithNebius, type NebiusEnv } from "./nebius";
import { fetchPriceCitationsWithTavily, type TavilyEnv } from "./tavily";

export interface Env extends NebiusEnv, TavilyEnv, ComposioEnv {
  ASSETS?: Fetcher;
}

const CORS_HEADERS: Record<string, string> = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type, authorization",
  "cache-control": "no-store",
};

function json(data: unknown, status = 200): Response {
  return Response.json(data, { status, headers: CORS_HEADERS });
}

function findCaseById(caseId: string): ClaimPacket | undefined {
  return SAMPLE_CASES.find(
    (c) => c.claimId.toLowerCase() === caseId.toLowerCase() || c.scenario === caseId,
  );
}

export async function handleApiRequest(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const method = request.method.toUpperCase();

  if (method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  if ((path === "/api/health" || path === "/healthz") && (method === "GET" || method === "HEAD")) {
    return json({
      ok: true,
      service: "claimcheck",
      version: "1.0.0",
      providers: {
        nebius: {
          configured: Boolean(env.NEBIUS_API_KEY?.trim()),
          model: env.NEBIUS_MODEL || "nvidia/Nemotron-3.5-Super-VL",
          endpoint: `${(env.NEBIUS_BASE_URL || "https://api.studio.nebius.com/v1").replace(/\/+$/, "")}/chat/completions`,
        },
        tavily: {
          configured: Boolean(env.TAVILY_API_KEY?.trim()),
        },
        composio: {
          configured: Boolean(env.COMPOSIO_API_KEY?.trim()),
          mode: "draft_only_human_approved",
        },
      },
      sampleCases: SAMPLE_CASES.map((c) => ({
        claimId: c.claimId,
        scenario: c.scenario,
        title: c.title,
      })),
    });
  }

  if (path === "/api/cases" && method === "GET") {
    return json({ cases: SAMPLE_CASES });
  }

  if (path === "/api/audit" && method === "POST") {
    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return json({ error: "Invalid JSON body" }, 400);
    }

    let packet: ClaimPacket | undefined;
    if (typeof body.caseId === "string" && body.caseId.trim()) {
      packet = findCaseById(body.caseId.trim());
      if (!packet) {
        return json({ error: `Unknown caseId: ${body.caseId}` }, 404);
      }
    } else if (body.packet && typeof body.packet === "object") {
      packet = body.packet as ClaimPacket;
    } else if (typeof body.csv === "string" && body.csv.trim()) {
      try {
        const lineItems = parseEstimateCsv(body.csv);
        packet = {
          claimId: typeof body.claimId === "string" && body.claimId.trim() ? body.claimId.trim() : `CLM-CUSTOM-${Date.now().toString(36).toUpperCase()}`,
          title: typeof body.title === "string" && body.title.trim() ? body.title.trim() : "Custom Uploaded Estimate Audit",
          scenario: "custom",
          vehicle: (body.vehicle as ClaimPacket["vehicle"]) ?? { year: 2024, make: "Custom", model: "Vehicle" },
          incidentSummary: typeof body.incidentSummary === "string" ? body.incidentSummary : "Custom claim packet submitted via workbench.",
          shopName: typeof body.shopName === "string" ? body.shopName : "Submitted Estimate Shop",
          shopLocation: typeof body.shopLocation === "string" ? body.shopLocation : "US",
          estimateDate: new Date().toISOString().slice(0, 10),
          taxRate: typeof body.taxRate === "number" ? body.taxRate : 0.0825,
          photos: Array.isArray(body.photos) ? (body.photos as ClaimPacket["photos"]) : [],
          lineItems,
        };
      } catch (err) {
        return json({ error: err instanceof Error ? err.message : "Failed to parse CSV" }, 400);
      }
    }

    if (!packet || !Array.isArray(packet.lineItems) || packet.lineItems.length === 0) {
      return json(
        { error: "Provide caseId (e.g. 'planted_fraud' or 'CLM-2027-88412'), packet with lineItems[], or csv." },
        400,
      );
    }

    const [vision, pricing] = await Promise.all([
      analyzeClaimPhotosWithNebius(packet, env),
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

  if (path === "/api/draft-note" && method === "POST") {
    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return json({ error: "Invalid JSON body" }, 400);
    }

    const claimId = String(body.claimId ?? "").trim();
    const to = String(body.to ?? "adjuster-review@carrier-claims.example").trim();
    const subject = String(body.subject ?? "").trim();
    const noteBody = String(body.body ?? "").trim();
    if (!claimId || !subject || !noteBody) {
      return json({ error: "claimId, subject, and body are required" }, 400);
    }

    const draft = await createHumanApprovedAuditDraft(
      {
        claimId,
        to,
        subject,
        body: noteBody,
        approvedByHuman: Boolean(body.approvedByHuman),
      },
      env,
    );
    return json({ draft }, 200);
  }

  return json({ error: "Not found", path }, 404);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/") || url.pathname === "/healthz") {
      return handleApiRequest(request, env);
    }
    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }
    return new Response("ClaimCheck API Worker running. Static assets binding not mounted.", {
      status: 200,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  },
};
