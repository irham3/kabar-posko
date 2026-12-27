// Draws the posko page and wires its forms to the desk. The assistant's actions call the
// same desk functions, then render() again, so the page and the chat never disagree.
import { AssistantMount } from "../shared/js/assistant-mount.js";
import { Board } from "../shared/js/board.js";
import { BrowserStore, wibTime } from "../shared/js/browser-store.js";
import { openForms } from "../shared/js/form-ready.js";
import { MotionKit } from "../shared/js/motion-kit.js";
import { PoskoDesk } from "./posko-desk.js";

/**
 * The posko page's view.
 */
export class PoskoView {
  /**
   * Board codes the last search on the page matched, shown highlighted.
   */
  static hits = new Set();

  /**
   * Wire the forms and draw the page once.
   *
   * :param app: {desk, link}.
   */
  static start(app) {
    PoskoView.app = app;
    const $ = id => document.getElementById(id);
    $("board-search").addEventListener("submit", PoskoView.onSearch);
    $("board-search").addEventListener("reset", PoskoView.onReset);
    $("arrivals-form").addEventListener("submit", PoskoView.onArrivals);
    $("clear-drafts").addEventListener("click", PoskoView.onClearDrafts);
    $("handover-form").addEventListener("submit", PoskoView.onHandover);
    $("download-list").addEventListener("click", PoskoView.onDownload);
    for (const id of ["arrivals-text", "handover-board", "handover-by", "handover-id"]) {
      $(id).addEventListener("input", PoskoView.clearError);
    }
    openForms();
    PoskoView.startRole();
    PoskoView.render();
    MotionKit.startScroll();
    MotionKit.revealOnScroll("#board-list li");
    if (location.hash === "#desk") {
      $("desk").scrollIntoView({ behavior: "instant" });
    }
  }

  /**
   * Wire the demo role switch, and fill in the board code a hub match brought along.
   */
  static startRole() {
    const code = new URLSearchParams(location.search).get("board");
    if (code) {
      document.getElementById("handover-board").value = code.slice(0, 12);
      // The volunteer came for this person, so the hand-over goes first.
      document.getElementById("arrivals-form").before(document.getElementById("handover-form"));
    }
    const role = document.getElementById("role");
    role.hidden = false;
    role.addEventListener("click", event => {
      const chosen = event.target.closest("button")?.dataset.role;
      if (chosen) {
        PoskoView.showRole(chosen);
        document.getElementById(chosen === "volunteer" ? "desk" : "board-section").scrollIntoView();
      }
    });
    PoskoView.showRole(document.documentElement.dataset.view);
  }

  /**
   * Show the page for one role and keep it in the address.
   *
   * :param view: "family" or "volunteer".
   */
  static showRole(view) {
    document.documentElement.dataset.view = view;
    // A volunteer came for the desk, so it goes ahead of the public board.
    document.getElementById(view === "volunteer" ? "board-section" : "assistant").before(document.getElementById("desk"));
    globalThis.ScrollTrigger?.refresh();
    for (const button of document.querySelectorAll("#role button")) {
      button.setAttribute("aria-pressed", String(button.dataset.role === view));
    }
    const address = new URL(location.href);
    address.searchParams.set("view", view);
    history.replaceState(null, "", address);
  }

  /**
   * Draw the board, counts, needs and desk summary from the desk's current state.
   */
  static render() {
    const { desk, link } = PoskoView.app;
    const state = desk.state(link);
    const board = desk.board();
    const drafts = new Set(desk.drafts().map(entry => entry.board));
    document.getElementById("board-updated").textContent = wibTime(state.posko.updated);
    const counts = state.counts;
    document.getElementById("board-counts").textContent =
      `${counts.total} registered: ${counts.staying} staying, ${counts.health_post} at the health post, ${counts.collected} left with family, ${counts.moved} moved`;
    const list = document.getElementById("board-list");
    list.replaceChildren(...board.residents.map(entry => PoskoView.row(entry, drafts.has(entry.board))));
    const needs = document.getElementById("needs-list");
    needs.replaceChildren(...state.needs.map(PoskoView.need));
    const device = state.thisDevice;
    const clashes = desk.clashes();
    document.getElementById("clear-drafts").hidden = drafts.size === 0;
    document.getElementById("download-list").disabled = clashes.length > 0;
    document.getElementById("publish-summary").textContent = PoskoView.summary(device, clashes);
  }

