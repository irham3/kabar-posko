// Builds the Kabar Posko hub and one site per posko into dist/, ready for any static host.
//
// Usage: node scripts/build-sites.mjs [--env local|prod]
//
// Each site gets the shared page code, fonts and motion libraries, an unchanged copy of
// the agent runtime, its agent manifest and network, and hosting headers. For a posko the
// build reads data/posko/<id>.json, the posko's own list, and publishes only the masked
// board (posko-data.json). The build fails on any error or warning from build_network.mjs.
import { execFileSync } from "node:child_process";
import { build as bundle } from "esbuild";
import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Board } from "../sites/shared/js/board.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.join(ROOT, "dist");
const PROTOCOL = "nsdeploy";
// Font files by the site that uses them, each [package, file].
const FONTS = {
  shared: [
    ["atkinson-hyperlegible-next", "atkinson-hyperlegible-next-latin-400-normal.woff2"],
    ["atkinson-hyperlegible-next", "atkinson-hyperlegible-next-latin-600-normal.woff2"],
    ["ibm-plex-mono", "ibm-plex-mono-latin-500-normal.woff2"],
  ],
  hub: [["atkinson-hyperlegible-next", "atkinson-hyperlegible-next-latin-700-normal.woff2"]],
  posko: [
    ["young-serif", "young-serif-latin-400-normal.woff2"],
    ["kalam", "kalam-latin-400-normal.woff2"],
    ["kalam", "kalam-latin-700-normal.woff2"],
  ],
};

/**
 * Assembles every site and runs the network build on each.
 */
class SiteBuilder {
  /**
   * @param config The parsed config/sites.<env>.json.
   */
  constructor(config) {
    this.config = config;
  }

  /**
   * Build the hub and every posko.
   */
  async run() {
    this.assertReady();
    await rm(DIST, { recursive: true, force: true });
    const sources = [];
    for (const posko of this.config.posko) {
      sources.push({ ...posko, data: JSON.parse(await readFile(path.join(ROOT, "data/posko", `${posko.id}.json`), "utf8")) });
    }
    for (const posko of sources) {
      await this.buildPosko(posko);
    }
    await this.buildHub(sources);
    console.log(`Built ${sources.length + 1} sites in ${path.relative(ROOT, DIST)}/ for ${this.config.env}.`);
  }

  /**
   * Refuse a config that still has placeholders, so nothing half-configured ships.
   */
  assertReady() {
    const text = JSON.stringify(this.config);
    if (text.includes("REPLACE")) {
      throw new Error("The config still has a REPLACE placeholder. Fill in the proxy URL in config/sites.prod.json first (see docs/deploy.md).");
    }
  }

  /**
   * Build one posko site.
   *
   * @param posko {id, origin, data}.
   */
  async buildPosko(posko) {
    const out = path.join(DIST, posko.id);
    const network = `posko_${posko.id}`;
    const siteUrl = `${posko.origin}/`;
    const tokens = {
      POSKO_ID: posko.id,
      POSKO_NAME: posko.data.name,
      // A word joiner after each hyphen keeps a name such as Al-Ikhlas on one line.
      POSKO_TITLE: posko.data.name.replaceAll("-", "-\u2060"),
      KIND: posko.data.kind,
      AREA: posko.data.area,
      ADDRESS: posko.data.address,
      DESK_HOURS: posko.data.deskHours,
      UPDATED: posko.data.updated,
      CODE: posko.data.code,
      SITE_URL: siteUrl,
      HUB_URL: `${this.config.hub.origin}/`,
      JSON_LD: SiteBuilder.jsonLd({
        "@context": "https://schema.org",
        "@type": "Place",
        name: posko.data.name,
        url: siteUrl,
        address: { "@type": "PostalAddress", streetAddress: posko.data.address, addressLocality: posko.data.area, addressCountry: "ID" },
      }),
    };
    await this.copySite("posko", out, tokens, network);
    await writeFile(path.join(out, "posko-data.json"), `${JSON.stringify(await Board.publish(posko.data), null, 2)}\n`);
    await writeFile(path.join(out, "bridge", "callers.js"),
      `// Written by scripts/build-sites.mjs from config/sites.${this.config.env}.json.\nexport const CALLERS = ${JSON.stringify([this.config.hub.origin])};\n`);
    await this.writeManifest(out, {
      brand: `${posko.data.name} desk`,
      color: "#2f6db0",
      network,
      frontMan: "posko_desk",
      description: `Ask ${posko.data.name} whether someone is registered there, in any spelling, and how to collect them.`,
      agentTools: ["get_posko_state", "find_person", "add_arrivals", "record_handover"],
      peers: [],
    });
    await this.writeHostFiles(out, siteUrl, network, ["posko-data.json"]);
    this.buildNetwork(out, network);
  }

