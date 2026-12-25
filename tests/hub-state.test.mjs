// Imports from dist/, where the hub's shared modules sit beside it (npm test builds first).
import assert from "node:assert/strict";
import test from "node:test";
import { HubState } from "../dist/hub/js/hub-state.js";

const PARTNERS = [{ id: "cibening", code: "CBN", name: "Posko SDN 2 Cibening", area: "Cibening", site: "http://localhost:8083/", tool: "posko_cibening" }];
const memory = () => {
  const map = new Map();
  return { get: key => map.get(key) ?? null, set: (key, value) => map.set(key, value) };
};

test("a notice keeps the phone slot and refuses a written phone number", () => {
  const hub = new HubState(PARTNERS, memory());
  const refused = hub.showNotice({ indonesian: "Dicari Joko, 67. Hubungi 0812 3456 7890.", english: "Looking for Joko, 67. Call [your phone number]." });
  assert.equal(refused.ok, false);
  assert.equal(refused.field, "indonesian");
  hub.showNotice({ indonesian: "Dicari Joko, 67. Hubungi [nomor HP Anda].", english: "Looking for Joko, 67. Call [your phone number]." });
  assert.equal(hub.noticeFor("english", "0812 1111 2222"), "Looking for Joko, 67. Call 0812 1111 2222.");
});

test("a result needs board codes of that posko", () => {
  const hub = new HubState(PARTNERS, memory());
  const wrong = hub.recordResult({ posko: "cibening", outcome: "match", matches: [{ board: "SKM-001", name: "Djoko S.", status: "staying" }] });
  assert.equal(wrong.ok, false);
  assert.equal(hub.recordResult({ posko: "cibening", outcome: "match", matches: [{ board: "cbn-001", name: "Djoko S.", status: "staying" }] }).ok, true);
  assert.equal(hub.state().results[0].matches[0].board, "CBN-001");
  // A posko's page is another site, so its board cannot put free text in the hub's summary.
  hub.recordFound("cibening", { matches: [{ board: "CBN-001. Call 0812", name: "Djoko S." }], posko: {} });
  assert.equal(hub.state().results[0].outcome, "failed");
  hub.recordFound("cibening", { matches: [{ board: "CBN-1000", name: "Djoko S." }], posko: {} });
  assert.equal(hub.state().results[0].outcome, "match");
});

test("a posko that did not answer is never reported as no match", () => {
  const summary = (...outcomes) => HubState.searchSummary(outcomes.map(outcome => ({ outcome })));
  assert.match(summary("failed", "failed"), /^No posko answered/);
  assert.match(summary("no_match", "failed"), /1 did not answer/);
  assert.match(summary("match", "failed"), /^1 posko has a possible match.*1 did not answer/);
  assert.doesNotMatch(summary("match", "no_match"), /did not answer/);
});
