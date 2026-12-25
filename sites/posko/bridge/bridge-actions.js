// The actions this posko shares with other agent sites through its action bridge. The
// bridge runs this in a hidden frame on this posko's origin, with no page and no desk
// drafts: partners see only the published board.
import { PoskoDesk } from "../js/posko-desk.js";
import { CALLERS } from "./callers.js";

/**
 * Shares the posko's public facts with every site, and board searches with the hubs
 * listed in callers.js.
 */
class BridgeActions {
  /**
   * The published board, read once per frame.
   */
  static desk = null;

  /**
   * Register the shared reads.
   *
   * :param actions: The runtime registry with register(definition).
   */
  static registerActions(actions) {
    actions.register({
      name: "get_posko_state",
      description: "Read this posko's name, address, desk hours, when the board was last updated, what it needs, how many people are registered by status, and the page link. Changes nothing.",
      effect: "read",
      availability: "bridge",
      // Only what the public page shows, so every site may read it.
      callerOrigins: ["*"],
      // Small models often add an argument here. A read that ignores it is better than a refusal.
      inputSchema: { type: "object", properties: {} },
      execute: BridgeActions.state,
    });
    actions.register({
      name: "find_person",
      description: "Search this posko's published board for a person by name, in any spelling, with an optional approximate age. Returns up to 5 possible matches, each with a shortened name, age range, status and board code, and the hand-over rule for a child. Never returns full names or exact ages.",
      effect: "read",
      availability: "bridge",
      callerOrigins: CALLERS,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["name"],
        properties: {
          name: { type: "string", minLength: 1, maxLength: 80, description: "The name of the person the family is looking for." },
          age: { type: "integer", minimum: 0, maximum: 120, description: "Their approximate age, if given." },
        },
      },
      execute: async args => (await BridgeActions.load()).find(args),
    });
  }

  /**
   * Load the published board into a desk with no stored drafts.
   *
   * :return: A promise of the desk.
   */
  static async load() {
    if (!BridgeActions.desk) {
      const response = await fetch(new URL("../posko-data.json", import.meta.url));
      if (!response.ok) {
        throw new Error(`posko-data.json answered ${response.status}`);
      }
      const empty = { get: () => null, set: () => {} };
      BridgeActions.desk = new PoskoDesk(await response.json(), empty, () => "");
    }
    return BridgeActions.desk;
  }

  /**
   * The posko's public facts, without anything from one browser.
   *
   * :return: A promise of the state.
   */
  static async state() {
    const state = (await BridgeActions.load()).state(new URL("../", import.meta.url).href);
    delete state.thisDevice;
    return state;
  }
}

export const registerActions = BridgeActions.registerActions;
