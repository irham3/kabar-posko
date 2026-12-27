// The posko's rules: what the board says, who may collect whom, and the desk's drafts.
// No page code here, so the page, the site actions, the bridge and the tests share it.
import { Board } from "../shared/js/board.js";
import { wibTime } from "../shared/js/browser-store.js";
import { NameKey } from "../shared/js/name-key.js";

/**
 * The posko desk: the published board plus what volunteers did in this browser.
 *
 * Arrivals and hand-overs stay in this browser (the store) until a volunteer downloads
 * the next public list and publishes it. A static site has no server to send them to.
 */
export class PoskoDesk {
  /**
   * Who may collect a person at the desk.
   */
  static COLLECTORS = ["parent", "guardian", "spouse", "adult son or daughter", "sibling", "other relative", "officer"];

  /**
   * Who may collect a child, or someone with no age recorded.
   */
  static CHILD_COLLECTORS = ["parent", "guardian", "officer"];

  /**
   * The confirmation dialog's words for a hand-over, for the assistant and the page form.
   */
  static HANDOVER_DIALOG = {
    title: "Record this hand-over?",
    sentence: "The board in this browser will show this person as collected by family. Then download the new public list and have it published, so other families see it.",
    confirm: "Record hand-over",
    decline: "Don't record",
  };

  /**
   * The readable details of a hand-over, or the desk's refusal.
   *
   * @param desk The posko desk.
   * @param args {board, collectedBy, idChecked}.
   * @return {object} Details by label, or {refusal, field}.
   */
  static handoverDetails(desk, args) {
    const check = desk.checkHandover(args);
    if (!check.ok) {
      return { refusal: check.reason, field: check.field };
    }
    return {
      "Board code": check.entry.board,
      "Name on the board": check.entry.name,
      "Age": check.entry.ageBand,
      "Here since": wibTime(check.entry.since),
      ...(NameKey.mayBeChild(check.entry.ageBand) && { "Before you confirm": "Find this board code in the register at the desk and check that it is the person in front of you." }),
      "Collected by": args.collectedBy,
      "ID checked at the desk": "Yes",
    };
  }

  /**
   * @param board The published public board.
   * @param store {get(key), set(key, value)} for this browser's drafts and hand-overs.
   * @param today A function that returns today's date as YYYY-MM-DD.
   */
  constructor(board, store, today) {
    this.published = board;
    this.store = store;
    this.today = today;
    this.prefix = `kabar-posko:${board.id}:`;
  }

  /**
   * The arrivals drafted in this browser that are not on the published board yet.
   *
   * @return {Array} The draft entries.
   */
  drafts() {
    const stored = Board.coded(this.store.get(`${this.prefix}drafts`));
    const same = (one, other) => ["board", "ageBand", "since", "keys"].every(field => JSON.stringify(one[field]) === JSON.stringify(other[field]));
    return stored.filter(draft => !this.published.residents.some(entry => same(entry, draft)));
  }

  /**
   * Draft codes that the published board has since given to someone else, for example
   * after another volunteer published first. One code must never name two people.
   *
   * @return {string[]} The codes.
   */
  clashes() {
    const published = new Set(this.published.residents.map(entry => entry.board));
    return this.drafts().map(draft => draft.board).filter(code => published.has(code));
  }

  /**
   * The hand-overs recorded in this browser that are not on the published board yet.
   *
   * @return {Array} Each {board, collectedBy, at}.
   */
  handovers() {
    const stored = Board.coded(this.store.get(`${this.prefix}handovers`));
    const collected = new Set(this.published.residents.filter(entry => entry.status === "collected").map(entry => entry.board));
    return stored.filter(handover => !collected.has(handover.board));
  }

  /**
   * The board as this browser sees it: published entries, then drafts, with this
   * browser's hand-overs marked.
   *
   * @return {object} A public board.
   */
  board() {
    const board = { ...this.published, residents: [...this.published.residents, ...this.drafts()] };
    return Board.withHandovers(board, this.handovers());
  }

  /**
   * The posko's public facts and counts, and what is waiting on this device.
   *
   * @param link The page's address, for the family to open.
   * @return {object} Plain JSON for the page and the agents.
   */
  state(link) {
    const board = this.board();
    const counts = { total: board.residents.length };
    for (const status of Object.keys(Board.STATUS)) {
      counts[status] = board.residents.filter(entry => entry.status === status).length;
    }
    return {
      demo: board.demo,
      posko: {
        name: board.name,
        area: board.area,
        address: board.address,
        deskHours: board.deskHours,
        updated: board.updated,
        link,
      },
      needs: board.needs,
      counts,
      thisDevice: { draftArrivals: this.drafts().length, handovers: this.handovers().length },
    };
  }

