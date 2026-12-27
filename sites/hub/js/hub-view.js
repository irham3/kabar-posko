// Draws the hub page: the result board, the leads, the notice and the posko list.
import { wibTime } from "../shared/js/browser-store.js";
import { openForms } from "../shared/js/form-ready.js";
import { MotionKit } from "../shared/js/motion-kit.js";
import { HubState } from "./hub-state.js";

// The last search, so a reload or Back does not lose it. It ends with the tab, because
// families may share a phone or a computer at a posko.
const LAST_SEARCH = "kabar-posko:hub:search";
// What the claim tag shows before a search has a match.
const EXAMPLE = { board: "CBN-001", name: "Djoko S.", where: "Posko SDN 2 Cibening" };
const byId = id => document.getElementById(id);

/**
 * The hub page's view.
 */
export class HubView {
  /**
   * Wire the page's forms and draw it once.
   *
   * :param app: {hub}.
   */
  static start(app) {
    HubView.app = app;
    document.getElementById("search-form").addEventListener("submit", HubView.onSearch);
    document.getElementById("copy-id").addEventListener("click", () => HubView.copy("indonesian"));
    document.getElementById("copy-en").addEventListener("click", () => HubView.copy("english"));
    byId("notice-phone").addEventListener("input", HubView.renderNotice);
    byId("write-notice").addEventListener("click", HubView.onWriteNotice);
    byId("clear-search").addEventListener("click", HubView.onClear);
    byId("open-assistant").addEventListener("click", () => {
      byId("assistant-setup").open = true;
      byId("assistant").scrollIntoView();
      byId("assistant-setup").querySelector("summary").focus({ preventScroll: true });
    });
    openForms();
    HubView.renderPoskoList();
    HubView.render();
    MotionKit.startScroll();
    HubView.restore();
  }

  /**
   * Redraw everything that state changes touch.
   */
  static render() {
    HubView.renderResults();
    HubView.renderLeads();
    HubView.renderNotice();
  }

  /**
   * Hears the results after each redraw. The map sets it.
   *
   * :param _results: Results by posko id.
   */
  static onResults(_results) {}

  /** The "Posko volunteer" link as the page came, before a match changes it. */
  static deskUrl = null;

  /**
   * Draw one card per posko. New or changed cards come in with a short entrance.
   */
  static renderResults() {
    const { hub } = HubView.app;
    const board = document.getElementById("result-board");
    const results = byId("results");
    const asked = Object.keys(hub.results).length > 0;
    if (results.hidden === asked) {
      results.hidden = !asked;
      globalThis.ScrollTrigger?.refresh();
    }
    byId("results-for").textContent = hub.searchedFor ? `Searched for ${hub.searchedFor}` : "";
    byId("write-notice").hidden = !hub.searchedFor;
    // Only changed cards are replaced, so focus stays where it is while others answer.
    const changed = hub.partners.map(partner => HubView.card(partner, hub.results[partner.id]))
      .filter((card, index) => board.children[index]?.dataset.signature !== card.dataset.signature);
    for (const card of changed) {
      const old = board.querySelector(`[data-posko="${card.dataset.posko}"]`);
      if (old) {
        old.replaceWith(card);
      } else {
        board.append(card);
      }
    }
    MotionKit.enter(changed);
    HubView.renderClaim();
    HubView.onResults(hub.results);
  }

  /**
   * What a posko's card depends on, so an unchanged card is left alone.
   *
   * :param partner: The posko.
   * :return: A text that differs when the card would.
   */
  static signature(partner) {
    const { hub } = HubView.app;
    return JSON.stringify([hub.results[partner.id], hub.leads().filter(lead => lead.posko === partner.id).map(lead => lead.board)]);
  }

