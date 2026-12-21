import { DEMO_VISUAL_EVIDENCE } from "../src/lib/cases";
import type { ClaimPacket, NebiusVisionResult, VisualEvidenceItem, VisualStatus } from "../src/lib/types";

export interface NebiusEnv {
  NEBIUS_API_KEY?: string;
  NEBIUS_MODEL?: string;
  NEBIUS_BASE_URL?: string;
}

const DEFAULT_BASE_URL = "https://api.studio.nebius.com/v1";
const DEFAULT_MODEL = "nvidia/Nemotron-3.5-Super-VL";

function normalizeStatus(value: unknown): VisualStatus {
  if (value === "corroborated" || value === "uncorroborated" || value === "partial") return value;
  return "partial";
}

/**
 * Direct Nebius Token Factory API call to NVIDIA Nemotron 3.5 Super VL (no router).
 * Falls back cleanly to a clearly-labeled demo mode when NEBIUS_API_KEY is not yet configured.
 */
export async function analyzeClaimPhotosWithNebius(
  packet: ClaimPacket,
  env: NebiusEnv,
): Promise<NebiusVisionResult> {
  const started = Date.now();
  const baseUrl = (env.NEBIUS_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, "");
  const endpoint = `${baseUrl}/chat/completions`;
  const model = env.NEBIUS_MODEL || DEFAULT_MODEL;
  const apiKey = env.NEBIUS_API_KEY?.trim();

  if (!apiKey) {
    return buildDemoVisionResult(packet, model, endpoint, started);
  }

  // Build multimodal content blocks for Nemotron 3.5 Super VL
  const content: Array<Record<string, unknown>> = [
    {
      type: "text",
      text: [
        "You are ClaimCheck's visual evidence auditor powered by NVIDIA Nemotron 3.5 Super VL.",
        "Inspect the claim photos and evaluate whether each repair-estimate line item is visually corroborated.",
        "Return STRICT JSON only (no markdown fences) with shape:",
        '{"evidence":[{"lineId":"L1","visualStatus":"corroborated|uncorroborated|partial","confidence":0.95,"observedDamage":"short fact","photoId":"P1","rationale":"one concise sentence"}]}',
        "",
        `Claim ID: ${packet.claimId}`,
        `Vehicle: ${packet.vehicle.year} ${packet.vehicle.make} ${packet.vehicle.model}`,
        `Incident Summary: ${packet.incidentSummary}`,
        `Line Items: ${JSON.stringify(packet.lineItems.map((l) => ({ id: l.id, opCode: l.opCode, description: l.description, panel: l.panel, category: l.category })))}`,
      ].join("\n"),
    },
  ];

  for (const photo of packet.photos) {
    const imageUrl = photo.dataUrl || photo.url;
    if (imageUrl && (imageUrl.startsWith("https://") || imageUrl.startsWith("data:image/"))) {
      content.push({
        type: "image_url",
        image_url: { url: imageUrl },
      });
    } else {
      content.push({
        type: "text",
        text: `Photo [${photo.id}] (${photo.label}, angle: ${photo.angle}): ${photo.caption}`,
      });
    }
  }

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        temperature: 0.1,
        max_tokens: 1400,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "You are a forensic insurance claim photo auditor. Ground every estimate line item strictly in visible photo evidence. Never invent damage not visible in the photos.",
          },
          {
            role: "user",
            content,
          },
        ],
      }),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      const fallback = buildDemoVisionResult(packet, model, endpoint, started);
      return {
        ...fallback,
        note: `Nebius Token Factory returned HTTP ${response.status} (${errText.slice(0, 120)}); fell back to demo evidence evaluation.`,
      };
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawText = data.choices?.[0]?.message?.content?.trim() ?? "";
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    const parsed = jsonMatch ? (JSON.parse(jsonMatch[0]) as { evidence?: unknown[] }) : null;

    if (!parsed || !Array.isArray(parsed.evidence)) {
      const fallback = buildDemoVisionResult(packet, model, endpoint, started);
      return {
        ...fallback,
        note: "Nebius live response did not match expected JSON schema; fell back to demo evaluation.",
      };
    }

    const evidence: VisualEvidenceItem[] = parsed.evidence.map((item: unknown) => {
      const rec = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
      return {
        lineId: String(rec.lineId ?? ""),
        visualStatus: normalizeStatus(rec.visualStatus),
        confidence: typeof rec.confidence === "number" ? Math.min(1, Math.max(0, rec.confidence)) : 0.8,
        observedDamage: String(rec.observedDamage ?? "Evaluated from uploaded photo"),
        photoId: rec.photoId ? String(rec.photoId) : packet.photos[0]?.id,
        rationale: String(rec.rationale ?? "Evaluated via NVIDIA Nemotron 3.5 Super VL on Nebius Token Factory."),
      };
    });

    return {
      mode: "live",
      model,
      endpoint,
      latencyMs: Math.max(1, Date.now() - started),
      note: `Live multimodal inference via Nebius Token Factory (${model}, direct API).`,
      evidence,
    };
  } catch (err) {
    const fallback = buildDemoVisionResult(packet, model, endpoint, started);
    return {
      ...fallback,
      note: `Nebius live call error (${err instanceof Error ? err.message : "network error"}); fell back to demo mode.`,
    };
  }
}

