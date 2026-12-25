import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, describe, it } from "node:test";
import { SAMPLE_CASES } from "../src/lib/cases";
import { analyzeClaimPhotosWithNebius } from "../worker/nebius";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

const ORIGIN = "https://claimcheck.ahflipper.workers.dev";

function fakeAssets() {
  const served: string[] = [];
  const assets = {
    fetch: async (req: Request) => {
      const path = new URL(req.url).pathname;
      served.push(path);
      try {
        const bytes = readFileSync(new URL("../public" + path, import.meta.url));
        return new Response(bytes, { status: 200, headers: { "content-type": "image/png" } });
      } catch {
        return new Response("not found", { status: 404 });
      }
    },
  } as unknown as Fetcher;
  return { assets, served };
}

function captureNebius(reply: unknown, status = 200) {
  const calls: Array<{ url: string; body: any; auth: string | null }> = [];
  globalThis.fetch = (async (input: any, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input.url;
    calls.push({
      url,
      body: JSON.parse(String(init?.body ?? "{}")),
      auth: new Headers(init?.headers).get("authorization"),
    });
    return new Response(JSON.stringify(reply), { status, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
  return calls;
}

const liveReply = {
  choices: [{ message: { content: JSON.stringify({ evidence: [{ lineId: "L7", visualStatus: "uncorroborated", confidence: 0.96, observedDamage: "rear intact", photoId: "P3", rationale: "P3 shows sensors intact" }] }) } }],
};

describe("Nebius Token Factory live multimodal request", () => {
  it("sends every bundled benchmark photo as an inlined base64 image_url part", async () => {
    const packet = SAMPLE_CASES.find((c) => c.scenario === "planted_fraud")!;
    const { assets, served } = fakeAssets();
    const calls = captureNebius(liveReply);
    const result = await analyzeClaimPhotosWithNebius(packet, { NEBIUS_API_KEY: "test-key-not-real", ASSETS: assets }, ORIGIN, assets);

    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, "https://api.tokenfactory.nebius.com/v1/chat/completions");
    assert.equal(calls[0].body.model, "nvidia/Nemotron-3.5-Super-VL");
    const parts = calls[0].body.messages[1].content as Array<any>;
    const images = parts.filter((p) => p.type === "image_url");
    assert.equal(images.length, packet.photos.length);
    assert.equal(packet.photos.length, 4);
    for (const img of images) assert.match(img.image_url.url, /^data:image\/png;base64,iVBOR/);
    assert.equal(served.length, 4);
    assert.equal(result.mode, "live");
    assert.equal(result.imagesSent, 4);
    assert.equal(result.imagesInlined, 4);
    assert.equal(result.evidence[0].visualStatus, "uncorroborated");
  });

  it("passes user-uploaded photos (data URIs) through as image_url parts", async () => {
    const base = SAMPLE_CASES.find((c) => c.scenario === "clean_claim")!;
    const upload = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA==";
    const packet = { ...base, claimId: "CLM-UPLOAD", photos: [{ id: "UP-1", label: "upload.jpg", angle: "custom_upload", caption: "Uploaded photo", dataUrl: upload }] };
    const calls = captureNebius(liveReply);
    const result = await analyzeClaimPhotosWithNebius(packet, { NEBIUS_API_KEY: "test-key-not-real" }, ORIGIN);
    const images = (calls[0].body.messages[1].content as Array<any>).filter((p) => p.type === "image_url");
    assert.equal(images.length, 1);
    assert.equal(images[0].image_url.url, upload);
    assert.equal(result.imagesSent, 1);
  });

  it("does not call Nebius without a key (demo mode)", async () => {
    const packet = SAMPLE_CASES.find((c) => c.scenario === "planted_fraud")!;
    const calls = captureNebius(liveReply);
    const result = await analyzeClaimPhotosWithNebius(packet, {}, ORIGIN);
    assert.equal(calls.length, 0);
    assert.equal(result.mode, "demo");
  });

  it("falls back to labeled demo evidence on upstream error without leaking the key", async () => {
    const packet = SAMPLE_CASES.find((c) => c.scenario === "planted_fraud")!;
    const { assets } = fakeAssets();
    captureNebius({ error: "unauthorized" }, 401);
    const result = await analyzeClaimPhotosWithNebius(packet, { NEBIUS_API_KEY: "super-secret-key-xyz" }, ORIGIN, assets);
    assert.equal(result.mode, "demo");
    assert.match(result.note, /HTTP 401/);
    assert.ok(!JSON.stringify(result).includes("super-secret-key-xyz"));
  });
});
