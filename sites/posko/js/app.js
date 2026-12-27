// The posko page's state: the published board plus this browser's desk work.
// site-actions.js and the page import App from here, so both use one desk.
import { BrowserStore, jakartaToday } from "../shared/js/browser-store.js";
import { loadJson } from "../shared/js/load-json.js";
import { PoskoDesk } from "./posko-desk.js";
import { PoskoView } from "./posko-view.js";

const board = await loadJson(new URL("../posko-data.json", import.meta.url), "board-counts",
  "The board could not load. Check your connection and reload the page, or ask at the desk.", list => Array.isArray(list?.residents) && Array.isArray(list.needs));

/**
 * The page's desk, view and address.
 */
export const App = {
  desk: new PoskoDesk(board, BrowserStore, jakartaToday),
  link: new URL("../", import.meta.url).href,
  view: PoskoView,
};

PoskoView.start(App);
