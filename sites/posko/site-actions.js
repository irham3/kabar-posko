// Registers this posko's operations with the agent runtime. agent-manifest.json loads
// this module through "actions.module"; the names in "actions.agentTools" become
// website_<name> tools. Each action wraps the desk function the page's own forms use.
import { App } from "./js/app.js";
import { PoskoDesk } from "./js/posko-desk.js";

/**
 * The posko page's actions.
 */
class SiteActions {
  /**
   * Register every action.
   *
   * :param actions: The runtime registry with register(definition).
   */
  static registerActions(actions) {
    actions.register(SiteActions.stateAction());
    actions.register(SiteActions.findAction());
    actions.register(SiteActions.arrivalsAction());
    actions.register(SiteActions.handoverAction());
  }

  /**
   * The read of the posko's public facts.
   *
   * :return: The action definition.
   */
  static stateAction() {
    return {
      name: "get_posko_state",
      description: "Read this posko's name, address, desk hours, when the board was last updated, what it needs, how many people are registered by status, the page link, and what is waiting in this browser. Changes nothing. Call it before answering about the posko itself.",
      effect: "read",
      // Small models often add an argument here. A read that ignores it is better than a refusal.
      inputSchema: { type: "object", properties: {} },
      execute: () => App.desk.state(App.link),
    };
  }

  /**
   * The search of this posko's board.
   *
   * :return: The action definition.
   */
  static findAction() {
    return {
      name: "find_person",
      description: "Search this posko's board for a person by name, in any spelling, with an optional approximate age. Returns up to 5 possible matches, each with a shortened name, age range, status and board code, and the hand-over rule for a child. Never returns full names or exact ages. Changes nothing.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["name"],
        properties: {
          name: { type: "string", minLength: 1, maxLength: 80, description: "The name of the person the family is looking for, as the family wrote it." },
          age: { type: "integer", minimum: 0, maximum: 120, description: "Their approximate age, if the family gave one." },
        },
      },
      execute: args => App.desk.find(args),
    };
  }

  /**
   * The desk's draft of new arrivals.
   *
   * :return: The action definition.
   */
  static arrivalsAction() {
    return {
      name: "add_arrivals",
      description: "Only when a volunteer pastes a list of new arrivals and asks to add it. Adds them to this browser's board draft and returns their new board codes, shortened names and age ranges. The volunteer can remove drafts on the page; nothing is published until they download and publish the next list.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["text"],
        properties: {
          text: { type: "string", minLength: 1, maxLength: 4000, description: "The pasted list exactly as the volunteer gave it, one person per line." },
        },
      },
      execute: async args => {
        const result = await App.desk.addArrivals(args);
        App.view.render();
        return result;
      },
    };
  }

  /**
   * The hand-over, which the volunteer confirms in the site's dialog.
   *
   * :return: The action definition.
   */
  static handoverAction() {
    return {
      name: "record_handover",
      description: "Only when a volunteer at the desk says a person was collected. Needs the board code, who collected them and that the volunteer checked the collector's ID at the desk; ask for any that are missing. Only a parent, guardian or officer may collect a child or someone with no age recorded. The browser asks the volunteer to confirm. Returns the receipt.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["board", "collectedBy", "idChecked"],
        properties: {
          board: { type: "string", minLength: 1, maxLength: 12, description: "The board code from the person's tag, such as SKM-004." },
          collectedBy: { type: "string", enum: PoskoDesk.COLLECTORS, description: "Who collected them, as the volunteer said." },
          idChecked: { type: "boolean", description: "True only when the volunteer said they checked the collector's ID at the desk." },
        },
      },
      execute: args => {
        const receipt = App.desk.recordHandover(args);
        App.view.render();
        return receipt;
      },
    };
  }
}

export const registerActions = SiteActions.registerActions;
