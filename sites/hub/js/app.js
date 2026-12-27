// The hub page's state. site-actions.js and the page import App from here, so both use
// one result board.
import { BrowserStore } from "../shared/js/browser-store.js";
import { loadJson } from "../shared/js/load-json.js";
import { HubState } from "./hub-state.js";
import { HubView } from "./hub-view.js";

const partners = await loadJson(new URL("../partners.json", import.meta.url), "search-status",
  "The list of posko could not load. Check your connection and reload the page.", list => Array.isArray(list) && list.length > 0);

/**
 * The page's hub state and view.
 */
export const App = {
  hub: new HubState(partners, BrowserStore),
  view: HubView,
};

HubView.start(App);
