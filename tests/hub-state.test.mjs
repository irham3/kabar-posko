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

test("a shelter that did not answer is never reported as no match", () => {
  const found = [{ board: "CBN-001", name: "Djoko S.", status: "Staying at this posko" }];
  const summary = (...outcomes) => HubState.searchSummary(outcomes.map(outcome => ({ outcome, matches: outcome === "match" ? found : [] })));
  assert.match(summary("failed", "failed"), /^No shelter answered/);
  assert.match(summary("no_match", "failed"), /^No match yet.*1 shelter did not answer/);
  assert.match(summary("match", "failed"), /^1 possible match: CBN-001.*1 shelter did not answer/);
  assert.doesNotMatch(summary("match", "no_match"), /did not answer/);
});

test("someone who already left with family is not sent to the desk with a code", () => {
  const match = status => [{ outcome: "match", matches: [{ board: "CBN-001", name: "Djoko S.", status }] }];
  assert.match(HubState.searchSummary(match("Collected by family")), /^Already collected by family: CBN-001/);
  assert.match(HubState.searchSummary(match("Staying at this posko")), /possible match/);
});

test("the one search field holds a name with or without an age", () => {
  assert.deepEqual(HubState.readQuery(" Joko Santoso, 67 "), { name: "Joko Santoso", age: 67 });
  assert.deepEqual(HubState.readQuery("Joko Santoso sekitar 67 tahun"), { name: "Joko Santoso", age: 67 });
  assert.deepEqual(HubState.readQuery("Joko Santoso"), { name: "Joko Santoso", age: null });
  // A phone number is not an age.
  assert.equal(HubState.readQuery("Joko 0812 3456 7890").age, null);
});

test("a family gets a notice without the assistant, and never with a number from the name", () => {
  const hub = new HubState(PARTNERS, memory());
  assert.equal(hub.writeNotice({ name: "Joko Santoso", age: 67 }).ok, true);
  assert.match(hub.noticeFor("indonesian", "0812 1111 2222"), /Joko Santoso, sekitar 67 tahun.*0812 1111 2222/);
  hub.recordFound("cibening", { matches: [{ board: "CBN-001", name: "Djoko S.", status: "Staying at this posko" }] });
  hub.writeNotice({ name: "Joko Santoso", age: 67 });
  assert.match(hub.noticeFor("english", ""), /Possibly at Posko SDN 2 Cibening \(code CBN-001\), not confirmed yet/);
  assert.equal(hub.writeNotice({ name: "Joko 0812 3456 7890", age: null }).ok, false);
});

test("a late answer to an older search is dropped, and another person starts a clean board", async () => {
  const hub = new HubState(PARTNERS, memory());
  let release;
  const slow = new Promise(resolve => { release = resolve; });
  const old = hub.searchBoards({ name: "Joko Santoso", age: null }, () => slow);
  hub.clearSearch();
  release({ ok: false, status: 503 });
  assert.equal((await old).current, false);
  assert.deepEqual(hub.results, {});

  const second = { ...PARTNERS[0], id: "wates", code: "WTS" };
  const two = new HubState([PARTNERS[0], second], memory());
  two.recordResult({ posko: PARTNERS[0].id, outcome: "no_match", searchedFor: "Joko Santoso" });
  two.recordResult({ posko: "wates", outcome: "no_match", searchedFor: "Siti Rahmawati" });
  assert.deepEqual(Object.keys(two.results), ["wates"]);
  // The assistant may write the same person in another spelling, or with the age.
  two.recordResult({ posko: PARTNERS[0].id, outcome: "no_match", searchedFor: "Sitti Rahmawati, 34" });
  assert.equal(Object.keys(two.results).length, 2);
});

test("damaged browser storage counts as no saved matches", () => {
  const hub = new HubState(PARTNERS, { get: () => ({ oops: 1 }), set() {} });
  assert.deepEqual(hub.leads(), []);
});
