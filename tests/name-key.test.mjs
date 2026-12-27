import assert from "node:assert/strict";
import test from "node:test";
import { NameKey } from "../sites/shared/js/name-key.js";

test("old, new and regional spellings share one key", () => {
  const same = [
    ["Djoko Santoso", "Joko Santoso"],
    ["Soeharti", "Suharti"],
    ["Sitti Rachmawati", "Siti Rahmawati"],
    ["Fatimah", "Patima"],
    ["Tjahjo", "Cahyo"],
    ["Jusuf", "Yusuf"],
    ["Sjarief", "Syarif"],
    ["Achmad", "Ahmad"],
    ["Moch. Ilham", "Muhammad Ilham"],
    ["M Rizki", "Muhammad Rizki"],
  ];
  for (const [a, b] of same) {
    assert.deepEqual(NameKey.keys(a), NameKey.keys(b), `${a} and ${b}`);
  }
});

test("titles are not part of the key, and different names stay apart", () => {
  assert.deepEqual(NameKey.keys("Bu Hj. Siti"), NameKey.keys("Siti"));
  assert.notDeepEqual(NameKey.keys("Siti Rahmawati"), NameKey.keys("Siti Rohmawati"));
  assert.deepEqual(NameKey.keys("12 !!"), []);
});

test("the board shows a masked name and an age band, never the full name or age", () => {
  assert.equal(NameKey.display("Siti Rahmawati", 34), "Siti R.");
  assert.equal(NameKey.display("Muhammad Rizki Pratama", 8), "Child, name withheld");
  assert.equal(NameKey.display("Sumarni", 64), "Sum***");
  assert.equal(NameKey.display("Darto", null), "Name withheld, age not recorded");
  assert.equal(NameKey.ageBand(17), "13-17");
  assert.equal(NameKey.ageBand(18), "18-29");
  assert.equal(NameKey.ageBand(60), "60+");
  assert.equal(NameKey.ageBand(null), "unknown");
  assert.equal(NameKey.bandFits("30-39", 44), true);
  assert.equal(NameKey.bandFits("30-39", 45), false);
});

test("variants list the old spelling a family might also see", () => {
  const variants = NameKey.variants("Joko Susilo");
  assert.equal(variants[0], "Joko Susilo");
  assert.ok(variants.includes("Djoko Soesilo"), variants.join(", "));
  assert.ok(NameKey.variants("Muhammad Ilham").includes("M. Ilham"));
});
