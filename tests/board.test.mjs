import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { Board } from "../sites/shared/js/board.js";

const source = async id => JSON.parse(await readFile(new URL(`../data/posko/${id}.json`, import.meta.url), "utf8"));

test("the public board holds no full name and no exact age", async () => {
  const list = await source("alikhlas");
  const board = await Board.publish(list);
  const text = JSON.stringify(board);
  for (const person of list.residents) {
    assert.ok(!text.includes(person.name), `${person.name} is on the public board`);
  }
  assert.ok(!/"age":/.test(text));
  assert.equal(board.residents[0].board, "AIK-001");
  assert.equal(board.residents[0].name, "Sitti R.");
});

test("a search in the new spelling finds the old spelling, with its status", async () => {
  const board = await Board.publish(await source("cibening"));
  const found = await Board.find(board, { name: "Joko Santoso", age: 65 });
  assert.equal(found.ok, true);
  assert.equal(found.matches.length, 1);
  assert.deepEqual(
    { board: found.matches[0].board, name: found.matches[0].name, strength: found.matches[0].strength },
    { board: "CBN-001", name: "Djoko S.", strength: "whole name" },
  );
  const tooYoung = await Board.find(board, { name: "Joko Santoso", age: 30 });
  assert.equal(tooYoung.matches.length, 0);
  // An assistant gets the careful wording with a match, and only then.
  assert.equal(found.answerWith, Board.POSSIBLE_MATCH);
  assert.equal("answerWith" in tooYoung, false);
});

test("a child match carries the hand-over rule, and a moved person says where", async () => {
  const board = await Board.publish(await source("sukamaju"));
  const child = await Board.find(board, { name: "M. Rizki", age: 8 });
  assert.equal(child.matches[0].name, "Child, name withheld");
  assert.equal(child.matches[0].childRule, Board.CHILD_RULE);
  const moved = await Board.find(board, { name: "Rudi Hartono" });
  assert.equal(moved.matches[0].movedTo, "Posko SDN 2 Cibening");
  const empty = await Board.find(board, { name: "Pak Bu" });
  assert.deepEqual(empty, { ok: false, reason: "Give at least one name, such as a first name and a family name.", field: "name" });
});

test("a pasted WhatsApp list becomes arrivals with the next board codes", async () => {
  const pasted = "Pengungsi baru dari RT 04:\n1. Bu Siti Rahmawati, 34 th\n2) Budi (12)\n- Pak Darto umur 60\n\nterima kasih semuanya ya bapak ibu";
  const { people, skipped } = Board.parseArrivals(pasted);
  assert.deepEqual(people, [
    { name: "Bu Siti Rahmawati", age: 34 },
    { name: "Budi", age: 12 },
    { name: "Pak Darto", age: 60 },
  ]);
  assert.equal(skipped.length, 2);
  const board = await Board.publish(await source("cibening"));
  const { board: next, codes } = await Board.withArrivals(board, people, "2026-12-20");
  assert.deepEqual(codes, ["CBN-015", "CBN-016", "CBN-017"]);
  assert.equal(next.residents.length, board.residents.length + 3);
  const found = await Board.find(next, { name: "Darto" });
  assert.equal(found.matches[0].board, "CBN-017");
  const noAge = await Board.find(next, { name: "Budi" });
  assert.equal(noAge.matches[0].childRule, Board.CHILD_RULE);
  const unknown = await Board.entry({ name: "Darto Wiyono", since: "2026-12-20" }, "cibening", "CBN-099");
  assert.equal(unknown.name, "Name withheld, age not recorded");
  assert.equal((await Board.find({ ...next, residents: [unknown] }, { name: "Darto" })).matches[0].childRule, Board.CHILD_RULE);
});
