// The "Ask with AI" tab: a recorded run of the assistant (docs/agent-recording.md), so a
// visitor without an AI key can see that each shelter is asked only after they allow it.

const QUESTION = "Joko Santoso, 67?";
// The one shelter that had a match in the recording, and what its agent said.
const FOUND = { posko: "cibening", board: "CBN-001", quote: "The name 'Djoko S.' may match 'Joko Santoso' but could be a variation." };
const byId = id => document.getElementById(id);

/**
 * The recorded conversation, played as the visitor answers for each shelter.
 */
export class HubReplay {
  /**
   * @param partners The shelters.
   * @param map The page's HubMap.
   * @param setFold Opens or closes a folded part of the page.
   * @param onChange Called when a pin should be drawn again.
   */
  constructor(partners, map, setFold, onChange) {
    Object.assign(this, { partners, map, setFold, onChange });
    // By shelter id: "asking", "answered" or "refused".
    this.answers = new Map();
    byId("replay-again").addEventListener("click", () => this.start());
  }

  /** Ask for every permission again. */
  start() {
    this.map.stop();
    this.answers = new Map();
    this.setFold(byId("replay-end"), false);
    byId("replay-list").replaceChildren(...this.partners.map(partner => this.row(partner)));
    this.onChange();
  }

  /** One shelter's row: its name and the visitor's two choices. */
  row(partner) {
    const name = document.createElement("b");
    name.textContent = partner.kind;
    const choice = document.createElement("div");
    choice.className = "choice";
    const row = document.createElement("li");
    row.append(name, choice);
    for (const [text, label, allowed] of [["Allow", "Allow asking the", true], ["No", "Do not ask the", false]]) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = text;
      button.setAttribute("aria-label", `${label} ${partner.kind}`);
      button.addEventListener("click", () => this.decide(partner, row, choice, allowed));
      choice.append(button);
    }
    return row;
  }

  /** Follow the visitor's choice for one shelter. */
  async decide(partner, row, choice, allowed) {
    const { answers } = this;
    const outcome = document.createElement("span");
    outcome.tabIndex = -1;
    outcome.textContent = allowed ? "Asking" : "Not asked";
    choice.replaceChildren(outcome);
    outcome.focus({ preventScroll: true });
    answers.set(partner.id, allowed ? "asking" : "refused");
    this.onChange();
    if (allowed) {
      await this.map.send(partner.id, QUESTION);
      if (answers !== this.answers || answers.get(partner.id) !== "asking") {
        return;
      }
      answers.set(partner.id, "answered");
      const found = partner.id === FOUND.posko;
      outcome.textContent = found ? "Possible match" : "No match";
      if (found) {
        const quote = document.createElement("q");
        quote.textContent = FOUND.quote;
        row.append(quote);
      }
      this.onChange();
    }
    this.finish();
  }

  /** Say how the recording ends, once every shelter is answered for. */
  finish() {
    const states = [...this.answers.values()];
    if (states.length < this.partners.length || states.includes("asking")) {
      return;
    }
    let reply = "No shelter was asked.";
    if (this.answers.get(FOUND.posko) === "answered") {
      reply = `Bring your ID and the code ${FOUND.board} to the desk.`;
    } else if (states.includes("answered")) {
      reply = "No match at the shelters you allowed.";
    }
    byId("replay-reply").textContent = reply;
    this.setFold(byId("replay-end"), true);
  }

  /** What a shelter's pin shows in this tab. */
  pin(partner) {
    const found = partner.id === FOUND.posko;
    return {
      refused: { look: "no", text: "Not asked", action: null },
      asking: { look: "", text: "Asking", action: null },
      answered: { look: found ? "yes" : "no", text: found ? FOUND.board : "No match", action: null },
    }[this.answers.get(partner.id)] ?? { look: "", text: "", action: null };
  }
}
