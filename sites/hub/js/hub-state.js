// The hub's rules: the result board, pinned leads and the shareable notice. No page code
// here, so the page, the site actions and the tests share it.
import { Board } from "../shared/js/board.js";
import { NameKey } from "../shared/js/name-key.js";

/**
 * The hub's state: one result card per posko, the family's pinned leads and a notice.
 */
export class HubState {
  /** How long a posko may take before the page says it did not answer. */
  static WAIT_MS = 8000;

  /**
   * What a result card can say about one posko.
   */
  static OUTCOMES = {
    searching: "Asking this posko",
    match: "Possible match",
    no_match: "No one matches",
    declined: "Not asked: you declined",
    failed: "Could not reach this posko",
  };

  /**
   * The words that stand for the family's phone number in a notice. The page puts the
   * number in, in this browser, so it never reaches the AI model.
   */
  static PHONE_SLOTS = { indonesian: "[nomor HP Anda]", english: "[your phone number]" };

  /**
   * @param partners The posko sites, each {id, name, area, site, tool}.
   * @param store {get(key), set(key, value)} for pinned leads.
   */
  constructor(partners, store) {
    this.partners = partners;
    this.store = store;
    // Counts searches, so a late answer to an older one is dropped.
    this.run = 0;
    this.query = null;
    this.results = {};
    this.searchedFor = null;
    this.notice = null;
  }

  /**
   * The posko ids, for schema enums.
   *
   * @return {string[]} The ids.
   */
  ids() {
    return this.partners.map(partner => partner.id);
  }

  /**
   * The pinned leads.
   *
   * @return {Array} Each {posko, poskoName, board, name, status, pinnedAt}.
   */
  leads() {
    return Board.coded(this.store.get("kabar-posko:hub:leads"));
  }

  /**
   * The hub's state for the page and the agents.
   *
   * @return {object} Plain JSON.
   */
  state() {
    return {
      posko: this.partners.map(partner => ({ id: partner.id, tool: partner.tool, name: partner.name, area: partner.area, link: partner.site })),
      searchedFor: this.searchedFor,
      results: this.partners.map(partner => ({ posko: partner.id, ...(this.results[partner.id] || { outcome: "not asked yet" }) })),
      leads: this.leads(),
      notice: this.notice ? "A notice is on the page." : "No notice yet.",
    };
  }

  /**
   * Spelling variants and the canonical keys a search will use.
   *
   * @param args {name}.
   * @return {object} {ok, name, variants} or a refusal.
   */
  static variants(args) {
    const variants = NameKey.variants(args.name);
    if (!variants.length) {
      return { ok: false, reason: "Give the person's name, such as a first name and a family name.", field: "name" };
    }
    return {
      ok: true,
      name: variants[0],
      variants: variants.slice(1),
      note: "Each posko board matches these spellings by itself; mention one or two in a request only to help a person read it.",
    };
  }

  /**
   * Start a new search: clear the cards and remember the name.
   *
   * @param name The name searched for.
   */
  startSearch(name) {
    this.run += 1;
    this.query = null;
    this.searchedFor = String(name).trim().slice(0, 80);
    this.results = Object.fromEntries(this.partners.map(partner => [partner.id, { outcome: "searching", matches: [] }]));
  }

  /**
   * Put one posko's answer on the result board.
   *
   * @param args {posko, outcome, matches, note, searchedFor}.
   * @return {object} The updated state, or a refusal.
   */
  recordResult(args) {
    if (!this.ids().includes(args.posko)) {
      return { ok: false, reason: `Unknown posko ${args.posko}. Use an id from website_get_hub_state.`, field: "posko" };
    }
    const matches = args.matches || [];
    if (args.outcome === "match" && !matches.length) {
      return { ok: false, reason: "A match needs at least one board code from the posko's reply.", field: "matches" };
    }
    if (args.outcome !== "match" && matches.length) {
      return { ok: false, reason: "Only a match lists people. Use outcome match, or leave matches out.", field: "outcome" };
    }
    const prefix = this.prefixOf(args.posko);
    const wrong = matches.find(match => !HubState.validCode(match.board, prefix));
    if (wrong) {
      return { ok: false, reason: `${wrong.board} is not a board code of this posko. Codes here look like ${prefix}-001.`, field: "matches" };
    }
    const name = String(args.searchedFor ?? "").replace(/[\d,].*/, "").trim().slice(0, 80);
    if (name && !HubState.sameName(name, this.searchedFor)) {
      // Another person: answers about the last one must not stay beside these.
      this.clearSearch();
      this.searchedFor = name;
    }
    this.results[args.posko] = {
      outcome: args.outcome,
      matches: matches.map(match => ({ ...match, board: match.board.toUpperCase() })),
      note: args.note || "",
    };
    return { ok: true, ...this.state() };
  }

