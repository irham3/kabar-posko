// Draws the hub page: the result board, the leads, the notice and the posko list.
import { wibTime } from "../shared/js/browser-store.js";
import { openForms } from "../shared/js/form-ready.js";
import { MotionKit } from "../shared/js/motion-kit.js";
import { HubState } from "./hub-state.js";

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
    document.getElementById("search-phone").addEventListener("input", HubView.renderNotice);
    openForms();
    HubView.renderPoskoList();
    HubView.render();
    MotionKit.startScroll();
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

  /**
   * Draw one card per posko. New or changed cards come in with a short entrance.
   */
  static renderResults() {
    const { hub } = HubView.app;
    const board = document.getElementById("result-board");
    const before = new Map([...board.children].map(card => [card.dataset.posko, card.dataset.signature]));
    document.getElementById("results-for").textContent = hub.searchedFor ? `Searched for ${hub.searchedFor}` : "Type a name above to ask.";
    const cards = hub.partners.map(partner => HubView.card(partner, hub.results[partner.id]));
    board.replaceChildren(...cards);
    MotionKit.enter(cards.filter(card => before.get(card.dataset.posko) !== card.dataset.signature));
    HubView.renderRole();
    HubView.onResults(hub.results);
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
    item.dataset.signature = JSON.stringify(result || null);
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
    pin.textContent = "Save this match";
    pin.addEventListener("click", () => {
      HubView.app.hub.pinLead({ posko: partner.id, board: match.board, name: match.name, status: match.status });
      HubView.renderLeads();
      pin.textContent = "Saved below";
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
      text.append(`${lead.name}, ${lead.status}, at `, link);
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "button quiet small";
      remove.textContent = "Remove";
      remove.setAttribute("aria-label", `Remove lead ${lead.board}`);
      remove.addEventListener("click", () => {
        HubView.app.hub.removeLead({ board: lead.board });
        HubView.renderLeads();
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
    const phone = document.getElementById("search-phone").value;
    document.getElementById("notice-tear").replaceChildren(...Array.from({ length: phone.trim() ? 7 : 0 }, () => {
      const strip = document.createElement("span");
      strip.textContent = phone;
      return strip;
    }));
    document.getElementById("notice-id").textContent = hub.noticeFor("indonesian", phone);
    document.getElementById("notice-en").textContent = hub.noticeFor("english", phone);
    document.getElementById("notice-hint").textContent = phone.trim()
      ? "Your phone number is filled in below, in this browser only."
      : "Add your phone number in the search form to fill it in, in this browser only.";
  }

  /**
   * Copy a notice to the clipboard.
   *
   * :param language: "indonesian" or "english".
   */
  static async copy(language) {
    const status = document.getElementById("notice-status");
    try {
      await navigator.clipboard.writeText(HubView.app.hub.noticeFor(language, document.getElementById("search-phone").value));
      status.textContent = "Copied. Paste it in your group chat.";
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
   * Point the "Posko volunteer" role at the posko with a match, with its board code, so one
   * person can follow a match from the family's side to the desk.
   */
  static renderRole() {
    const { hub } = HubView.app;
    const partner = hub.partners.find(item => hub.results[item.id]?.matches?.length);
    if (partner) {
      const code = hub.results[partner.id].matches[0].board;
      document.getElementById("role-volunteer").href = `${partner.site}?view=volunteer&board=${encodeURIComponent(code)}#desk`;
    }
  }

  /**
   * Search every posko's board from the page's own form, without the assistant.
   *
   * :param event: The submit event.
   */
  static async onSearch(event) {
    event.preventDefault();
    const nameField = document.getElementById("search-name");
    const ageText = document.getElementById("search-age").value.trim();
    const status = document.getElementById("search-status");
    const age = ageText === "" ? null : Number(ageText);
    if (age !== null && (!Number.isInteger(age) || age < 0 || age > 120)) {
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
    const button = event.submitter;
    if (button) {
      button.disabled = true;
    }
    status.textContent = "Asking every posko board...";
    document.getElementById("search-variants").textContent = variants.variants.length ? `Other spellings asked too: ${variants.variants.slice(0, 2).join(", ")}.` : "";
    document.getElementById("see-answers").hidden = true;
    const { hub } = HubView.app;
    hub.startSearch(nameField.value);
    HubView.renderResults();
    await hub.searchBoards({ name: nameField.value, age }, fetch);
    status.textContent = HubState.searchSummary(Object.values(hub.results));
    document.getElementById("see-answers").hidden = false;
    HubView.renderResults();
    if (button) {
      button.disabled = false;
    }
  }
}
