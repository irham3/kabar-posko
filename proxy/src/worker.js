// The hub's publisher-funded model router: a Cloudflare Worker that forwards OpenAI-style
// chat requests to one upstream provider with the site's own key, so visitors can try the
// assistant without a key of their own.
//
// It never accepts a visitor's key, only allows listed models, caps max_tokens and the
// request size, limits each visitor per day, and stops for everyone once the day's token
// budget is spent. The budget lives in one Durable Object, so the cap holds exactly.
// Refusals are text/plain, which the runtime shows to the visitor as written.

/**
 * Settings, read from the Worker's environment.
 */
export class ProxyConfig {
  /**
   * @param env The Worker environment.
   */
  constructor(env) {
    this.upstream = String(env.UPSTREAM_URL || "").replace(/\/$/, "");
    this.key = env.UPSTREAM_KEY || "";
    this.models = String(env.ALLOWED_MODELS || "").split(",").map(model => model.trim()).filter(Boolean);
    this.origins = String(env.ALLOWED_ORIGINS || "").split(",").map(origin => origin.trim()).filter(Boolean);
    this.dailyTokens = Number(env.DAILY_TOKEN_CAP || 0);
    this.visitorTokens = Number(env.VISITOR_TOKEN_CAP || 0);
    this.maxTokens = Number(env.MAX_TOKENS || 1200);
    this.maxBodyBytes = Number(env.MAX_BODY_BYTES || 60000);
  }

  /**
   * Tell whether the Worker is set up well enough to spend money safely.
   *
   * @return {boolean} True when every limit and the key are present.
   */
  ready() {
    return Boolean(this.upstream.startsWith("https://") && this.key && this.models.length && this.origins.length
      && this.dailyTokens > 0 && this.visitorTokens > 0);
  }
}

/**
 * The words visitors read when the proxy refuses.
 */
export const MESSAGES = {
  spent: "Today's free allowance on this site is used up. To keep going, add your own key in ⚙ AI model settings.",
  visitor: "You have used this browser's free allowance for today. To keep going, add your own key in ⚙ AI model settings.",
  model: "This site's free allowance covers only its own model. To use another model, add your own key in ⚙ AI model settings.",
  size: "That conversation is too long for the free allowance. Start a new chat, or add your own key in ⚙ AI model settings.",
  key: "This free route takes no key. Your key goes to your own provider in ⚙ AI model settings.",
  closed: "The free allowance is not available right now. Add your own key in ⚙ AI model settings.",
  upstream: "The AI provider did not answer. Try again in a minute.",
};

/**
 * Handles one request to the proxy.
 */
export class ProxyHandler {
  /**
   * @param config A ProxyConfig.
   * @param budget {spend(visitor, tokens, limits)} that answers {ok, reason}.
   * @param fetcher fetch, or a stand-in in tests.
   */
  constructor(config, budget, fetcher) {
    this.config = config;
    this.budget = budget;
    this.fetcher = fetcher;
  }

