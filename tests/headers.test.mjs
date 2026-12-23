// Every page a visitor can reach carries the policy (npm test builds dist/ first).
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("pages carry the policy, unknown addresses too, and the bridge can still be framed", async () => {
  for (const site of ["hub", "cibening"]) {
    const headers = await readFile(new URL(`../dist/${site}/_headers`, import.meta.url), "utf8");
    for (const page of ["/", "/index.html", "/404.html"]) {
      assert.match(headers, new RegExp(`^${page}\n  Content-Security-Policy: .*script-src 'self'.*frame-ancestors 'none'$`, "m"));
    }
    assert.doesNotMatch(/^\/bridge\/\*\n(.*)$/m.exec(headers)[1], /frame-ancestors/);
    const missing = await readFile(new URL(`../dist/${site}/404.html`, import.meta.url), "utf8");
    assert.match(missing, /<meta http-equiv="Content-Security-Policy" content="[^"]*script-src 'self'/);
  }
});
