import { DEMO_VISUAL_EVIDENCE } from "../src/lib/cases";
import type { ClaimPacket, NebiusVisionResult, VisualEvidenceItem, VisualStatus } from "../src/lib/types";
import { describeError, NEBIUS_TIMEOUT_MS, timeoutSignal } from "./safe";

export interface NebiusEnv {
  /** Static assets binding, used to inline bundled claim photos as base64 data URIs for live vision. */
  ASSETS?: Fetcher;
}

export interface NebiusCallOptions {
  /** Request origin, used to resolve same-origin photo paths. */
  origin?: string;
  ASSETS?: Fetcher;
}

/** Per-image inline cap (raw bytes). Larger images fall back to an absolute URL. */
const MAX_INLINE_IMAGE_BYTES = 4 * 1024 * 1024;
const MAX_LIVE_IMAGES = 8;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function sniffImageMime(bytes: Uint8Array, fallback: string | null): string {
  if (bytes.length > 3 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  if (bytes.length > 2 && bytes[0] === 0xff && bytes[1] === 0xd8) return "image/jpeg";
  if (bytes.length > 11 && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return "image/webp";
  return fallback && fallback.startsWith("image/") ? fallback.split(";")[0] : "image/png";
}

async function toDataUri(res: Response): Promise<string | null> {
  if (!res.ok) return null;
  const buf = new Uint8Array(await res.arrayBuffer());
  if (buf.byteLength === 0 || buf.byteLength > MAX_INLINE_IMAGE_BYTES) return null;
  const mime = sniffImageMime(buf, res.headers.get("content-type"));
  return "data:" + mime + ";base64," + bytesToBase64(buf);
}

export interface ResolvedImage {
  photoId: string;
  url: string;
  source: "upload_data_uri" | "bundled_asset_inline" | "remote_fetch_inline" | "absolute_url";
}

/**
 * Resolve a claim photo to an image the model can see:
 * - user uploads (data: URIs) are passed through;
 * - bundled benchmark photos (/media/...) are read from the ASSETS binding and inlined as base64;
 * - absolute https URLs are fetched and inlined, falling back to the URL itself.
 */
export async function resolvePhotoImage(
  photo: ClaimPacket["photos"][number],
  opts: NebiusCallOptions,
): Promise<ResolvedImage | null> {
  if (photo.dataUrl && photo.dataUrl.startsWith("data:image/")) {
    return { photoId: photo.id, url: photo.dataUrl, source: "upload_data_uri" };
  }
  const raw = photo.url || (photo.dataUrl && photo.dataUrl.startsWith("https://") ? photo.dataUrl : undefined);
  if (!raw) return null;
  if (raw.startsWith("data:image/")) return { photoId: photo.id, url: raw, source: "upload_data_uri" };

  if (raw.startsWith("/") && !raw.startsWith("//")) {
    if (opts.ASSETS && opts.origin) {
      try {
        const res = await opts.ASSETS.fetch(new Request(opts.origin.replace(/\/+$/, "") + raw));
        const uri = await toDataUri(res);
        if (uri) return { photoId: photo.id, url: uri, source: "bundled_asset_inline" };
      } catch {
        // fall through to absolute URL
      }
    }
    if (opts.origin) return { photoId: photo.id, url: opts.origin.replace(/\/+$/, "") + raw, source: "absolute_url" };
    return null;
  }

  if (raw.startsWith("https://")) {
    try {
      const res = await fetch(raw, { signal: timeoutSignal() });
      const uri = await toDataUri(res);
      if (uri) return { photoId: photo.id, url: uri, source: "remote_fetch_inline" };
    } catch {
      // fall back to passing the URL
    }
    return { photoId: photo.id, url: raw, source: "absolute_url" };
  }
  return null;
}

export interface NebiusEnv {
  NEBIUS_API_KEY?: string;
  NEBIUS_MODEL?: string;
  NEBIUS_BASE_URL?: string;
}

const DEFAULT_BASE_URL = "https://api.tokenfactory.nebius.com/v1";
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
  origin?: string,
  assets?: Fetcher,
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
        "Status definitions (apply strictly):",
        "- uncorroborated: ONLY when the photos or the incident summary positively contradict the line, e.g. the line is for a part or area that is shown or listed as undamaged, or is on the opposite end of the vehicle from the documented impact. Do NOT use uncorroborated merely because an item is not individually visible.",
        "- partial: ONLY a line that charges for repairing or replacing damage on a panel that no submitted photo shows (for example, hail dent repair on a roof that is outside every photo). Supporting operations tied to that panel (its refinish, R&I of parts on it for access, antenna or rail removal, seam sealer) and procedural or consumable lines are corroborated, not partial.",
        "- corroborated: everything else, including repair, refinish, blend, R&I, and aiming operations on or adjacent to a damaged panel, and procedural or consumable lines (diagnostics, scans, paint materials, supplies, masking, detailing, alignment checks) that are consistent with the documented damage.",
        "- Blending paint on an adjacent panel is a normal refinish step next to a repaired panel; it is corroborated even when the adjacent panel itself is listed as undamaged.",
        "- Judge duplicates and prices separately; do not mark a line uncorroborated just because it repeats another line or looks expensive.",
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

  // Multimodal input: every claim photo is attached as an image_url content part (base64 data URI when possible).
  const resolved: ResolvedImage[] = [];
  for (const photo of packet.photos.slice(0, MAX_LIVE_IMAGES)) {
    const img = await resolvePhotoImage(photo, { origin, ASSETS: assets });
    if (img) resolved.push(img);
    const caption = "Photo [" + photo.id + "] (" + photo.label + (photo.angle ? ", angle: " + photo.angle : "") + ")" + (photo.caption ? ": " + photo.caption : "");
    content.push({ type: "text", text: img ? caption : caption + " [image unavailable]" });
    if (img) content.push({ type: "image_url", image_url: { url: img.url } });
  }
  const inlineCount = resolved.filter((r) => r.source !== "absolute_url").length;

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      signal: timeoutSignal(NEBIUS_TIMEOUT_MS),
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        temperature: 0.1,
        max_tokens: 16000,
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
      await response.body?.cancel().catch(() => undefined);
      const fallback = buildDemoVisionResult(packet, model, endpoint, started);
      return {
        ...fallback,
        note: `Nebius Token Factory returned HTTP ${response.status}; fell back to demo evidence evaluation.`,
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
      note: `Live multimodal inference via Nebius Token Factory (${model}, direct API): ${resolved.length} image_url part(s) sent (${inlineCount} inlined as base64).`,
      evidence,
      imagesSent: resolved.length,
      imagesInlined: inlineCount,
    };
  } catch (err) {
    const fallback = buildDemoVisionResult(packet, model, endpoint, started);
    return {
      ...fallback,
      note: `Nebius live call error (${describeError(err, [apiKey], NEBIUS_TIMEOUT_MS)}); fell back to demo mode.`,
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