  /**
   * Put a manual search's answer, straight from a posko's board, on the result board.
   *
   * @param id The posko id.
   * @param found Board.find's answer, or null when the posko could not be reached.
   */
  recordFound(id, found) {
    if (!found) {
      this.results[id] = { outcome: "failed", matches: [], note: "It did not answer in time. Ask again, or go to that desk." };
      return;
    }
    // Another site wrote this board, so an entry without a real board code is left out.
    const valid = found.matches.filter(match => HubState.validCode(match.board, this.prefixOf(id)));
    if (found.matches.length && !valid.length) {
      this.results[id] = { outcome: "failed", matches: [], note: "Its board has an entry this page cannot read. Ask at that desk." };
      return;
    }
    const text = value => String(value ?? "").slice(0, 60);
    const { deskHours, name } = this.partners.find(partner => partner.id === id);
    this.results[id] = {
      outcome: valid.length ? "match" : "no_match",
      at: name,
      matches: valid.map(match => ({ board: match.board, name: text(match.name), ageBand: text(match.ageBand), status: match.status, ...(match.movedTo ? { movedTo: text(match.movedTo) } : {}), ...(match.childRule ? { childRule: match.childRule } : {}) })),
      note: deskHours ? `Desk hours ${deskHours}.` : "",
    };
  }

  /**
   * Pin a lead the family wants to keep.
   *
   * @param args {posko, board, name, status}.
   * @return {object} The leads, or a refusal.
   */
  pinLead(args) {
    if (!this.ids().includes(args.posko)) {
      return { ok: false, reason: `Unknown posko ${args.posko}.`, field: "posko" };
    }
    const board = String(args.board).trim().toUpperCase();
    if (!HubState.validCode(board, this.prefixOf(args.posko))) {
      return { ok: false, reason: `${board} is not a board code of this posko.`, field: "board" };
    }
    const leads = this.leads().filter(lead => lead.board !== board);
    const partner = this.partners.find(item => item.id === args.posko);
    leads.unshift({ posko: args.posko, poskoName: partner.name, link: partner.site, board, name: args.name, status: args.status, pinnedAt: new Date().toISOString() });
    this.store.set("kabar-posko:hub:leads", leads.slice(0, 12));
    return { ok: true, leads: this.leads() };
  }

  /**
   * Remove a pinned lead.
   *
   * @param args {board}.
   * @return {object} The leads, or a refusal.
   */
  removeLead(args) {
    const board = String(args.board).trim().toUpperCase();
    const leads = this.leads();
    if (!leads.some(lead => lead.board === board)) {
      return { ok: false, reason: `${board} is not pinned.`, field: "board" };
    }
    this.store.set("kabar-posko:hub:leads", leads.filter(lead => lead.board !== board));
    return { ok: true, leads: this.leads() };
  }

  /**
   * Put a shareable notice on the page. The family's phone number stays out of it: the
   * notice holds a slot that the page fills in this browser.
   *
   * @param args {indonesian, english}.
   * @return {object} {ok: true} or a refusal.
   */
  showNotice(args) {
    for (const language of ["indonesian", "english"]) {
      const text = String(args[language] ?? "");
      if (/\d[\d\s-]{6,}\d/.test(text)) {
        return { ok: false, reason: `The ${language} notice has a number that looks like a phone number. Use ${HubState.PHONE_SLOTS[language]} instead; the page fills it in.`, field: language };
      }
      if (!text.includes(HubState.PHONE_SLOTS[language])) {
        return { ok: false, reason: `The ${language} notice needs ${HubState.PHONE_SLOTS[language]} where the family's number goes.`, field: language };
      }
    }
    this.notice = { indonesian: args.indonesian.trim(), english: args.english.trim() };
    return { ok: true, note: "The notice is on the page. The family's number is filled in there when they copy it." };
  }

  /**
   * Write the notice from a search, without the assistant.
   *
   * @param query {name, age}, with age null when unknown.
   * @return {object} {ok: true} or a refusal.
   */
  writeNotice(query) {
    const name = String(query.name).trim().slice(0, 80);
    const known = Number.isInteger(query.age);
    const lead = this.partners.flatMap(partner => HubState.waiting(this.results[partner.id]).map(match => ({ code: match.board, posko: partner.name })))[0];
    return this.showNotice({
      indonesian: `Mencari keluarga: ${name}${known ? `, sekitar ${query.age} tahun` : ""}.${lead ? ` Mungkin ada di ${lead.posko} (kode ${lead.code}), belum dipastikan.` : ""} Jika Anda melihat atau bersama orang ini, tolong hubungi keluarganya di ${HubState.PHONE_SLOTS.indonesian}.`,
      english: `Looking for ${name}${known ? `, about ${query.age} years old` : ""}.${lead ? ` Possibly at ${lead.posko} (code ${lead.code}), not confirmed yet.` : ""} If you have seen or are with this person, please call the family at ${HubState.PHONE_SLOTS.english}.`,
    });
  }

