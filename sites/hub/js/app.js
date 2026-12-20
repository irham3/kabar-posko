// The hub page's state. site-actions.js and the page import App from here, so both use
// one result board.
import { BrowserStore } from "../shared/js/browser-store.js";
import { HubState } from "./hub-state.js";
import { HubView } from "./hub-view.js";

const response = await fetch(new URL("../partners.json", import.meta.url));
if (!response.ok) {
  throw new Error(`partners.json answered ${response.status}`);
}

/**
 * The page's hub state and view.
 */
export const App = {
  hub: new HubState(await response.json(), BrowserStore),
  view: HubView,
};

HubView.start(App);