  /**
   * One posko's card.
   *
   * :param partner: The posko.
   * :param result: Its result, or undefined before any search.
   * :return: The list item.
   */
  static card(partner, result) {
    const outcome = result ? result.outcome : "idle";
    const item = document.createElement("li");
    item.className = `result-card outcome-${outcome}`;
    item.dataset.posko = partner.id;
    item.dataset.signature = HubView.signature(partner);
    const head = document.createElement("div");
    head.className = "card-head";
    const title = document.createElement("h3");
    const link = document.createElement("a");
    link.href = partner.site;
    link.textContent = partner.name;
    title.append(link);
    const label = document.createElement("p");
    label.className = "outcome";
    label.textContent = result ? HubState.OUTCOMES[outcome] : "Not asked yet";
    head.append(title, label);
    item.append(head);
    const area = document.createElement("p");
    area.className = "muted";
    area.textContent = partner.area;
    item.append(area);
    for (const match of result?.matches || []) {
      item.append(HubView.match(partner, match));
    }
    if (result?.note) {
      const note = document.createElement("p");
      note.className = "muted card-note";
      note.textContent = result.note;
      item.append(note);
    }
    if (outcome === "failed" && HubView.app.hub.query) {
      const again = document.createElement("button");
      again.type = "button";
      again.className = "button quiet small";
      again.textContent = "Ask again";
      again.addEventListener("click", () => HubView.onAskAgain(partner));
      item.append(again);
    }
    return item;
  }

  /**
   * One possible match inside a card, with the board code as a large tag.
   *
   * :param partner: The posko.
   * :param match: {board, name, ageBand, status, movedTo, childRule}.
   * :return: The element.
   */
  static match(partner, match) {
    const box = document.createElement("div");
    box.className = "match";
    const tag = document.createElement("span");
    tag.className = "tag large";
    tag.textContent = match.board;
    const who = document.createElement("div");
    const name = document.createElement("p");
    name.className = "who";
    name.textContent = `${match.name}${match.ageBand ? `, age ${match.ageBand}` : ""}`;
    const status = document.createElement("p");
    status.className = "muted";
    status.textContent = `${match.status}${match.movedTo ? `: now at ${match.movedTo}` : ""}`;
    who.append(name, status);
    if (match.childRule) {
      const rule = document.createElement("p");
      rule.className = "child-rule";
      rule.textContent = match.childRule;
      who.append(rule);
    }
    const pin = document.createElement("button");
    pin.type = "button";
    pin.className = "button quiet small";
    const saved = HubView.app.hub.leads().some(lead => lead.board === match.board);
    pin.textContent = saved ? "Saved below" : "Save this match";
    pin.addEventListener("click", () => {
      HubView.app.hub.pinLead({ posko: partner.id, board: match.board, name: match.name, status: match.status });
      HubView.renderLeads();
      pin.textContent = "Saved below";
      pin.closest(".result-card").dataset.signature = HubView.signature(partner);
    });
    box.append(tag, who, pin);
    return box;
  }

  /** Show the saved section once it holds a match or a notice. */
  static showSaved() {
    document.getElementById("saved").hidden = document.getElementById("leads").hidden && document.getElementById("notice").hidden;
  }

  /**
   * Draw the pinned leads.
   */
  static renderLeads() {
    const list = document.getElementById("lead-list");
    const leads = HubView.app.hub.leads();
    document.getElementById("leads").hidden = !leads.length;
    byId("see-saved").hidden = !leads.length;
    byId("see-saved").textContent = `Your saved matches: ${leads.length}`;
    HubView.showSaved();
    list.replaceChildren(...leads.map(lead => {
      const item = document.createElement("li");
      const tag = document.createElement("span");
      tag.className = "tag";
      tag.textContent = lead.board;
      const text = document.createElement("span");
      const link = document.createElement("a");
      link.href = lead.link;
      link.textContent = lead.poskoName;
      const hours = HubView.app.hub.partners.find(partner => partner.id === lead.posko)?.deskHours;
      text.append(`${lead.name}, at `, link, hours ? `. Desk open ${hours}.` : ".");
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "button quiet small";
      remove.textContent = "Remove";
      remove.setAttribute("aria-label", `Remove lead ${lead.board}`);
      remove.addEventListener("click", () => {
        HubView.app.hub.removeLead({ board: lead.board });
        HubView.renderLeads();
        HubView.renderResults();
      });
      item.append(tag, text, remove);
      return item;
    }));
  }

