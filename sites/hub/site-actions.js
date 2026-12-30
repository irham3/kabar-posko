// Registers the hub's operations with the agent runtime. Each action wraps the HubState
// function the page uses, then redraws the page.
import { App } from "./js/app.js";
import { HubState } from "./js/hub-state.js";

/**
 * The hub page's actions.
 */
class SiteActions {
  /**
   * Register every action.
   *
   * :param actions: The runtime registry with register(definition).
   */
  static registerActions(actions) {
    const ids = App.hub.ids();
    const match = {
      type: "object",
      additionalProperties: false,
      required: ["board", "name", "status"],
      properties: {
        board: { type: "string", minLength: 5, maxLength: 12, description: "The board code from the posko's reply, such as SKM-004." },
        name: { type: "string", minLength: 1, maxLength: 60, description: "The shortened name from the reply, such as Siti R." },
        ageBand: { type: "string", maxLength: 12, description: "The age range from the reply." },
        status: { type: "string", minLength: 1, maxLength: 80, description: "The status from the reply." },
        movedTo: { type: "string", maxLength: 80, description: "Where they moved, if the reply says." },
        childRule: { type: "string", maxLength: 240, description: "The child hand-over rule, if the reply gives one." },
      },
    };
    actions.register({
      name: "get_hub_state",
      description: "Read the posko this hub can ask (id, tool name, name, area, link), the last search, each posko's result on the board, the family's pinned leads and whether a notice is shown. Changes nothing. A search does not need it first: ask the posko tools, then call this for their links.",
      effect: "read",
      // Small models often add an argument here. A read that ignores it is better than a refusal.
      inputSchema: { type: "object", properties: {} },
      execute: () => App.hub.state(),
    });
    actions.register({
      name: "name_variants",
      description: "Give other spellings of a name, such as Djoko for Joko, to mention in a request or to the family. Changes nothing.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["name"],
        properties: { name: { type: "string", minLength: 1, maxLength: 80, description: "The name the family gave." } },
      },
      execute: args => HubState.variants(args),
    });
    actions.register({
      name: "record_result",
      description: "After a posko replies, put its answer on the page's result board: outcome match with the people from its reply, no_match, declined when the family declined the card, or failed when the call failed. Call it once per posko asked. Replaces that posko's card.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["posko", "outcome"],
        properties: {
          posko: { type: "string", enum: ids, description: "The posko id from website_get_hub_state." },
          outcome: { type: "string", enum: ["match", "no_match", "declined", "failed"], description: "What the posko's reply said." },
          matches: { type: "array", maxItems: 5, items: match, description: "Only for match: each possible match from the reply." },
          note: { type: "string", maxLength: 200, description: "A short note from the reply, such as desk hours." },
          searchedFor: { type: "string", maxLength: 80, description: "The name the family is looking for." },
        },
      },
      execute: args => {
        const before = App.hub.searchedFor;
        const result = App.hub.recordResult(args);
        if (result.ok) {
          App.view.showAssistantResults(App.hub.searchedFor !== before);
        }
        return result;
      },
    });
    actions.register({
      name: "pin_lead",
      description: "Only when the family asks to keep a match: pin it to their leads in this browser. The family can remove it on the page.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["posko", "board", "name", "status"],
        properties: {
          posko: { type: "string", enum: ids, description: "The posko id." },
          board: match.properties.board,
          name: match.properties.name,
          status: match.properties.status,
        },
      },
      execute: args => {
        const result = App.hub.pinLead(args);
        App.view.render();
        return result;
      },
    });
    actions.register({
      name: "unpin_lead",
      description: "Only when the family asks: unpin a lead by its board code. They can pin it again.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["board"],
        properties: { board: match.properties.board },
      },
      execute: args => {
        const result = App.hub.removeLead(args);
        App.view.render();
        return result;
      },
    });
    actions.register({
      name: "show_notice",
      description: `Show a notice for the family to share, in Indonesian and English. Each must contain ${HubState.PHONE_SLOTS.indonesian} or ${HubState.PHONE_SLOTS.english} where the family's number goes, and no phone number: the page fills it in. Replaces any earlier notice.`,
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["indonesian", "english"],
        properties: {
          indonesian: { type: "string", minLength: 20, maxLength: 600, description: `The notice in Bahasa Indonesia, with ${HubState.PHONE_SLOTS.indonesian}.` },
          english: { type: "string", minLength: 20, maxLength: 600, description: `The notice in English, with ${HubState.PHONE_SLOTS.english}.` },
        },
      },
      execute: args => {
        const result = App.hub.showNotice(args);
        if (result.ok) {
          App.view.showAssistantNotice();
        }
        return result;
      },
    });
  }
}

export const registerActions = SiteActions.registerActions;
