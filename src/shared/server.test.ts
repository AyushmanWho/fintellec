import test from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import {
  FALLBACK_MODEL,
  PRIMARY_MODEL,
  classifyGeminiError,
  createApp,
  resolveGeminiApiKey,
} from "../../server";

async function withServer(run: (baseUrl: string) => Promise<void>) {
  const app = createApp();
  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  const addr = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  try {
    await run(baseUrl);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
}

test("server uses valid non-deprecated Gemini model identifiers", () => {
  assert.equal(PRIMARY_MODEL, "gemini-helium");
  assert.equal(FALLBACK_MODEL, "gemini-3.5-flash-lite");
});

test("resolveGeminiApiKey trims quotes/whitespace and rejects empty or placeholder values", () => {
  assert.equal(resolveGeminiApiKey(undefined), null);
  assert.equal(resolveGeminiApiKey("   "), null);
  assert.equal(resolveGeminiApiKey('""'), null);
  assert.equal(resolveGeminiApiKey("YOUR_API_KEY"), null);
  assert.equal(resolveGeminiApiKey('  "AIzaTestKey123"  '), "AIzaTestKey123");
});

test("classifyGeminiError maps API_KEY_INVALID and quota/demand errors cleanly", () => {
  const invalidKey = classifyGeminiError(
    new Error(
      JSON.stringify({
        error: {
          code: 400,
          message: "API key not valid. Please pass a valid API key.",
          status: "INVALID_ARGUMENT",
        },
      }),
    ),
  );
  assert.equal(invalidKey.status, 400);
  assert.equal(invalidKey.code, "AI_KEY_INVALID");
  assert.equal(invalidKey.isClientConfigError, true);
  assert.match(invalidKey.message, /Settings > Secrets/);

  const quota = classifyGeminiError(new Error("429 RESOURCE_EXHAUSTED: Quota exceeded"));
  assert.equal(quota.status, 429);
  assert.equal(quota.code, "AI_RATE_LIMITED");

  const unavailable = classifyGeminiError(new Error("503 UNAVAILABLE: overloaded"));
  assert.equal(unavailable.status, 503);
  assert.equal(unavailable.code, "AI_UPSTREAM_ERROR");
  assert.equal(unavailable.isClientConfigError, false);
});

test("GET /api/health returns service status and no-store cache headers", async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("cache-control"), "no-store");
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
    const json = (await res.json()) as { ok: boolean; service: string };
    assert.equal(json.ok, true);
    assert.equal(json.service, "fintellec-api");
  });
});

test("POST /api/ai/coach rejects malformed JSON and invalid modes cleanly", async () => {
  await withServer(async (baseUrl) => {
    const malformed = await fetch(`${baseUrl}/api/ai/coach`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{bad-json",
    });
    assert.equal(malformed.status, 400);
    const malformedBody = (await malformed.json()) as { code: string };
    assert.equal(malformedBody.code, "VALIDATION_ERROR");

    const invalidMode = await fetch(`${baseUrl}/api/ai/coach`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "invalid", context: {} }),
    });
    assert.equal(invalidMode.status, 400);
    const invalidBody = (await invalidMode.json()) as { code: string };
    assert.equal(invalidBody.code, "VALIDATION_ERROR");
  });
});

test("POST /api/ai/chat rejects blank messages and unknown /api routes return 404 JSON", async () => {
  await withServer(async (baseUrl) => {
    const badChat = await fetch(`${baseUrl}/api/ai/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: "   ", context: {} }),
    });
    assert.equal(badChat.status, 400);
    const chatJson = (await badChat.json()) as { code: string };
    assert.equal(chatJson.code, "VALIDATION_ERROR");

    const unknown = await fetch(`${baseUrl}/api/unknown-endpoint`);
    assert.equal(unknown.status, 404);
    const unknownJson = (await unknown.json()) as { code: string };
    assert.equal(unknownJson.code, "NOT_FOUND");
  });
});

test("AI routes return 503 AI_NOT_CONFIGURED when GEMINI_API_KEY is missing", async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    await withServer(async (baseUrl) => {
      const chatRes = await fetch(`${baseUrl}/api/ai/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: "How is my budget?", context: {} }),
      });
      assert.equal(chatRes.status, 503);
      const chatJson = (await chatRes.json()) as { code: string; error: string };
      assert.equal(chatJson.code, "AI_NOT_CONFIGURED");
      assert.match(chatJson.error, /Settings > Secrets/);

      const nudgeRes = await fetch(`${baseUrl}/api/ai/nudge`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ triggerType: "page", targetTitle: "Dashboard", context: {} }),
      });
      assert.equal(nudgeRes.status, 503);
      const nudgeJson = (await nudgeRes.json()) as { code: string };
      assert.equal(nudgeJson.code, "AI_NOT_CONFIGURED");
    });
  } finally {
    if (prevKey !== undefined) {
      process.env.GEMINI_API_KEY = prevKey;
    } else {
      delete process.env.GEMINI_API_KEY;
    }
  }
});