  /**
   * Draw the notice with the family's phone number filled in, in this browser only.
   */
  static renderNotice() {
    const { hub } = HubView.app;
    document.getElementById("notice").hidden = !hub.notice;
    HubView.showSaved();
    if (!hub.notice) {
      return;
    }
    const phone = byId("notice-phone").value;
    document.getElementById("notice-tear").replaceChildren(...Array.from({ length: phone.trim() ? 7 : 0 }, () => {
      const strip = document.createElement("span");
      strip.textContent = phone;
      return strip;
    }));
    document.getElementById("notice-id").textContent = hub.noticeFor("indonesian", phone);
    document.getElementById("notice-en").textContent = hub.noticeFor("english", phone);
  }

  /**
   * Copy a notice to the clipboard.
   *
   * :param language: "indonesian" or "english".
   */
  static async copy(language) {
    const status = document.getElementById("notice-status");
    try {
      await navigator.clipboard.writeText(HubView.app.hub.noticeFor(language, byId("notice-phone").value));
      status.textContent = byId("notice-phone").value.trim()
        ? "Copied. Paste it in your group chat."
        : "Copied without a phone number. Add yours above and copy again.";
    } catch {
      status.textContent = "Could not copy. Select the text and copy it yourself.";
    }
  }

  /**
   * Hang one banner per posko: its link, desk hours and what it is short of. These facts
   * come with the hub, so no posko is contacted before the family asks.
   */
  static renderPoskoList() {
    const list = document.getElementById("posko-links");
    list.replaceChildren(...HubView.app.hub.partners.map(partner => {
      const item = document.createElement("li");
      item.className = "tarp";
      const title = document.createElement("h3");
      const link = document.createElement("a");
      link.href = partner.site;
      link.textContent = partner.name;
      title.append(link);
      const hours = document.createElement("p");
      hours.textContent = `Desk open ${partner.deskHours}. List of ${wibTime(partner.updated)}.`;
      const rows = document.createElement("ul");
      rows.append(...partner.needs.map(HubView.need));
      item.append(title, hours, rows);
      return item;
    }));
  }

  /**
   * One line of a posko's needs.
   *
   * :param need: {item, level}.
   * :return: The list item.
   */
  static need(need) {
    const row = document.createElement("li");
    row.className = need.level;
    const what = document.createElement("span");
    what.textContent = need.item;
    const level = document.createElement("em");
    level.textContent = need.level;
    row.append(what, level);
    return row;
  }

  /**
   * Put the first match on the claim tag, and point the "Posko volunteer" role at that
   * posko with its board code, so one person can follow a match to the desk.
   */
  static renderClaim() {
    const { hub } = HubView.app;
    const waiting = item => HubState.waiting(hub.results[item.id])[0];
    const partner = hub.partners.find(waiting);
    const match = partner ? waiting(partner) : EXAMPLE;
    byId("claim-stamp").hidden = Boolean(partner);
    byId("claim-code").textContent = match.board;
    byId("claim-name").textContent = match.name;
    byId("claim-where").textContent = partner?.name ?? EXAMPLE.where;
    HubView.deskUrl ??= byId("role-volunteer").href;
    byId("role-volunteer").href = !partner ? HubView.deskUrl : `${partner.site}?view=volunteer&board=${encodeURIComponent(match.board)}#desk`;
  }

  /**
   * Write a notice from the search on the page and move to it.
   */
  static onWriteNotice() {
    const { hub } = HubView.app;
    const written = hub.writeNotice({ name: hub.searchedFor, age: hub.query?.age });
    if (!written.ok) {
      byId("search-status").textContent = "The name has a long number in it, so no notice was written.";
      byId("search-name").focus();
      return;
    }
    HubView.renderNotice();
    HubView.remember();
    byId("notice").scrollIntoView();
    byId("notice-title").focus({ preventScroll: true });
  }

  /**
   * Show the search the assistant is recording when it is about someone else than the
   * form's, so the page never names two people at once.
   */
  static showAssistantSearch() {
    const { hub } = HubView.app;
    byId("search-form").reset();
    byId("search-name").value = hub.searchedFor;
    byId("search-status").textContent = "These answers came through the assistant.";
    byId("search-variants").textContent = "";
    HubView.remember();
    HubView.renderNotice();
  }

