// A posko's public board: who is registered there, without full names or exact ages.
//
// Each entry keeps a masked name ("Siti R."), an age band, a status and a board code.
// For matching it keeps salted SHA-256 hashes of the canonical name keys, never the name.
// A common name can still be guessed from its hash, so the board is a lead for a family
// to check at the desk, and the README says so.
import { NameKey } from "./name-key.js";

/**
 * Builds, changes and searches a posko's public board.
 */
export class Board {
  /**
   * Prefix of the per-posko salt for name hashes. A new version would change it.
   */
  static SALT = "kabar-posko/v1/";

  /**
   * Hex characters kept from each hash: 64 bits, enough to tell a board's keys apart.
   */
  static HASH_LENGTH = 16;

  /**
   * The statuses a board can show, with the words a family reads.
   */
  static STATUS = {
    staying: "Staying at this posko",
    health_post: "Taken to the health post",
    collected: "Collected by family",
    moved: "Moved to another posko",
  };

  /**
   * How an assistant must word a match. It travels with the result, because a small model
   * otherwise turns a match on a name into "registered" or "confirmed".
   */
  static POSSIBLE_MATCH = "Call this a possible match. Two people can share a name, so only the desk can confirm who it is.";

  /**
   * What a family must do before a child is handed over.
   */
  static CHILD_RULE = "Someone who may match is a child, or has no age recorded. Hand-over happens only at the desk, in person, after an ID check and a talk with the child.";

  /**
   * The most matches one search returns.
   */
  static MAX_MATCHES = 5;

  /**
   * Hash one canonical key with the posko's salt.
   *
   * :param key: A canonical key from NameKey.
   * :param poskoId: The posko's id, part of the salt.
   * :return: A promise of the shortened hex hash.
   */
  static async hash(key, poskoId) {
    const bytes = new TextEncoder().encode(`${Board.SALT}${poskoId}/${key}`);
    const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
    return [...new Uint8Array(digest)]
      .map(byte => byte.toString(16).padStart(2, "0"))
      .join("")
      .slice(0, Board.HASH_LENGTH);
  }

  /**
   * The hashed keys of a name, for one posko.
   *
   * :param name: A name as someone wrote it.
   * :param poskoId: The posko's id.
   * :return: A promise of the hashes, in the name's word order.
   */
  static async hashedKeys(name, poskoId) {
    return Promise.all(NameKey.keys(name).map(key => Board.hash(key, poskoId)));
  }

  /**
   * One public entry for a person on the posko's own list.
   *
   * :param person: {name, age, status, since, movedTo} from the posko's list.
   * :param poskoId: The posko's id.
   * :param code: The board code to give the entry.
   * :return: A promise of the public entry, which holds no full name and no exact age.
   */
  static async entry(person, poskoId, code) {
    const age = Number.isInteger(person.age) ? person.age : null;
    const entry = {
      board: code,
      name: NameKey.display(person.name, age),
      ageBand: NameKey.ageBand(age),
      status: Object.hasOwn(Board.STATUS, person.status) ? person.status : "staying",
      since: person.since,
      keys: await Board.hashedKeys(person.name, poskoId),
    };
    if (entry.status === "moved" && person.movedTo) {
      entry.movedTo = String(person.movedTo);
    }
    return entry;
  }

  /**
   * The entries with a board code in a stored list. Browser storage can hold anything,
   * so a damaged list counts as empty.
   *
   * :param stored: What the browser's storage returned.
   * :return: The usable entries.
   */
  static coded(stored) {
    return Array.isArray(stored) ? stored.filter(entry => typeof entry?.board === "string") : [];
  }

  /**
   * The next free board code, such as "SKM-031".
   *
   * :param prefix: The posko's code prefix.
   * :param entries: The board's entries so far.
   * :return: The code after the highest one in use.
   */
  static nextCode(prefix, entries) {
    let highest = 0;
    for (const entry of entries) {
      const number = Number(entry.board.split("-").pop());
      if (number > highest) {
        highest = number;
      }
    }
    return `${prefix}-${String(highest + 1).padStart(3, "0")}`;
  }

  /**
   * Build the public board from a posko's own list. The build runs this, so full names
   * never reach the published site.
   *
   * :param source: The posko's list, with full names and ages.
   * :return: A promise of the public board.
   */
  static async publish(source) {
    const residents = [];
    for (const person of source.residents) {
      const code = person.board || Board.nextCode(source.code, residents);
      residents.push(await Board.entry(person, source.id, code));
    }
    return {
      demo: source.demo,
      id: source.id,
      code: source.code,
      name: source.name,
      area: source.area,
      address: source.address,
      deskHours: source.deskHours,
      updated: source.updated,
      needs: source.needs,
      residents,
    };
  }