function buildDemoVisionResult(
  packet: ClaimPacket,
  model: string,
  endpoint: string,
  started: number,
): NebiusVisionResult {
  const prebaked = DEMO_VISUAL_EVIDENCE[packet.claimId];
  if (prebaked) {
    return {
      mode: "demo",
      model,
      endpoint,
      latencyMs: Math.max(12, Date.now() - started),
      note: `Demo mode (set NEBIUS_API_KEY secret for live ${model} inference via ${endpoint}).`,
      evidence: prebaked,
    };
  }

  // Deterministic heuristic evaluation for custom uploaded claims in demo mode
  const incidentLower = `${packet.incidentSummary} ${packet.photos.map((p) => p.caption).join(" ")}`.toLowerCase();
  const isRearOnly = incidentLower.includes("rear") && !incidentLower.includes("front");
  const isFrontOnly = incidentLower.includes("front") && !incidentLower.includes("rear");

  const evidence: VisualEvidenceItem[] = packet.lineItems.map((line) => {
    const panelLower = `${line.panel} ${line.description}`.toLowerCase();
    if (isRearOnly && (panelLower.includes("front") || panelLower.includes("headlamp") || panelLower.includes("grille"))) {
      return {
        lineId: line.id,
        visualStatus: "uncorroborated",
        confidence: 0.94,
        observedDamage: "No front-end impact visible in rear-collision photo set.",
        photoId: packet.photos[0]?.id,
        rationale: "Line item references front component despite rear-only collision photos (demo heuristic; set NEBIUS_API_KEY for live Nemotron VL).",
      };
    }
    if (isFrontOnly && (panelLower.includes("rear") || panelLower.includes("taillamp") || panelLower.includes("liftgate"))) {
      return {
        lineId: line.id,
        visualStatus: "uncorroborated",
        confidence: 0.94,
        observedDamage: "No rear impact visible in front-collision photo set.",
        photoId: packet.photos[0]?.id,
        rationale: "Line item references rear component despite front-only collision photos.",
      };
    }
    if (line.category === "diagnostic" || panelLower.includes("adas") || panelLower.includes("calibration")) {
      return {
        lineId: line.id,
        visualStatus: "partial",
        confidence: 0.65,
        observedDamage: "Requires diagnostic pre/post scan report beyond exterior photo.",
        photoId: packet.photos[0]?.id,
        rationale: "Attach OEM diagnostic scan report to substantiate calibration charge.",
      };
    }
    return {
      lineId: line.id,
      visualStatus: "corroborated",
      confidence: 0.88,
      observedDamage: `Consistent with reported ${line.panel} damage in claim packet.`,
      photoId: packet.photos[0]?.id,
      rationale: "Consistent with submitted claim photos and incident zone (demo mode; set NEBIUS_API_KEY for live Nemotron 3.5 Super VL).",
    };
  });

  return {
    mode: "demo",
    model,
    endpoint,
    latencyMs: Math.max(8, Date.now() - started),
    note: `Demo mode for custom claim (set NEBIUS_API_KEY for live ${model} inference via ${endpoint}).`,
    evidence,
  };
}