  /**
   * Build the hub, which calls every posko's network.
   *
   * @param poskos The posko configs with their data.
   */
  async buildHub(poskos) {
    const out = path.join(DIST, "hub");
    const network = this.config.hub.network;
    const siteUrl = `${this.config.hub.origin}/`;
    const partners = poskos.map(posko => ({
      id: posko.id,
      name: posko.data.name,
      kind: posko.data.kind,
      code: posko.data.code,
      area: posko.data.area,
      address: posko.data.address,
      origin: posko.origin,
      site: `${posko.origin}/`,
      network: `${posko.origin}/posko_${posko.id}`,
      tool: `posko_${posko.id}`,
      deskHours: posko.data.deskHours,
      needs: posko.data.needs,
      updated: posko.data.updated,
    }));
    const tokens = {
      SITE_URL: siteUrl,
      VOLUNTEER_URL: `${partners.at(-1).site}?view=volunteer#desk`,
      PARTNER_TOOLS: partners.map(partner => `"${partner.network}"`).join(", "),
      LINK_LABELS: partners.map(partner => `"${partner.network}": "${partner.name}"`).join(",\n        "),
      ASK_TOOLS: partners.map(partner => partner.tool).join(", "),
      PARTNER_LINES: partners.map(partner => `- ${partner.tool} is ${partner.name}.`).join("\n"),
      JSON_LD: SiteBuilder.jsonLd({
        "@context": "https://schema.org",
        "@type": "WebApplication",
        name: "Kabar Posko",
        url: siteUrl,
        applicationCategory: "UtilitiesApplication",
        description: "Ask every evacuation post at once whether a missing relative is registered there.",
        inLanguage: ["en", "id"],
        isAccessibleForFree: true,
      }),
    };
    await this.copySite("hub", out, tokens, network);
    await writeFile(path.join(out, "partners.json"), `${JSON.stringify(partners, null, 2)}\n`);
    await this.writeManifest(out, {
      brand: "Kabar Posko",
      color: "#14181a",
      network,
      frontMan: "cari_kerabat",
      description: "Ask every posko at once whether a missing relative is registered there.",
      agentTools: ["get_hub_state", "name_variants", "record_result", "pin_lead", "unpin_lead", "show_notice"],
      peers: partners.map(partner => partner.origin),
      peerNote: `Asks the visitor on a consent card before each call. Partners: ${partners.map(partner => `${partner.name} (${partner.origin}) answers from its own public board`).join("; ")}.`,
    });
    await this.writeHostFiles(out, siteUrl, network, [], partners.map(partner => partner.origin));
    this.buildNetwork(out, network);
  }

