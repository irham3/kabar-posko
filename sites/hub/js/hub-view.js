// Draws the hub page: the search, the answers on the map, the card, the saved matches and
// the notice.
import { Board } from "../shared/js/board.js";
import { wibTime } from "../shared/js/browser-store.js";
import { openForms } from "../shared/js/form-ready.js";
import { MotionKit } from "../shared/js/motion-kit.js";
import { HubMap } from "./hub-map.js";
import { HubReplay } from "./hub-replay.js";
import { HubState } from "./hub-state.js";

// The last search, so a reload or Back does not lose it. It ends with the tab, because
// families may share a phone or a computer at a shelter.
const LAST_SEARCH = "kabar-posko:hub:search";
const TABS = ["name", "ai", "needs"];
const NEED_LEVELS = { urgent: "Urgent", needed: "Needed", enough: "Enough already" };
// What Board.find writes for these two cases.
const PART_OF_NAME = "part of the name";
const UNKNOWN_AGE = "unknown";
const CHILD_RULE = "This may be a child. The desk hands over only in person, after an ID check.";
const byId = id => document.getElementById(id);

/** An element with a class and text. The text is never read as HTML. */
function make(tag, className = "", text = "") {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

/** A button that runs a function. */
function makeButton(className, text, onClick) {
  const button = make("button", className, text);
  button.type = "button";
  button.addEventListener("click", onClick);
  return button;
}

/** Open or close a folded part of the page. A closed one cannot be reached by keyboard. */
function setFold(node, open) {
  node.classList.toggle("open", open);
  node.inert = !open;
}

/**
 * The hub page's view.
 */
export class HubView {
  /** The open tab: "name", "ai" or "needs". */
  static tab = "name";

  /** The shelter whose needs are shown. */
  static needsOf = null;

  /** True when the assistant wrote the notice on the page, so the button must not replace it. */
  static assistantNotice = false;

  static language = "indonesian";

  /**
   * Wire the page's controls and draw it once.
   *
   * :param app: {hub}.
   */
  static start(app) {
    HubView.app = app;
    const { partners } = app.hub;
    HubView.map = new HubMap(partners);
    HubView.replay = new HubReplay(partners, HubView.map, setFold, HubView.paint);
    HubView.deskUrl = byId("role-volunteer").href;
    ["answers", "after", "leads", "replay-end"].forEach(id => setFold(byId(id), false));
    HubView.wireSearch();
    HubView.wireTabs();
    HubView.wireNotice();
    HubView.wireRegister();
    HubView.renderSites();
    HubView.renderPick();
    openForms();
    HubView.lenis = MotionKit.startScroll();
    HubView.render();
    HubView.restore();
  }

  static wireSearch() {
    byId("search-form").addEventListener("submit", HubView.onSearch);
    byId("example").addEventListener("click", () => {
      byId("search-name").value = "Joko Santoso, 67";
      byId("search-form").requestSubmit();
    });
    byId("clear-search").addEventListener("click", HubView.onClear);
    // The link itself then moves to the summary, which can hold the focus.
    byId("own-key").addEventListener("click", () => {
      byId("assistant-setup").open = true;
    });
  }

  static wireTabs() {
    TABS.forEach((name, index) => {
      const tab = byId(`tab-${name}`);
      tab.addEventListener("click", () => HubView.openTab(name));
      tab.addEventListener("keydown", event => {
        const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
        if (step) {
          event.preventDefault();
          const next = TABS[(index + step + TABS.length) % TABS.length];
          HubView.openTab(next);
          byId(`tab-${next}`).focus();
        }
      });
    });
  }

  static wireNotice() {
    const dialog = byId("notice");
    byId("write-notice").addEventListener("click", HubView.onWriteNotice);
    byId("notice-close").addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", event => {
      const box = dialog.getBoundingClientRect();
      const inside = event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
      // A key press on a button also sends a click, with no position and detail 0.
      if (event.target === dialog && event.detail && !inside) {
        dialog.close();
      }
    });
    byId("notice-phone").addEventListener("input", HubView.renderNotice);
    byId("notice-copy").addEventListener("click", HubView.onCopy);
    for (const language of ["indonesian", "english"]) {
      byId(`notice-${language}`).addEventListener("click", () => {
        HubView.language = language;
        HubView.renderNotice();
      });
    }
  }

  /** The switch between the public list and the desk's own register. */
  static wireRegister() {
    const show = atDesk => {
      byId("see-public").setAttribute("aria-pressed", String(!atDesk));
      byId("see-desk").setAttribute("aria-pressed", String(atDesk));
      byId("ledger-title").textContent = atDesk ? "School desk" : "Public list";
      const register = byId("register");
      register.classList.toggle("desk", atDesk);
      register.querySelectorAll(".bar, .exact").forEach(node => node.setAttribute("aria-hidden", String(!atDesk)));
      register.querySelectorAll(".range").forEach(node => node.setAttribute("aria-hidden", String(atDesk)));
    };
    byId("see-public").addEventListener("click", () => show(false));
    byId("see-desk").addEventListener("click", () => show(true));
  }

  /**
   * Redraw everything that a state change touches.
   */
  static render() {
    HubView.paint();
    HubView.renderAfter();
    HubView.renderLeads();
    HubView.renderNotice();
    HubView.renderDeskLink();
  }

  /** Draw every pin for the open tab. */
  static paint() {
    for (const partner of HubView.app.hub.partners) {
      HubView.map.paint(partner.id, HubView.pin(partner));
    }
  }

  /**
   * What a shelter's pin shows.
   *
   * :param partner: The shelter.
   * :return: {look, text, action}.
   */
  static pin(partner) {
    if (HubView.tab === "ai") {
      return HubView.replay.pin(partner);
    }
    if (HubView.tab === "needs") {
      const urgent = partner.needs.filter(need => need.level === "urgent").length;
      return { look: partner === HubView.needsOf ? "yes" : "", text: `${urgent} urgent`, action: () => HubView.showNeeds(partner) };
    }
    const { hub } = HubView.app;
    const result = hub.results[partner.id];
    const matches = result?.matches ?? [];
    // An answer the assistant brought has no question on this page to ask again.
    const failed = hub.query
      ? { look: "no", text: "No answer. Ask again", action: () => HubView.onAskAgain(partner) }
      : { look: "no", text: "No answer", action: null };
    return {
      searching: { look: "", text: "Asking", action: null },
      match: { look: "yes", text: matches.length === 1 ? matches[0].board : `${matches.length} matches`, action: () => HubView.openCard(partner) },
      no_match: { look: "no", text: "No match", action: null },
      declined: { look: "no", text: "Not asked", action: null },
      failed,
    }[result?.outcome] ?? { look: "", text: "", action: null };
  }

  /**
   * Open a tab. A search stays as it is while another tab is open.
   *
   * :param name: "name", "ai" or "needs".
   */
  static openTab(name) {
    if (name === HubView.tab) {
      return;
    }
    HubView.tab = name;
    HubView.map.stop();
    HubView.map.close();
    TABS.forEach((key, index) => {
      const selected = key === name;
      byId(`tab-${key}`).setAttribute("aria-selected", String(selected));
      byId(`tab-${key}`).tabIndex = selected ? 0 : -1;
      byId(`pane-${key}`).hidden = !selected;
      if (selected) {
        byId(`tab-${key}`).parentElement.style.setProperty("--tab", index);
      }
    });
    MotionKit.enter([byId(`pane-${name}`)]);
    if (name === "ai") {
      HubView.replay.start();
    } else if (name === "needs") {
      HubView.showNeeds(HubView.needsOf ?? HubView.app.hub.partners[0]);
    } else {
      HubView.paint();
    }
  }

  /**
   * Search every shelter's board from the page's own form, without the assistant.
   *
   * :param event: The submit event.
   */
  static async onSearch(event) {
    event.preventDefault();
    const { hub } = HubView.app;
    const query = HubState.readQuery(byId("search-name").value);
    const variants = HubState.variants(query);
    let problem = variants.ok ? "" : "Type a name first.";
    if (variants.ok && query.age > 120) {
      problem = "Check the age.";
    }
    byId("search-error").textContent = problem;
    byId("search-name").setAttribute("aria-invalid", String(problem !== ""));
    if (problem) {
      byId("search-name").focus();
      return;
    }
    if (hub.searchedFor !== query.name || hub.query?.age !== query.age) {
      HubView.dropNotice();
    }
    HubView.map.stop();
    HubView.map.close();
    const asking = hub.searchBoards(query, fetch, HubView.paint);
    const { run } = hub;
    HubView.remember();
    byId("search-status").textContent = `Asking ${hub.partners.length} shelters`;
    byId("tip").hidden = true;
    setFold(byId("answers"), true);
    HubView.render();
    HubView.showMapOnPhone();
    const words = byId("search-name").value.trim();
    await Promise.all([asking, ...hub.partners.map((partner, index) => HubView.map.send(partner.id, `${words}?`, 0.4 + index * 0.6))]);
    if (run === hub.run) {
      HubView.finishSearch();
    }
  }

  /**
   * Ask one shelter again after it did not answer.
   *
   * :param partner: The shelter.
   */
  static async onAskAgain(partner) {
    const { hub } = HubView.app;
    const asking = hub.askBoard(partner, fetch, HubView.paint);
    const { run } = hub;
    byId("search-status").textContent = `Asking the ${partner.kind} again`;
    HubView.paint();
    await Promise.all([asking, HubView.map.send(partner.id, `${hub.searchedFor}?`)]);
    if (run === hub.run) {
      HubView.finishSearch();
    }
  }

  /** Sum up the search once every shelter answered or failed, and open the best match. */
  static finishSearch() {
    const { hub } = HubView.app;
    byId("search-status").textContent = HubState.searchSummary(Object.values(hub.results));
    HubView.render();
    const best = HubView.bestMatch();
    if (best && HubView.tab === "name") {
      HubView.openCard(best);
    }
  }

  /** The shelter to show first: one where a person with the whole name still waits. */
  static bestMatch() {
    const { hub } = HubView.app;
    const here = partner => HubState.waiting(hub.results[partner.id]).filter(match => !match.movedTo);
    const whole = match => match.strength !== PART_OF_NAME;
    return hub.partners.find(partner => here(partner).some(whole))
      ?? hub.partners.find(partner => here(partner).length)
      ?? hub.partners.find(partner => hub.results[partner.id]?.matches?.length);
  }

  /** On a phone the map is below the form, so move to it. */
  static showMapOnPhone() {
    if (!HubView.map.phone.matches) {
      return;
    }
    if (HubView.lenis) {
      HubView.lenis.scrollTo("#map", { duration: 0.7 });
    } else {
      byId("map").scrollIntoView();
    }
  }

  /**
   * Open the card of a shelter with a match.
   *
   * :param partner: The shelter.
   */
  static openCard(partner) {
    const { hub } = HubView.app;
    const { matches } = hub.results[partner.id];
    const movedTo = matches.every(match => match.movedTo)
      ? hub.partners.find(other => other.name === matches[0].movedTo)
      : null;
    const place = movedTo ?? partner;
    const waits = HubState.waiting(hub.results[partner.id]).length > 0;
    const single = matches.length === 1;
    const where = make("p", "where", place.address);
    where.append(document.createElement("br"), place.deskHours);
    const card = [
      make("p", "kind", `Possible match, ${partner.kind}`),
      ...matches.map(match => HubView.person(partner, match, !single)),
      make("h3", "", waits ? "Bring your ID" : "Ask the desk who came"),
      where,
    ];
    if (movedTo) {
      const known = hub.results[movedTo.id]?.outcome === "match";
      card.push(makeButton("button", `Show the ${movedTo.kind}`, () => (known ? HubView.openCard(movedTo) : HubView.map.close(movedTo.id))));
    } else if (single) {
      card.push(HubView.saveButton(partner, matches[0]));
    }
    HubView.map.open(partner.id, card);
    HubView.showMapOnPhone();
  }

  /**
   * One possible match on the card.
   *
   * :param partner: The shelter.
   * :param match: {board, name, ageBand, status, strength, movedTo, childRule}.
   * :param withSave: True when each person needs their own save button.
   * :return: The element.
   */
  static person(partner, match, withSave) {
    const { hub } = HubView.app;
    const box = make("div", "person");
    const age = match.ageBand && match.ageBand !== UNKNOWN_AGE ? `, ${match.ageBand}` : "";
    box.append(make("p", "code", match.board), make("p", "who", `${match.name}${age}`));
    const place = hub.partners.find(other => other.name === match.movedTo)?.kind;
    const facts = [];
    if (match.movedTo) {
      facts.push(place ? `Moved to the ${place}` : `Moved to ${match.movedTo}`);
    } else if (match.status !== Board.STATUS.staying) {
      facts.push(match.status);
    }
    if (match.strength === PART_OF_NAME) {
      facts.push("Only part of the name matches");
    }
    if (match.childRule) {
      facts.push(CHILD_RULE);
    }
    box.append(...facts.map(fact => make("p", "where", fact)));
    if (withSave) {
      box.append(HubView.saveButton(partner, match));
    }
    return box;
  }

  /** A button that saves a match in this browser, or removes it again. */
  static saveButton(partner, match) {
    const { hub } = HubView.app;
    const isSaved = () => hub.leads().some(lead => lead.board === match.board);
    const button = makeButton("button save", "", () => {
      if (isSaved()) {
        hub.removeLead({ board: match.board });
      } else {
        hub.pinLead({ posko: partner.id, board: match.board, name: match.name, status: match.status });
      }
      draw();
      HubView.renderLeads();
    });
    const draw = () => {
      button.setAttribute("aria-pressed", String(isSaved()));
      button.textContent = isSaved() ? "Saved" : "Save this code";
    };
    button.dataset.board = match.board;
    draw();
    return button;
  }

  /** Show the notice and clear buttons while there is something for them. */
  static renderAfter() {
    const { hub } = HubView.app;
    const asking = Object.values(hub.results).some(result => result.outcome === "searching");
    setFold(byId("after"), !asking && Boolean(hub.searchedFor || hub.notice));
    byId("write-notice").textContent = HubView.assistantNotice ? "Read the notice" : "Write a notice";
  }

  /**
   * Draw the saved matches.
   */
  static renderLeads() {
    const { hub } = HubView.app;
    const leads = hub.leads();
    if (leads.length) {
      byId("lead-list").replaceChildren(...leads.map(lead => {
        const row = make("li");
        const text = make("p");
        const link = make("a", "", hub.partners.find(partner => partner.id === lead.posko)?.kind ?? lead.poskoName);
        link.href = hub.partners.find(partner => partner.id === lead.posko)?.site ?? "#";
        text.append(make("b", "", lead.board), ` ${lead.name}, `, link);
        const remove = makeButton("link", "Remove", () => {
          hub.removeLead({ board: lead.board });
          HubView.renderLeads();
          byId("search-name").focus({ preventScroll: true });
        });
        remove.setAttribute("aria-label", `Remove ${lead.board}`);
        row.append(text, remove);
        return row;
      }));
    }
    setFold(byId("leads"), leads.length > 0);
    // The open card shows the same match, so its button must agree with the list.
    byId("card").querySelectorAll(".save").forEach(button => {
      const saved = leads.some(lead => lead.board === button.dataset.board);
      button.setAttribute("aria-pressed", String(saved));
      button.textContent = saved ? "Saved" : "Save this code";
    });
  }

  /**
   * Draw the notice with the family's phone number filled in, in this browser only.
   */
  static renderNotice() {
    byId("notice-text").textContent = HubView.app.hub.noticeFor(HubView.language, byId("notice-phone").value);
    byId("notice-text").lang = HubView.language === "indonesian" ? "id" : "en";
    for (const language of ["indonesian", "english"]) {
      byId(`notice-${language}`).setAttribute("aria-pressed", String(language === HubView.language));
    }
    byId("notice-status").textContent = "";
  }

  /** Write a notice from the search, or open the one the assistant wrote. */
  static onWriteNotice() {
    const { hub } = HubView.app;
    if (!HubView.assistantNotice && !hub.writeNotice({ name: hub.searchedFor, age: hub.query?.age }).ok) {
      byId("search-error").textContent = "Remove the long number from the name first.";
      byId("search-name").focus();
      return;
    }
    HubView.openNotice();
  }

  /** Open the notice that is in the hub's state. */
  static openNotice() {
    HubView.renderNotice();
    if (!byId("notice").open) {
      byId("notice").showModal();
    }
  }

  /** Show a notice the assistant wrote. */
  static showAssistantNotice() {
    HubView.assistantNotice = true;
    HubView.remember();
    HubView.render();
    HubView.openNotice();
  }

  /** Forget the notice, because it is about another search. */
  static dropNotice() {
    HubView.app.hub.notice = null;
    HubView.assistantNotice = false;
  }

  /**
   * Copy the notice to the clipboard.
   */
  static async onCopy() {
    const status = byId("notice-status");
    try {
      await navigator.clipboard.writeText(byId("notice-text").textContent);
      status.textContent = byId("notice-phone").value.trim() ? "Copied." : "Copied without a phone number.";
    } catch {
      getSelection().selectAllChildren(byId("notice-text"));
      status.textContent = "Could not copy. The text is selected, so copy it yourself.";
    }
  }

  /** The buttons that choose a shelter in the "What to bring" tab. */
  static renderPick() {
    byId("pick").replaceChildren(...HubView.app.hub.partners.map(partner => {
      const button = makeButton("", "", () => HubView.showNeeds(partner));
      button.dataset.posko = partner.id;
      button.append(HubMap.icon(partner.kind), partner.kind);
      return button;
    }));
  }

  /**
   * Show what one shelter is short of. These facts come with the hub, so no shelter is
   * contacted before the family asks.
   *
   * :param partner: The shelter.
   */
  static showNeeds(partner) {
    HubView.needsOf = partner;
    for (const button of byId("pick").children) {
      button.setAttribute("aria-pressed", String(button.dataset.posko === partner.id));
    }
    byId("need-list").replaceChildren(...partner.needs.flatMap(need => [
      make("dt", need.level, NEED_LEVELS[need.level] ?? need.level),
      make("dd", need.level, need.item),
    ]));
    byId("needs-where").textContent = `${partner.address}, ${partner.deskHours}. List of ${wibTime(partner.updated)}.`;
    MotionKit.enter([byId("need-list")]);
    HubView.paint();
  }

  /** The list of the sites that answer, each with its own address. */
  static renderSites() {
    byId("site-list").append(...HubView.app.hub.partners.map(partner => {
      const row = make("li");
      const link = make("a", "", new URL(partner.site).host);
      link.href = partner.site;
      row.append(HubMap.icon(partner.kind), make("b", "", partner.kind), link);
      return row;
    }));
  }

  /**
   * Point the "For shelters" link at the desk with the first match, with its board code, so
   * one person can follow a match to the desk.
   */
  static renderDeskLink() {
    const { hub } = HubView.app;
    const waiting = partner => HubState.waiting(hub.results[partner.id])[0];
    const partner = hub.partners.find(waiting);
    byId("role-volunteer").href = partner
      ? `${partner.site}?view=volunteer&board=${encodeURIComponent(waiting(partner).board)}#desk`
      : HubView.deskUrl;
  }

  /**
   * Show the answers the assistant is recording.
   *
   * :param isNewSearch: True when they are about someone else than the form's search, so
   *   the page never names two people at once.
   */
  static showAssistantResults(isNewSearch) {
    const { hub } = HubView.app;
    HubView.openTab("name");
    if (isNewSearch) {
      HubView.map.stop();
      HubView.map.close();
      HubView.dropNotice();
      byId("search-name").value = hub.searchedFor;
      byId("search-name").setAttribute("aria-invalid", "false");
      byId("search-error").textContent = "";
    }
    byId("search-status").textContent = "Answers from the assistant";
    byId("tip").hidden = true;
    setFold(byId("answers"), true);
    HubView.remember();
    HubView.render();
  }

  /** Forget the search on this page and in this tab. Saved matches stay. */
  static onClear() {
    HubView.app.hub.clearSearch();
    HubView.assistantNotice = false;
    HubView.map.stop();
    HubView.map.close();
    byId("search-form").reset();
    byId("notice-phone").value = "";
    byId("search-error").textContent = "";
    byId("tip").hidden = false;
    setFold(byId("answers"), false);
    HubView.remember();
    HubView.render();
    byId("search-name").focus();
  }

  /** Keep the search for a reload of this tab, or drop it once it is cleared. */
  static remember() {
    const { hub } = HubView.app;
    try {
      if (hub.searchedFor) {
        const notice = HubView.assistantNotice ? hub.notice : null;
        sessionStorage.setItem(LAST_SEARCH, JSON.stringify({ name: hub.searchedFor, age: hub.query?.age ?? null, notice }));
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
    byId("search-name").value = Number.isInteger(last.age) ? `${last.name}, ${last.age}` : last.name;
    byId("search-form").requestSubmit();
    // After the search began, because a search for a new name drops the notice.
    if (typeof last.notice?.indonesian === "string" && typeof last.notice.english === "string" && HubView.app.hub.searchedFor) {
      HubView.app.hub.notice = last.notice;
      HubView.assistantNotice = true;
      HubView.remember();
    }
  }
}
