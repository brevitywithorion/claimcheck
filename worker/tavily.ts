import { timeoutSignal } from "./safe";
import { DEMO_PRICE_CITATIONS } from "../src/lib/cases";
import type { ClaimPacket, EstimateLineItem, PriceBandCitation } from "../src/lib/types";

export interface TavilyEnv {
  TAVILY_API_KEY?: string;
}

const TAVILY_SEARCH_URL = "https://api.tavily.com/search";

function extractDollarRange(text: string): { low: number; high: number } | null {
  const matches = [...text.matchAll(/\$(\d{2,4}(?:,\d{3})*(?:\.\d{2})?)/g)]
    .map((m) => Number(m[1].replace(/,/g, "")))
    .filter((n) => Number.isFinite(n) && n >= 25 && n <= 15000);
  if (matches.length === 0) return null;
  matches.sort((a, b) => a - b);
  if (matches.length === 1) {
    return { low: Math.round(matches[0] * 0.8), high: Math.round(matches[0] * 1.2) };
  }
  return {
    low: matches[0],
    high: matches[Math.min(matches.length - 1, Math.ceil(matches.length * 0.8) - 1)],
  };
}

/**
 * Queries Tavily Search API for live part/labor market price bands with source URLs.
 * Uses clearly-labeled cached reference citations when TAVILY_API_KEY is not configured.
 */
export async function fetchPriceCitationsWithTavily(
  packet: ClaimPacket,
  env: TavilyEnv,
): Promise<{ mode: "live" | "demo_cached_citations"; citations: PriceBandCitation[] }> {
  const apiKey = env.TAVILY_API_KEY?.trim();
  if (!apiKey) {
    return {
      mode: "demo_cached_citations",
      citations: getDemoCitations(packet),
    };
  }

  // Pick up to 4 highest-value part/labor lines to keep latency tight on live requests
  const targetLines = [...packet.lineItems]
    .sort((a, b) => b.billedTotal - a.billedTotal)
    .slice(0, 4);

  const results = await Promise.all(
    targetLines.map(async (line): Promise<PriceBandCitation | null> => {
      const query = buildPricingQuery(packet, line);
      try {
        const res = await fetch(TAVILY_SEARCH_URL, {
          method: "POST",
          signal: timeoutSignal(),
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            api_key: apiKey,
            query,
            search_depth: "basic",
            max_results: 3,
            include_answer: true,
          }),
        });
        if (!res.ok) return null;
        const data = (await res.json()) as {
          answer?: string;
          results?: Array<{ title?: string; url?: string; content?: string }>;
        };
        const top = data.results?.[0];
        const corpus = [data.answer ?? "", ...(data.results ?? []).map((r) => r.content ?? "")].join(" ");
        const band = extractDollarRange(corpus);
        if (!band || !top?.url) return null;
        return {
          lineId: line.id,
          query,
          bandLow: band.low,
          bandHigh: band.high,
          currency: "USD",
          unit: line.unit,
          sourceTitle: top.title || "Tavily Live Price Source",
          sourceUrl: top.url,
          snippet: (top.content || data.answer || "").slice(0, 220),
          mode: "live",
        };
      } catch {
        return null;
      }
    }),
  );

  const liveCitations = results.filter((c): c is PriceBandCitation => c !== null);
  if (liveCitations.length === 0) {
    return {
      mode: "demo_cached_citations",
      citations: getDemoCitations(packet),
    };
  }
  return { mode: "live", citations: liveCitations };
}

function buildPricingQuery(packet: ClaimPacket, line: EstimateLineItem): string {
  const v = packet.vehicle;
  if (line.category === "labor" || line.category === "paint") {
    return `${packet.shopLocation} auto body ${line.category} labor rate per hour USD`;
  }
  return `${v.year} ${v.make} ${v.model} ${line.description} ${line.partNumber ?? ""} OEM price USD`.trim();
}

function getDemoCitations(packet: ClaimPacket): PriceBandCitation[] {
  const cached = DEMO_PRICE_CITATIONS[packet.claimId];
  if (cached) return cached;

  // Generic reference bands for custom uploaded claims when TAVILY_API_KEY is unset
  return packet.lineItems
    .filter((l) => l.category === "part" || l.category === "labor")
    .slice(0, 4)
    .map((line) => {
      if (line.category === "labor") {
        return {
          lineId: line.id,
          query: buildPricingQuery(packet, line),
          bandLow: 70,
          bandHigh: 105,
          currency: "USD",
          unit: line.unit,
          sourceTitle: "CRASH Network — Regional Auto Body Labor Rate Reference (Demo)",
          sourceUrl: "https://www.crashnetwork.com/",
          snippet: "Demo cached reference band ($70–$105/hr). Set TAVILY_API_KEY for live web citations.",
          mode: "demo_cached_citations",
        };
      }
      return {
        lineId: line.id,
        query: buildPricingQuery(packet, line),
        bandLow: Math.max(40, Math.round(line.unitPrice * 0.75)),
        bandHigh: Math.max(80, Math.round(line.unitPrice * 1.15)),
        currency: "USD",
        unit: line.unit,
        sourceTitle: "OEM Reference Catalog (Demo Cached Band)",
        sourceUrl: "https://www.hondapartsnow.com/",
        snippet: "Demo reference band. Configure TAVILY_API_KEY to fetch live market pricing citations.",
        mode: "demo_cached_citations",
      };
    });
}
