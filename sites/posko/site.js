// Boots the assistant on this posko page, with this posko's greeting and the hand-over
// dialog. The page itself works without it.
import { AssistantMount } from "./shared/js/assistant-mount.js";
import { App } from "./js/app.js";
import { PoskoDesk } from "./js/posko-desk.js";

AssistantMount.configure({
  greeting: "I can look for someone on this posko's board in any spelling, tell you the desk hours and what the posko needs, and help volunteers add arrivals or record a hand-over.",
  dialogs: { record_handover: PoskoDesk.HANDOVER_DIALOG },
  reviewDetails: (action, args) => (action === "record_handover" ? PoskoDesk.handoverDetails(App.desk, args) : {}),
});

await AssistantMount.start(new URL("./", import.meta.url));