  /**
   * Copy a site's sources, the shared code, fonts, motion libraries and the runtime,
   * filling {{TOKENS}} in its HTML and HOCON.
   *
   * @param kind "hub" or "posko".
   * @param out The output folder.
   * @param tokens Values for {{NAME}} placeholders.
   * @param network The network name, for the HOCON file name.
   */
  async copySite(kind, out, tokens, network) {
    const source = path.join(ROOT, "sites", kind);
    await cp(source, out, { recursive: true, filter: from => !from.endsWith(".hocon") });
    for (const file of await SiteBuilder.files(out, ".html")) {
      await writeFile(file, SiteBuilder.fill(await readFile(file, "utf8"), tokens, SiteBuilder.escapeHtml));
    }
    const hocon = await readFile(path.join(source, `${kind}.hocon`), "utf8");
    await writeFile(path.join(out, `${network}.hocon`), SiteBuilder.fill(hocon, tokens, value => value));
    await cp(path.join(ROOT, "sites/shared"), path.join(out, "shared"), { recursive: true });
    await cp(path.join(ROOT, "vendor/agentify-website/runtime"), path.join(out, "runtime"), { recursive: true });
    const modules = path.join(ROOT, "node_modules");
    const fonts = path.join(out, "shared/fonts");
    await mkdir(fonts, { recursive: true });
    for (const [pkg, file] of [...FONTS.shared, ...FONTS[kind]]) {
      await cp(path.join(modules, "@fontsource", pkg, "files", file), path.join(fonts, file));
      await cp(path.join(modules, "@fontsource", pkg, "LICENSE"), path.join(fonts, `${pkg}-LICENSE.txt`));
    }
    const vendor = path.join(out, "shared/vendor");
    await mkdir(vendor, { recursive: true });
    for (const file of ["gsap/dist/gsap.min.js", "gsap/dist/ScrollTrigger.min.js", "motion/dist/motion.js", "lenis/dist/lenis.mjs"]) {
      // The maps are not shipped, so drop the comment that points at them.
      const code = await readFile(path.join(modules, file), "utf8");
      await writeFile(path.join(vendor, path.basename(file)), code.replace(/\n\/\/# sourceMappingURL=\S+\s*$/, "\n"));
    }
    if (kind === "posko") {
      await this.bundleVillage(out);
    }
    // Only the posko pages show the village, and there it is already bundled.
    await rm(path.join(out, "shared/village"), { recursive: true });
    await SiteBuilder.preloadRuntime(out);
  }

  /**
   * Bundle the village behind a posko's page: only the parts of three.js it uses are shipped.
   *
   * @param out The site folder.
   */
  async bundleVillage(out) {
    await bundle({ entryPoints: [path.join(ROOT, "sites/shared/village/world.js")], outfile: path.join(out, "js/world.js"), bundle: true, format: "esm", minify: true, legalComments: "eof" });
  }

  /**
   * Preload the runtime's modules, so the chat is drawn without waiting for each level of
   * imports in turn. A visitor, or the conformance checker, otherwise meets the page's
   * own forms first.
   *
   * @param out The site folder.
   */
  static async preloadRuntime(out) {
    const unused = new Set(["sandbox-worker.js", "langchain-runner.mjs"]);
    const entries = await readdir(path.join(out, "runtime"), { recursive: true });
    const links = entries
      .filter(name => /\.m?js$/.test(name) && !unused.has(name))
      .sort()
      .map(name => `    <link rel="modulepreload" href="runtime/${name}">`)
      .join("\n");
    const page = path.join(out, "index.html");
    const html = await readFile(page, "utf8");
    await writeFile(page, html.replace("</head>", `${links}\n  </head>`));
  }

  /**
   * Write agent-manifest.json and links.json.
   *
   * @param out The site folder.
   * @param site {brand, color, network, frontMan, description, agentTools, peers, peerNote}.
   */
  async writeManifest(out, site) {
    const hocon = await readFile(path.join(out, `${site.network}.hocon`), "utf8");
    const samples = SiteBuilder.sampleQueries(hocon);
    const router = this.config.llmRouter;
    const manifest = {
      brand: site.brand,
      networks: [{
        name: site.network,
        front_man: site.frontMan,
        hocon: `./${site.network}.network.json`,
        description: site.description,
        tags: ["agentified-website", "kabar-posko", "disaster-relief", "family-tracing"],
        sample_queries: samples,
      }],
      llm_router: {
        base_url: router.base_url,
        mock: false,
        byok_router: router.byok_router,
        ...(router.publisher_funded ? { publisher_funded: true } : {}),
      },
      allowed_peers: site.peers,
      peer_policy: {
        mode: "closed",
        deny_origins: [],
        note: site.peerNote ?? "Local agents and page-local actions only.",
      },
      agent_mcp: {
        protocol: `${PROTOCOL}-agent-mcp/v1`,
        network: site.network,
        front_man: site.frontMan,
        available: false,
        reason: "This is a static bundle; a public MCP facade requires an application host.",
      },
      theme: { primary: site.color },
      linking: {
        protocol: `${PROTOCOL}-link/v1`,
        exports: [{ network: site.network, front_man: site.frontMan, aliases: [site.network, site.frontMan], url: site.network }],
        imports: [],
        link_updates: { mode: "browser-local" },
      },
      deployment: {
        mode: "static",
        self_contained_runtime: true,
        browser_mock: false,
        direct_byok: true,
        direct_mcp_requires_cors: true,
        public_mcp_facade: false,
      },
      actions: {
        version: 1,
        module: "./site-actions.js",
        bridge: "./bridge/action-bridge.html",
        agentTools: site.agentTools,
      },
    };
    await writeFile(path.join(out, "agent-manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
    await writeFile(path.join(out, "links.json"), `${JSON.stringify({ version: 1, networks: { [site.network]: {} } }, null, 2)}\n`);
  }

  /**
   * Write the hosting headers, robots.txt and sitemap.xml.
   *
   * @param out The site folder.
   * @param siteUrl The site's address, ending in "/".
   * @param network The network name.
   * @param publicData Extra data files other sites may read.
   * @param partners Origins of the partner sites the page may load a bridge from.
   */
  async writeHostFiles(out, siteUrl, network, publicData, partners = []) {
    const cors = ["/agent-manifest.json", `/${network}.network.json`, "/links.json", "/agent-mcp.json",
      `/.well-known/${PROTOCOL}.json`, `/.well-known/${PROTOCOL}-agent.json`, ...publicData.map(file => `/${file}`)];
    const page = [
      "/*",
      "  X-Content-Type-Options: nosniff",
      "  Referrer-Policy: strict-origin-when-cross-origin",
      "  Permissions-Policy: camera=(), microphone=(), geolocation=()",
    ];
    // Only this site's own code runs. connect-src stays open to any https address, because
    // the visitor picks the AI provider, and to a model on their own computer.
    const policy = [
      "default-src 'none'", "script-src 'self'", "worker-src 'self' blob:", "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:", "font-src 'self'", `connect-src 'self' https: http://localhost:* http://127.0.0.1:* ${partners.join(" ")}`.trim(),
      `frame-src 'self' ${partners.join(" ")}`.trim(), "base-uri 'none'", "form-action 'self'", "object-src 'none'",
      "require-trusted-types-for 'script'", "trusted-types agentify-website",
    ];
    const header = `  Content-Security-Policy: ${[...policy, "frame-ancestors 'none'"].join("; ")}`;
    page.push("/", header, "/index.html", header, "/404.html", header,
      "/bridge/*", "  Content-Security-Policy: default-src 'none'; script-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'");
    const lines = [...page, ...cors.flatMap(file => [file, "  Access-Control-Allow-Origin: *"]),
      "/runtime/sandbox-worker.js",
      "  Content-Security-Policy: default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'"];
    await writeFile(path.join(out, "_headers"), `${lines.join("\n")}\n`);
    // A host answers any unknown address with 404.html, which no path rule can name, so that
    // page carries the policy itself.
    const missing = path.join(out, "404.html");
    const html = await readFile(missing, "utf8");
    await writeFile(missing, html.replace("<head>", `<head>\n    <meta http-equiv="Content-Security-Policy" content="${policy.join("; ")}">`));
    await writeFile(path.join(out, "robots.txt"), `User-agent: *\nAllow: /\nDisallow: /bridge/\nSitemap: ${siteUrl}sitemap.xml\n`);
    await writeFile(path.join(out, "sitemap.xml"),
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${siteUrl}</loc></url>\n</urlset>\n`);
  }

  /**
   * Run build_network.mjs on a site and fail on any error or warning.
   *
   * @param out The site folder.
   * @param network The network name.
   */
  buildNetwork(out, network) {
    const script = path.join(ROOT, "vendor/agentify-website/scripts/build_network.mjs");
    let output;
    try {
      output = execFileSync(process.execPath, [script, `${network}.hocon`, "--manifest", "agent-manifest.json"], { cwd: out, encoding: "utf8", stdio: "pipe" });
    } catch (error) {
      throw new Error(`build_network failed for ${network}:\n${error.stdout}${error.stderr}`, { cause: error });
    }
    const warnings = output.split("\n").filter(line => line.startsWith("WARNING"));
    if (warnings.length) {
      throw new Error(`build_network warned for ${network}:\n${output}`);
    }
  }

  /**
   * The sample queries in a HOCON file's metadata, so the manifest matches the network.
   *
   * @param hocon The filled HOCON text.
   * @return The queries.
   */
  static sampleQueries(hocon) {
    const block = /"sample_queries":\s*\[([\s\S]*?)\]/.exec(hocon);
    return block ? [...block[1].matchAll(/"((?:[^"\\]|\\.)*)"/g)].map(match => JSON.parse(`"${match[1]}"`)) : [];
  }

  /**
   * Replace {{NAME}} placeholders.
   *
   * @param text The template text.
   * @param tokens Values by name.
   * @param escape How to escape a value for the file type.
   * @return The filled text.
   */
  static fill(text, tokens, escape) {
    return text.replace(/\{\{([A-Z_]+)\}\}/g, (whole, name) => {
      if (!Object.hasOwn(tokens, name)) {
        throw new Error(`No value for ${whole}`);
      }
      return name === "JSON_LD" ? tokens[name] : escape(String(tokens[name]));
    });
  }

  /**
   * Escape text for HTML content and attributes.
   *
   * @param value The text.
   * @return The escaped text.
   */
  static escapeHtml(value) {
    return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  /**
   * JSON for a script element, with "<" escaped so it cannot close the element.
   *
   * @param data The structured data.
   * @return The JSON text.
   */
  static jsonLd(data) {
    return JSON.stringify(data).replace(/</g, "\\u003c");
  }

  /**
   * Every file under a folder with an extension.
   *
   * @param dir The folder.
   * @param ext The extension, such as ".html".
   * @return The file paths.
   */
  static async files(dir, ext) {
    const entries = await readdir(dir, { recursive: true, withFileTypes: true });
    return entries.filter(entry => entry.isFile() && entry.name.endsWith(ext)).map(entry => path.join(entry.parentPath, entry.name));
  }
}

const envIndex = process.argv.indexOf("--env");
const env = envIndex > -1 ? process.argv[envIndex + 1] : "local";
const config = JSON.parse(await readFile(path.join(ROOT, "config", `sites.${env}.json`), "utf8"));
await new SiteBuilder(config).run();