  /** Forget the search on this page and in this tab. Saved matches stay. */
  static onClear() {
    HubView.app.hub.clearSearch();
    byId("search-form").reset();
    byId("notice-phone").value = "";
    byId("search-status").textContent = "";
    byId("search-variants").textContent = "";
    byId("see-answers").hidden = true;
    HubView.remember();
    HubView.render();
    byId("search-name").focus();
  }

  /** Keep the search for a reload of this tab, or drop it once it is cleared. */
  static remember() {
    const { hub } = HubView.app;
    try {
      if (hub.searchedFor) {
        sessionStorage.setItem(LAST_SEARCH, JSON.stringify({ name: hub.searchedFor, age: hub.query?.age ?? "", notice: hub.notice }));
      } else {
        sessionStorage.removeItem(LAST_SEARCH);
      }
    } catch {
      // Storage is blocked: the search lasts until the page closes.
    }
  }

  /** Ask the last search of this tab again after a reload, so its answers are fresh. */
  static restore() {
    let last = null;
    try {
      last = JSON.parse(sessionStorage.getItem(LAST_SEARCH));
    } catch {
      // Blocked or damaged storage: start with an empty form.
    }
    if (typeof last?.name !== "string") {
      return;
    }
    byId("search-name").value = last.name;
    byId("search-age").value = last.age ?? "";
    if (typeof last.notice?.indonesian === "string" && typeof last.notice.english === "string") {
      HubView.app.hub.notice = last.notice;
    }
    HubView.renderNotice();
    byId("search-form").requestSubmit();
  }

  /**
   * The age in the form.
   *
   * :return: A number, null when empty, or NaN when it is not a whole age.
   */
  static age() {
    const text = byId("search-age").value.trim();
    const age = Number(text);
    if (text === "") {
      return null;
    }
    return Number.isInteger(age) && age >= 0 && age <= 120 ? age : Number.NaN;
  }

  /**
   * Search every posko's board from the page's own form, without the assistant.
   *
   * :param event: The submit event.
   */
  static async onSearch(event) {
    event.preventDefault();
    const nameField = document.getElementById("search-name");
    const status = document.getElementById("search-status");
    const age = HubView.age();
    if (Number.isNaN(age)) {
      status.textContent = "Give the age as a whole number, or leave it empty.";
      document.getElementById("search-age").setAttribute("aria-invalid", "true");
      document.getElementById("search-age").focus();
      return;
    }
    document.getElementById("search-age").removeAttribute("aria-invalid");
    const variants = HubState.variants({ name: nameField.value });
    if (!variants.ok) {
      status.textContent = variants.reason;
      nameField.setAttribute("aria-invalid", "true");
      nameField.focus();
      return;
    }
    nameField.removeAttribute("aria-invalid");
    status.textContent = "Asking every posko…";
    document.getElementById("search-variants").textContent = variants.variants.length ? `Other spellings asked too: ${variants.variants.slice(0, 2).join(", ")}.` : "";
    document.getElementById("see-answers").hidden = true;
    const { hub } = HubView.app;
    if (hub.searchedFor && (hub.searchedFor !== nameField.value.trim() || (hub.query && hub.query.age !== age))) {
      hub.notice = null;
      HubView.renderNotice();
    }
    const asking = hub.searchBoards({ name: nameField.value, age }, fetch, HubView.onAnswer);
    HubView.remember();
    HubView.renderResults();
    await asking;
  }

  /** Show one posko's answer, and the outcome once all of them answered or failed. */
  static onAnswer() {
    const { hub } = HubView.app;
    const results = Object.values(hub.results);
    const waiting = results.filter(result => result.outcome === "searching").length;
    byId("search-status").textContent = waiting
      ? `${results.length - waiting} of ${results.length} posko answered. Waiting for the rest.`
      : HubState.searchSummary(results);
    byId("see-answers").hidden = waiting > 0;
    HubView.renderResults();
  }

  /**
   * Ask one posko again after it did not answer.
   *
   * :param partner: The posko.
   */
  static onAskAgain(partner) {
    HubView.app.hub.askBoard(partner, fetch, HubView.onAnswer);
    HubView.renderResults();
    byId("results-title").focus({ preventScroll: true });
  }
}