  /**
   * What waits in this browser, or why it cannot be published.
   *
   * :param device: {draftArrivals, handovers}.
   * :param clashes: Draft codes that now belong to someone else on the published board.
   * :return: The line above the download button.
   */
  static summary(device, clashes) {
    if (clashes.length) {
      return `The published board now uses ${clashes.join(", ")} for someone else. Remove the unpublished arrivals and add those people again.`;
    }
    if (!device.draftArrivals && !device.handovers) {
      return "Nothing is waiting in this browser. The published board is up to date.";
    }
    const kept = BrowserStore.unsaved.size ? " This browser cannot store them, so download the list before you close this page." : "";
    return `Not published yet: arrivals ${device.draftArrivals}, hand-overs ${device.handovers}.${kept}`;
  }

  /**
   * One board row: code tag, masked name, age band and since, and status.
   *
   * :param entry: A public board entry.
   * :param draft: True for an arrival not yet published.
   * :return: The list item.
   */
  static row(entry, draft) {
    const item = document.createElement("li");
    item.id = `entry-${entry.board}`;
    item.classList.toggle("hit", PoskoView.hits.has(entry.board));
    item.classList.toggle("draft", draft);
    const tag = document.createElement("span");
    tag.className = "tag";
    tag.textContent = entry.board;
    const who = document.createElement("div");
    const name = document.createElement("div");
    name.className = "who";
    name.textContent = entry.name;
    const meta = document.createElement("div");
    meta.className = "meta";
    meta.textContent = `Age ${entry.ageBand} · here since ${wibTime(entry.since)}${entry.movedTo ? ` · now at ${entry.movedTo}` : ""}`;
    who.append(name, meta);
    const status = document.createElement("span");
    status.className = "meta";
    status.textContent = Board.STATUS[entry.status];
    item.append(tag, who, status);
    return item;
  }

  /**
   * One need with its level in words.
   *
   * :param need: {item, level}.
   * :return: The list item.
   */
  static need(need) {
    const item = document.createElement("li");
    const label = document.createElement("span");
    label.textContent = need.item;
    const level = document.createElement("span");
    level.className = `level level-${need.level}`;
    level.textContent = { urgent: "Urgent", needed: "Needed", enough: "Enough for now" }[need.level] || need.level;
    item.append(label, level);
    return item;
  }

  /**
   * Search the board from the page's own form and highlight the matches.
   *
   * :param event: The submit event.
   */
  static async onSearch(event) {
    event.preventDefault();
    const input = document.getElementById("board-name");
    const status = document.getElementById("board-status");
    const found = await PoskoView.app.desk.find({ name: input.value });
    if (!found.ok) {
      status.textContent = found.reason;
      input.setAttribute("aria-invalid", "true");
      input.focus();
      return;
    }
    input.removeAttribute("aria-invalid");
    PoskoView.hits = new Set(found.matches.map(match => match.board));
    document.getElementById("clear-search").hidden = false;
    status.textContent = found.matches.length
      ? `${found.matches.length + found.more} possible ${found.matches.length + found.more === 1 ? "match" : "matches"}, highlighted below. Take the code and your ID to the desk to confirm.`
      : "No one on this board matches that name. Try another spelling, or ";
    if (!found.matches.length) {
      const everywhere = document.createElement("a");
      everywhere.href = document.querySelector(".site-head .head-link").href;
      everywhere.textContent = "search every posko";
      status.append(everywhere, ".");
    }
    PoskoView.render();
    const first = found.matches[0];
    if (first) {
      document.getElementById(`entry-${first.board}`)?.scrollIntoView({ block: "center", behavior: MotionKit.reduced() ? "auto" : "smooth" });
    }
  }

  /**
   * Clear the highlight when the search form is reset.
   */
  static onReset() {
    PoskoView.hits = new Set();
    document.getElementById("board-status").textContent = "";
    document.getElementById("clear-search").hidden = true;
    queueMicrotask(PoskoView.render);
  }