  /**
   * Add new arrivals to a public board, as the desk's export does.
   *
   * :param board: The public board.
   * :param people: The new arrivals, each {name, age}.
   * :param since: The arrival date, YYYY-MM-DD.
   * :return: A promise of a new board with the arrivals at the end, and their codes.
   */
  static async withArrivals(board, people, since) {
    const residents = [...board.residents];
    const codes = [];
    for (const person of people) {
      const code = Board.nextCode(board.code, residents);
      residents.push(await Board.entry({ ...person, status: "staying", since }, board.id, code));
      codes.push(code);
    }
    return { board: { ...board, residents }, codes };
  }

  /**
   * Mark hand-overs on a public board.
   *
   * :param board: The public board.
   * :param handovers: Hand-overs, each with a board code.
   * :return: A new board where those entries show "collected".
   */
  static withHandovers(board, handovers) {
    const collected = new Set(handovers.map(handover => handover.board));
    return {
      ...board,
      residents: board.residents.map(entry => (collected.has(entry.board) ? { ...entry, status: "collected" } : entry)),
    };
  }

  /**
   * Search a public board for a name and an approximate age.
   *
   * :param board: The public board.
   * :param query: {name, age}; age is optional.
   * :return: A promise of {ok: true, posko, matches, more, answerWith?} or {ok: false, reason, field}.
   */
  static async find(board, query) {
    const wanted = await Board.hashedKeys(query.name, board.id);
    if (!wanted.length) {
      return { ok: false, reason: "Give at least one name, such as a first name and a family name.", field: "name" };
    }
    const age = Number.isInteger(query.age) ? query.age : null;
    const scored = [];
    for (const entry of board.residents) {
      const overlap = wanted.filter(key => entry.keys.includes(key)).length;
      if (overlap && NameKey.bandFits(entry.ageBand, age)) {
        scored.push({ entry, overlap });
      }
    }
    scored.sort((a, b) => b.overlap - a.overlap || a.entry.board.localeCompare(b.entry.board));
    const matches = scored.slice(0, Board.MAX_MATCHES).map(item => Board.match(item.entry, item.overlap, wanted.length));
    return {
      ok: true,
      posko: { id: board.id, name: board.name, deskHours: board.deskHours, updated: board.updated },
      matches,
      more: Math.max(0, scored.length - matches.length),
      ...(matches.length && { answerWith: Board.POSSIBLE_MATCH }),
    };
  }

  /**
   * One search match as a family reads it.
   *
   * :param entry: The board entry.
   * :param overlap: How many of the searched name's keys it holds.
   * :param wanted: How many keys the searched name has.
   * :return: The match, with the child rule for a child.
   */
  static match(entry, overlap, wanted) {
    let strength = "part of the name";
    if (overlap === wanted) {
      strength = wanted > 1 ? "whole name" : "one name";
    }
    const match = {
      board: entry.board,
      name: entry.name,
      ageBand: entry.ageBand,
      status: Board.STATUS[entry.status],
      since: entry.since,
      strength,
    };
    if (entry.movedTo) {
      match.movedTo = entry.movedTo;
    }
    if (NameKey.mayBeChild(entry.ageBand)) {
      match.childRule = Board.CHILD_RULE;
    }
    return match;
  }

  /**
   * Read a pasted list of arrivals, such as a WhatsApp message, one person per line.
   *
   * :param text: The pasted text.
   * :return: {people: [{name, age}], skipped: [line]}.
   */
  static parseArrivals(text) {
    const people = [];
    const skipped = [];
    const lines = String(text ?? "").split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    for (const line of lines.slice(0, 60)) {
      const person = Board.parseLine(line);
      if (person) {
        people.push(person);
      } else {
        skipped.push(line);
      }
    }
    return { people, skipped };
  }

  /**
   * Read one line of an arrivals list, such as "3. Bu Siti Rahmawati, 34 th".
   *
   * :param line: One trimmed line.
   * :return: {name, age} with age null when the line has none, or null for a line that
   *   is not a person, such as a heading or a thank-you.
   */
  static parseLine(line) {
    if (line.endsWith(":")) {
      return null;
    }
    const marker = /^\s*(?:\d{1,3}\s*[.)]|[-*\u2022])\s*/u.exec(line);
    const body = marker ? line.slice(marker[0].length) : line;
    const ageMatch = /(?:\(|,|\s)\s*(?:umur|usia)?\s*(\d{1,3})\s*(?:th|thn|tahun|y|yo)?\.?\s*\)?\s*$/iu.exec(body);
    const age = ageMatch && Number(ageMatch[1]) <= 120 ? Number(ageMatch[1]) : null;
    const name = (ageMatch ? body.slice(0, ageMatch.index) : body).replace(/[\s,;:-]+$/u, "").trim();
    // A person's line is numbered or bulleted, or gives an age; other lines are chat.
    const listed = Boolean(marker) || age !== null;
    if (!listed || !NameKey.nameWords(name).length || NameKey.words(name).length > 5 || name.length > 80 || /\d/.test(name)) {
      return null;
    }
    return { name, age };
  }
}