  /**
   * Search this posko's board.
   *
   * @param args {name, age}.
   * @return {Promise<object>} Board.find's answer.
   */
  find(args) {
    return Board.find(this.board(), args);
  }

  /**
   * Add a pasted list of arrivals to this browser's drafts.
   *
   * @param args {text}: one person per line, numbered or with an age.
   * @return {Promise<object>} The new board codes, or {ok: false, reason, field}.
   */
  async addArrivals(args) {
    const { people, skipped } = Board.parseArrivals(args.text);
    if (!people.length) {
      return { ok: false, reason: "No names found. Paste one person per line, numbered, with an age if you know it.", field: "text" };
    }
    const current = { ...this.published, residents: [...this.published.residents, ...this.drafts()] };
    const { board, codes } = await Board.withArrivals(current, people, this.today());
    const added = board.residents.slice(-people.length);
    this.store.set(`${this.prefix}drafts`, [...this.drafts(), ...added]);
    return {
      ok: true,
      added: added.map(entry => ({ board: entry.board, name: entry.name, ageBand: entry.ageBand })),
      skippedLines: skipped.length,
      note: "These arrivals stay in this browser until a volunteer downloads the next public list and publishes it.",
      codes,
    };
  }

  /**
   * Remove all drafts from this browser.
   *
   * @return {object} {ok: true, removed}.
   */
  clearDrafts() {
    const codes = this.drafts().map(draft => draft.board);
    const removed = codes.length;
    // A code is given out again, so its old hand-over must not mark the next person.
    this.store.set(`${this.prefix}handovers`, this.handovers().filter(handover => !codes.includes(handover.board)));
    this.store.set(`${this.prefix}drafts`, []);
    return { ok: true, removed };
  }

  /**
   * Check a hand-over before it is recorded.
   *
   * @param args {board, collectedBy, idChecked}.
   * @return {object} {ok: true, entry} or {ok: false, reason, field}.
   */
  checkHandover(args) {
    const code = String(args.board ?? "").trim().toUpperCase();
    const entry = this.board().residents.find(item => item.board === code);
    if (!entry) {
      return { ok: false, reason: `No one on this board has the code ${code || "(empty)"}. Read the code from the person's tag.`, field: "board" };
    }
    if (entry.status === "collected") {
      return { ok: false, reason: `${entry.board} is already marked as collected.`, field: "board" };
    }
    if (!PoskoDesk.COLLECTORS.includes(args.collectedBy)) {
      return { ok: false, reason: "Say who is collecting: a parent, guardian, spouse, adult son or daughter, sibling, other relative or an officer.", field: "collectedBy" };
    }
    if (NameKey.mayBeChild(entry.ageBand) && !PoskoDesk.CHILD_COLLECTORS.includes(args.collectedBy)) {
      return { ok: false, reason: `${entry.board} may be a child. Only a parent, a guardian or an officer may collect a child.`, field: "collectedBy" };
    }
    if (args.idChecked !== true) {
      return { ok: false, reason: "Check the collector's ID at the desk first, then tick that it was checked.", field: "idChecked" };
    }
    return { ok: true, entry };
  }

  /**
   * Record a hand-over in this browser, after the desk checked the collector's ID.
   *
   * @param args {board, collectedBy, idChecked}.
   * @return {object} The receipt, or {ok: false, reason, field}.
   */
  recordHandover(args) {
    const check = this.checkHandover(args);
    if (!check.ok) {
      return check;
    }
    const record = { board: check.entry.board, collectedBy: args.collectedBy, at: new Date().toISOString() };
    this.store.set(`${this.prefix}handovers`, [...this.handovers(), record]);
    return {
      ok: true,
      board: record.board,
      name: check.entry.name,
      collectedBy: record.collectedBy,
      recordedAt: record.at,
      note: "Recorded in this browser. Download the next public list and publish it so families see it.",
    };
  }

  /**
   * The next public list: the published board with this browser's drafts and
   * hand-overs, dated now. Publishing it replaces posko-data.json on the site.
   *
   * @return {object} The new public board.
   */
  nextPublicList() {
    return { ...this.board(), updated: new Date().toISOString() };
  }
}