  /**
   * Add pasted arrivals from the desk form.
   *
   * :param event: The submit event.
   */
  static async onArrivals(event) {
    event.preventDefault();
    const field = document.getElementById("arrivals-text");
    const result = await PoskoView.app.desk.addArrivals({ text: field.value });
    if (!result.ok) {
      PoskoView.showError("arrivals-error", field, result.reason);
      return;
    }
    field.value = "";
    document.getElementById("arrivals-error").textContent =
      `Added ${result.added.length} as ${result.codes.join(", ")}.${result.skippedLines ? ` Lines left out, not a person: ${result.skippedLines}.` : ""} Next: download the public list.`;
    PoskoView.render();
    MotionKit.enter(result.codes.map(code => document.getElementById(`entry-${code}`)).filter(Boolean));
  }

  /**
   * Remove this browser's drafts.
   */
  static async onClearDrafts() {
    const waiting = PoskoView.app.desk.drafts();
    const confirmed = await AssistantMount.ask({
      title: "Remove the unpublished arrivals?",
      sentence: "They exist only in this browser, so this cannot be undone.",
      confirm: "Remove them",
      decline: "Keep them",
      details: { "Will be removed": waiting.map(entry => `${entry.board} ${entry.name}`).join(", ") },
      exact: "clear_drafts (page form)",
    });
    if (!confirmed) {
      return;
    }
    const { removed } = PoskoView.app.desk.clearDrafts();
    document.getElementById("arrivals-error").textContent = `Unpublished arrivals removed: ${removed}.`;
    PoskoView.render();
  }

  /**
   * Record a hand-over from the desk form, after the same dialog the assistant uses.
   *
   * :param event: The submit event.
   */
  static async onHandover(event) {
    event.preventDefault();
    const args = PoskoView.handoverArgs();
    const details = PoskoDesk.handoverDetails(PoskoView.app.desk, args);
    if (details.refusal) {
      const fieldId = { board: "handover-board", collectedBy: "handover-by", idChecked: "handover-id" }[details.field];
      PoskoView.showError("handover-error", document.getElementById(fieldId), details.refusal);
      return;
    }
    const confirmed = await AssistantMount.ask({
      ...PoskoDesk.HANDOVER_DIALOG,
      details,
      exact: `record_handover (page form)\n${JSON.stringify(args, null, 2)}`,
    });
    if (!confirmed) {
      document.getElementById("handover-error").textContent = "Nothing was recorded.";
      return;
    }
    const receipt = PoskoView.app.desk.recordHandover(args);
    document.getElementById("handover-error").textContent = receipt.ok ? `Recorded: ${receipt.board} collected by ${receipt.collectedBy}. Next: download the public list.` : receipt.reason;
    event.target.reset();
    PoskoView.render();
  }

  /**
   * Read the hand-over form.
   *
   * :return: {board, collectedBy, idChecked}.
   */
  static handoverArgs() {
    return {
      board: document.getElementById("handover-board").value.trim(),
      collectedBy: document.getElementById("handover-by").value,
      idChecked: document.getElementById("handover-id").checked,
    };
  }

  /**
   * Download the next public list as posko-data.json.
   */
  static onDownload() {
    const list = PoskoView.app.desk.nextPublicList();
    const blob = new Blob([`${JSON.stringify(list, null, 2)}\n`], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "posko-data.json";
    link.click();
    document.getElementById("publish-status").textContent = "Downloaded as posko-data.json.";
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  /**
   * Show a form error next to the field that caused it and move focus there.
   *
   * :param errorId: The error line's id.
   * :param field: The field with the problem.
   * :param message: The reason.
   */
  static showError(errorId, field, message) {
    document.getElementById(errorId).textContent = message;
    if (field) {
      field.setAttribute("aria-invalid", "true");
      field.focus();
    }
  }

  /**
   * Clear a field's error state once the volunteer changes it.
   *
   * :param event: The input event.
   */
  static clearError(event) {
    event.target.removeAttribute("aria-invalid");
  }
}
