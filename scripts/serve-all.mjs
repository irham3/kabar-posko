// Serves every built site on its own origin, with the headers in its _headers file, the
// way a static host such as Cloudflare Pages would.
//
// Usage: node scripts/serve-all.mjs [--env local]   (build first with npm run build)
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".hocon": "text/plain; charset=utf-8",
};

/**
 * One static site on one origin.
 */
class StaticSite {
  /**
   * @param dir The built site folder.
   * @param origin The origin it is served on, such as http://localhost:8081.
   */
  constructor(dir, origin) {
    this.dir = dir;
    this.origin = new URL(origin);
  }

  /**
   * Read the _headers file into rules of {pattern, headers}.
   */
  async loadHeaders() {
    const text = await readFile(path.join(this.dir, "_headers"), "utf8");
    this.rules = [];
    for (const line of text.split("\n")) {
      if (line.startsWith("/")) {
        this.rules.push({ pattern: line.trim(), headers: {} });
      } else if (line.trim() && this.rules.length) {
        const [name, ...value] = line.trim().split(":");
        this.rules.at(-1).headers[name.trim()] = value.join(":").trim();
      }
    }
  }

  /**
   * The headers for a path, from every matching rule.
   *
   * @param urlPath The request path.
   * @return {object} The headers.
   */
  headersFor(urlPath) {
    const headers = { "Cache-Control": "no-store" };
    for (const rule of this.rules) {
      const matches = rule.pattern.endsWith("*") ? urlPath.startsWith(rule.pattern.slice(0, -1)) : urlPath === rule.pattern;
      if (matches) {
        Object.assign(headers, rule.headers);
      }
    }
    return headers;
  }

  /**
   * Answer one request with a file from the folder, never outside it.
   *
   * @param request The request.
   * @param response The response.
   */
  async handle(request, response) {
    const asked = decodeURIComponent(new URL(request.url, this.origin).pathname);
    let urlPath = asked;
    if (urlPath.endsWith("/")) {
      urlPath += "index.html";
    }
    const file = path.resolve(this.dir, `.${urlPath}`);
    if (!file.startsWith(this.dir + path.sep) || request.method !== "GET") {
      response.writeHead(request.method === "GET" ? 404 : 405).end();
      return;
    }
    try {
      const body = await readFile(file);
      response.writeHead(200, { ...this.headersFor(asked), "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
      response.end(body);
    } catch {
      response.writeHead(404, { ...this.headersFor(asked), "Content-Type": TYPES[".html"] });
      // A rebuild empties the folder for a moment, so even this page can be missing.
      response.end(await readFile(path.join(this.dir, "404.html")).catch(() => "Not found"));
    }
  }

  /**
   * Start listening on the origin's host and port.
   */
  async listen() {
    await this.loadHeaders();
    const host = this.origin.hostname.replace(/^\[|\]$/g, "");
    createServer((request, response) => this.handle(request, response)).listen(Number(this.origin.port), host);
    console.log(`${path.basename(this.dir)}: ${this.origin.origin}/`);
  }
}

const envIndex = process.argv.indexOf("--env");
const env = envIndex > -1 ? process.argv[envIndex + 1] : "local";
const config = JSON.parse(await readFile(path.join(ROOT, "config", `sites.${env}.json`), "utf8"));
const sites = [["hub", config.hub.origin], ...config.posko.map(posko => [posko.id, posko.origin])];
for (const [name, origin] of sites) {
  await new StaticSite(path.join(ROOT, "dist", name), origin).listen();
}
