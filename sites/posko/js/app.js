// The posko page's state: the published board plus this browser's desk work.
// site-actions.js and the page import App from here, so both use one desk.
import { BrowserStore, jakartaToday } from "../shared/js/browser-store.js";
import { PoskoDesk } from "./posko-desk.js";
import { PoskoView } from "./posko-view.js";

const response = await fetch(new URL("../posko-data.json", import.meta.url));
if (!response.ok) {
  throw new Error(`posko-data.json answered ${response.status}`);
}

/**
 * The page's desk, view and address.
 */
export const App = {
  desk: new PoskoDesk(await response.json(), BrowserStore, jakartaToday),
  link: new URL("../", import.meta.url).href,
  view: PoskoView,
};

PoskoView.start(App);
