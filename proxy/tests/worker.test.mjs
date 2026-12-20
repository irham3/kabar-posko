import assert from "node:assert/strict";
import test from "node:test";
import { DailyBudget, MESSAGES, ProxyConfig, ProxyHandler } from "../src/worker.js";

const ORIGIN = "https://kabar-posko.pages.dev";
const ENV = {
  UPSTREAM_URL: "https://upstream.test/v1",
  UPSTREAM_KEY: "server-key",
  ALLOWED_MODELS: "alibaba/qwen3.8-flash",
  ALLOWED_ORIGINS: ORIGIN,
  DAILY_TOKEN_CAP: "3000",
  VISITOR_TOKEN_CAP: "2000",
  MAX_TOKENS: "1000",
};

class MemoryStorage {
  constructor() { this.map = new Map(); }
  async get(key) { return this.map.get(key); }
  async put(key, value) { this.map.set(key, value); }
  async deleteAll() { this.map.clear(); }
}

function proxy(upstreamCalls = []) {
  const storage = new MemoryStorage();
  const budget = { spend: (visitor, tokens, limits) => DailyBudget.spendIn(storage, visitor, tokens, limits) };
  const fetcher = async (url, init) => {
    upstreamCalls.push({ url, init });
    return new Response('{"choices":[]}', { status: 200, headers: { "Content-Type": "application/json" } });
  };
  return new ProxyHandler(new ProxyConfig(ENV), budget, fetcher);
}

function chat(body, headers = {}) {
  return new Request("https://proxy.test/v1/chat/completions", {
    method: "POST",
    headers: { Origin: ORIGIN, "Content-Type": "application/json", "CF-Connecting-IP": "203.0.113.9", ...headers },
    body: JSON.stringify(body),
  });
}

test("forwards an allowed model with the server key and caps max_tokens", async () => {
  const calls = [];
  const response = await proxy(calls).handle(chat({ model: "alibaba/qwen3.8-flash", max_tokens: 99999, messages: [] }));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), ORIGIN);
  assert.equal(calls[0].init.headers.Authorization, "Bearer server-key");
  assert.equal(JSON.parse(calls[0].init.body).max_tokens, 1000);
});

test("forwards only chat fields and never spends a negative amount", async () => {
  const calls = [];
  const handler = proxy(calls);
  await handler.handle(chat({ model: "alibaba/qwen3.8-flash", max_tokens: -5000, n: 8, best_of: 8, messages: [] }));
  const sent = JSON.parse(calls[0].init.body);
  assert.deepEqual(Object.keys(sent).sort(), ["max_tokens", "messages", "model", "stream"]);
  assert.equal(sent.max_tokens, 1000);
  assert.deepEqual(await DailyBudget.spendIn(new MemoryStorage(), "v", -10, { daily: 10, visitor: 10 }), { ok: false, reason: "size" });
  const image = await handler.handle(chat({ model: "alibaba/qwen3.8-flash", messages: [{ role: "user", content: [{ type: "image_url", image_url: { url: "https://x.test/a.png" } }] }] }));
  assert.equal(image.status, 400);
  assert.equal(calls.length, 1);
});

test("refuses other models, visitor keys and other origins without calling upstream", async () => {
  const calls = [];
  const handler = proxy(calls);
  const model = await handler.handle(chat({ model: "big/expensive", messages: [] }));
  assert.equal(await model.text(), MESSAGES.model);
  const keyed = await handler.handle(chat({ model: "alibaba/qwen3.8-flash", messages: [] }, { Authorization: "Bearer visitor" }));
  assert.equal(keyed.status, 400);
  const foreign = await handler.handle(chat({ model: "alibaba/qwen3.8-flash", messages: [] }, { Origin: "https://evil.test" }));
  assert.equal(foreign.status, 403);
  assert.equal(calls.length, 0);
});

test("stops each visitor, then everyone, once the caps are spent", async () => {
  const handler = proxy();
  const ask = ip => handler.handle(chat({ model: "alibaba/qwen3.8-flash", messages: [] }, { "CF-Connecting-IP": ip }));
  assert.equal((await ask("198.51.100.1")).status, 200);
  const second = await ask("198.51.100.1");
  assert.equal(second.status, 429);
  assert.equal(await second.text(), MESSAGES.visitor);
  assert.equal(second.headers.get("Content-Type"), "text/plain; charset=utf-8");
  assert.equal((await ask("198.51.100.2")).status, 200);
  const third = await ask("198.51.100.3");
  assert.equal(await third.text(), MESSAGES.spent);
});

test("refuses to spend when a limit or the key is missing", async () => {
  const handler = new ProxyHandler(new ProxyConfig({ ...ENV, DAILY_TOKEN_CAP: "" }), { spend: () => assert.fail("spent") }, () => assert.fail("called"));
  const response = await handler.handle(chat({ model: "alibaba/qwen3.8-flash", messages: [] }));
  assert.equal(response.status, 503);
});