  /** Forget the search, its answers and the notice. Saved matches stay. */
  clearSearch() {
    this.run += 1;
    this.query = null;
    this.results = {};
    this.searchedFor = null;
    this.notice = null;
  }

  /**
   * A notice with the family's number in its slot, for copying.
   *
   * @param language "indonesian" or "english".
   * @param phone The number the family typed on the page, or "".
   * @return {string} The text to copy.
   */
  noticeFor(language, phone) {
    if (!this.notice) {
      return "";
    }
    const number = String(phone ?? "").trim();
    return number ? this.notice[language].replaceAll(HubState.PHONE_SLOTS[language], number) : this.notice[language];
  }

  /**
   * A posko's board-code prefix, from its id's board.
   *
   * @param id The posko id.
   * @return {string} The prefix, such as "SKM".
   */
  prefixOf(id) {
    return this.partners.find(partner => partner.id === id).code;
  }

  /**
   * Whether two written names can mean one person: any spelling, with or without an age.
   *
   * @param one A name.
   * @param other Another name, or null.
   * @return {boolean} True when every word of the shorter name is in the longer one.
   */
  static sameName(one, other) {
    const words = text => NameKey.keys(String(text ?? "").replace(/[\d,].*/, ""));
    const [short, long] = [words(one), words(other)].sort((a, b) => a.length - b.length);
    return short.length > 0 && short.every(key => long.includes(key));
  }

  /**
   * Tell whether a text is a board code with the posko's prefix.
   *
   * @param code The code.
   * @param prefix The posko's prefix.
   * @return {boolean} True for codes such as "SKM-004".
   */
  static validCode(code, prefix) {
    return new RegExp(`^${prefix}-\\d{3,6}$`).test(String(code).trim().toUpperCase());
  }

  /**
   * The matches of one result who have not left with their family yet.
   *
   * @param result A posko's result, or undefined.
   * @return {Array} The matches.
   */
  static waiting(result) {
    return (result?.matches ?? []).filter(match => match.status !== Board.STATUS.collected);
  }

  /**
   * Sum up a search in one line. A posko that did not answer is never counted as "no match".
   *
   * :param results: The results on the board, each with an outcome.
   * :return: The line for the family.
   */
  static searchSummary(results) {
    const count = outcome => results.filter(result => result.outcome === outcome).length;
    const found = count("match");
    const failed = count("failed");
    if (failed === results.length) {
      return "No posko answered, so nothing was searched. Check your connection and ask again.";
    }
    const matches = results.flatMap(result => result.matches ?? []);
    const only = found === 1 ? results.find(result => result.outcome === "match").at : "";
    const codes = `${matches.map(match => match.board).join(", ")}${only ? ` at ${only}` : ""}`;
    const silent = failed ? ` ${failed} posko did not answer, so ask again or go to that desk.` : "";
    if (matches.length && !results.some(result => HubState.waiting(result).length)) {
      return `Already collected by family: ${codes}. Ask that desk who came, before you travel.${silent}`;
    }
    return found
      ? `${found} posko ${found === 1 ? "has" : "have"} a possible match${codes && `: ${codes}`}. Take the code and your ID to the desk to confirm.${silent}`
      : `No match on the boards that answered. Boards change every day; try another spelling or ask again later.${silent}`;
  }

  /**
   * Search every posko's board from this page, without the assistant. Each answer is
   * recorded as it arrives, so a slow posko does not hold back the others.
   *
   * @param query {name, age}.
   * @param fetcher fetch, or a stand-in in tests.
   * @param onAnswer Called after each posko answered or failed.
   * @return {Promise<object>} {ok: true, current}, or the name refusal. current is false
   *   when a newer search replaced this one.
   */
  async searchBoards(query, fetcher, onAnswer = () => {}) {
    const check = HubState.variants(query);
    if (!check.ok) {
      return check;
    }
    this.startSearch(query.name);
    this.query = { name: query.name, age: query.age ?? null };
    const { run } = this;
    await Promise.all(this.partners.map(partner => this.askBoard(partner, fetcher, onAnswer)));
    return { ok: true, current: run === this.run };
  }

  /**
   * Ask one posko's board the page's current question.
   *
   * @param partner The posko.
   * @param fetcher fetch, or a stand-in in tests.
   * @param onAnswer Called once it answered or failed, unless a newer search began.
   */
  async askBoard(partner, fetcher, onAnswer) {
    const { run, query } = this;
    this.results[partner.id] = { outcome: "searching", matches: [] };
    let found = null;
    try {
      const response = await fetcher(new URL("posko-data.json", partner.site), { signal: AbortSignal.timeout(HubState.WAIT_MS) });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      found = await Board.find(await response.json(), query);
    } catch (error) {
      console.info(`${partner.name} did not answer`, error);
    }
    if (run !== this.run) {
      return;
    }
    this.recordFound(partner.id, found);
    onAnswer();
  }
}