  /**
   * Answer a request.
   *
   * @param request The incoming request.
   * @return {Promise<Response>} The response.
   */
  async handle(request) {
    const origin = request.headers.get("Origin") || "";
    const cors = this.cors(origin);
    if (!cors) {
      return new Response("This route serves the Kabar Posko hub only.", { status: 403, headers: { "Content-Type": "text/plain; charset=utf-8" } });
    }
    const path = new URL(request.url).pathname.replace(/\/$/, "");
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }
    if (request.method === "GET" && path === "/v1/models") {
      return Response.json({ object: "list", data: this.config.models.map(id => ({ id, object: "model" })) }, { headers: cors });
    }
    if (request.method !== "POST" || path !== "/v1/chat/completions") {
      return this.refuse(404, "Not found.", cors);
    }
    if (!this.config.ready()) {
      return this.refuse(503, MESSAGES.closed, cors);
    }
    if (request.headers.has("Authorization")) {
      return this.refuse(400, MESSAGES.key, cors);
    }
    const text = await request.text();
    if (new TextEncoder().encode(text).length > this.config.maxBodyBytes) {
      return this.refuse(413, MESSAGES.size, cors);
    }
    let body;
    try {
      body = JSON.parse(text);
    } catch {
      return this.refuse(400, "The request was not valid JSON.", cors);
    }
    if (!this.config.models.includes(body?.model)) {
      return this.refuse(400, MESSAGES.model, cors);
    }
    const forward = ProxyHandler.forwardBody(body, this.config.maxTokens);
    if (!forward) {
      return this.refuse(400, "The request was not a chat request this route accepts.", cors);
    }
    const sent = JSON.stringify(forward);
    if (new TextEncoder().encode(sent).length > this.config.maxBodyBytes) {
      return this.refuse(413, MESSAGES.size, cors);
    }
    const tokens = ProxyHandler.estimate(sent) + forward.max_tokens;
    const visitor = await ProxyHandler.visitorId(request);
    const spend = await this.budget.spend(visitor, tokens, { daily: this.config.dailyTokens, visitor: this.config.visitorTokens });
    if (!spend.ok) {
      return this.refuse(429, MESSAGES[spend.reason], cors);
    }
    let upstream;
    try {
      upstream = await this.fetcher(`${this.config.upstream}/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${this.config.key}` },
        body: sent,
      });
    } catch {
      return this.refuse(502, MESSAGES.upstream, cors);
    }
    if (!upstream.ok) {
      // The provider's reply may name the account, so the visitor gets a plain message.
      return this.refuse(502, MESSAGES.upstream, cors);
    }
    const headers = new Headers(cors);
    headers.set("Content-Type", upstream.headers.get("Content-Type") || "application/json");
    return new Response(upstream.body, { status: 200, headers });
  }

  /**
   * CORS headers for an allowed origin, or null.
   *
   * @param origin The request's Origin header.
   * @return {object|null} The headers.
   */
  cors(origin) {
    if (!this.config.origins.includes(origin)) {
      return null;
    }
    return {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age": "600",
      Vary: "Origin",
    };
  }

  /**
   * A plain-text refusal the runtime shows as written.
   *
   * @param status The HTTP status.
   * @param message The visitor's message.
   * @param cors The CORS headers.
   * @return {Response} The response.
   */
  refuse(status, message, cors) {
    return new Response(message, { status, headers: { ...cors, "Content-Type": "text/plain; charset=utf-8" } });
  }

  /**
   * The upstream request, rebuilt from the fields the runtime sends, so a visitor cannot
   * pass provider options that cost more (n, best_of, reasoning settings and the like).
   *
   * @param body The parsed request.
   * @param cap The largest max_tokens allowed.
   * @return {object|null} The request to forward, or null when it is not a chat request.
   */
  static forwardBody(body, cap) {
    const messages = Array.isArray(body.messages) ? body.messages.map(ProxyHandler.message) : null;
    const tools = body.tools === undefined ? [] : Array.isArray(body.tools) && body.tools.length <= 64 ? body.tools.map(ProxyHandler.tool) : null;
    if (!messages || !tools || messages.includes(null) || tools.includes(null)) {
      return null;
    }
    const asked = Number(body.max_tokens);
    const forward = {
      model: body.model,
      messages,
      stream: body.stream === true,
      max_tokens: Number.isInteger(asked) && asked > 0 ? Math.min(asked, cap) : cap,
    };
    if (tools.length) {
      forward.tools = tools;
      forward.tool_choice = "auto";
    }
    return forward;
  }

  /**
   * One chat message with text content only, or null. Image or audio parts would cost
   * far more than their size in the request, so they are refused.
   *
   * @param message A message from the request.
   * @return {object|null} The message to forward.
   */
  static message(message) {
    if (!["system", "user", "assistant", "tool"].includes(message?.role)) {
      return null;
    }
    const content = ProxyHandler.text(message.content);
    if (content === undefined) {
      return null;
    }
    const clean = { role: message.role, content };
    if (message.role === "tool") {
      if (typeof message.tool_call_id !== "string") {
        return null;
      }
      clean.tool_call_id = message.tool_call_id;
      if (typeof message.name === "string") {
        clean.name = message.name.slice(0, 64);
      }
    }
    if (message.role === "assistant" && message.tool_calls !== undefined) {
      const valid = call => typeof call?.id === "string" && typeof call.function?.name === "string" && typeof call.function.arguments === "string";
      if (!Array.isArray(message.tool_calls) || message.tool_calls.length > 16 || !message.tool_calls.every(valid)) {
        return null;
      }
      clean.tool_calls = message.tool_calls.map(call => ({
        id: call.id,
        type: "function",
        function: { name: call.function.name, arguments: call.function.arguments },
      }));
    }
    return clean;
  }

  /**
   * Message content as a string, or undefined when it holds anything but text.
   *
   * @param content A string, null, or a list of {type: "text", text} parts.
   * @return {string|null|undefined} The text.
   */
  static text(content) {
    if (typeof content === "string" || content === null) {
      return content;
    }
    if (Array.isArray(content) && content.every(part => part?.type === "text" && typeof part.text === "string")) {
      return content.map(part => part.text).join("");
    }
    return undefined;
  }

  /**
   * One function tool definition, or null.
   *
   * @param tool A tool from the request.
   * @return {object|null} The tool to forward.
   */
  static tool(tool) {
    const fn = tool?.function;
    if (tool?.type !== "function" || typeof fn?.name !== "string" || (fn.parameters !== undefined && typeof fn.parameters !== "object")) {
      return null;
    }
    const clean = { name: fn.name };
    if (typeof fn.description === "string") {
      clean.description = fn.description;
    }
    if (fn.parameters) {
      clean.parameters = fn.parameters;
    }
    return { type: "function", function: clean };
  }

  /**
   * A rough token count for the prompt: about four characters a token.
   *
   * @param text The request body.
   * @return {number} The estimate.
   */
  static estimate(text) {
    return Math.ceil(text.length / 4);
  }

  /**
   * A daily visitor id: a hash of the address, so no address is stored.
   *
   * @param request The request.
   * @return {Promise<string>} The id.
   */
  static async visitorId(request) {
    const address = request.headers.get("CF-Connecting-IP") || "unknown";
    const day = new Date().toISOString().slice(0, 10);
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${day}:${address}`));
    return [...new Uint8Array(digest).slice(0, 12)].map(byte => byte.toString(16).padStart(2, "0")).join("");
  }
}

/**
 * The day's token budget. One instance holds the whole day's count, so two requests can
 * never both spend the last tokens.
 */
export class DailyBudget {
  /**
   * @param state The Durable Object state.
   */
  constructor(state) {
    this.storage = state.storage;
  }

  /**
   * Spend tokens if both the day and the visitor have enough left.
   *
   * @param request A POST with {visitor, tokens, limits}.
   * @return {Promise<Response>} {ok, reason}.
   */
  async fetch(request) {
    const { visitor, tokens, limits } = await request.json();
    return Response.json(await DailyBudget.spendIn(this.storage, visitor, tokens, limits));
  }

  /**
   * The spending rule, on any storage with get, put and deleteAll.
   *
   * @param storage The storage.
   * @param visitor The visitor id.
   * @param tokens The tokens to spend.
   * @param limits {daily, visitor}.
   * @return {Promise<object>} {ok} or {ok: false, reason: "spent" | "visitor" | "size"}.
   */
  static async spendIn(storage, visitor, tokens, limits) {
    if (!Number.isFinite(tokens) || tokens <= 0) {
      return { ok: false, reason: "size" };
    }
    const day = new Date().toISOString().slice(0, 10);
    if ((await storage.get("day")) !== day) {
      await storage.deleteAll();
      await storage.put("day", day);
    }
    const total = (await storage.get("total")) || 0;
    if (total + tokens > limits.daily) {
      return { ok: false, reason: "spent" };
    }
    const own = (await storage.get(`v:${visitor}`)) || 0;
    if (own + tokens > limits.visitor) {
      return { ok: false, reason: "visitor" };
    }
    await storage.put("total", total + tokens);
    await storage.put(`v:${visitor}`, own + tokens);
    return { ok: true };
  }
}

export default {
  /**
   * The Worker entry point.
   *
   * @param request The request.
   * @param env The environment, with the DAILY_BUDGET Durable Object binding.
   * @return {Promise<Response>} The response.
   */
  async fetch(request, env) {
    const stub = env.DAILY_BUDGET.get(env.DAILY_BUDGET.idFromName("budget"));
    const budget = {
      spend: async (visitor, tokens, limits) => (await stub.fetch("https://budget/spend", {
        method: "POST",
        body: JSON.stringify({ visitor, tokens, limits }),
      })).json(),
    };
    return new ProxyHandler(new ProxyConfig(env), budget, fetch).handle(request);
  },
};
