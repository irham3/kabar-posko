// Boots the assistant on the hub. The hub has no irreversible action of its own: asking
// a posko goes through the runtime's consent card.
import { AssistantMount } from "./shared/js/assistant-mount.js";

AssistantMount.configure({
  greeting: "Tell me who you are looking for, with their name and about how old they are. I will ask each posko after you agree, put every answer on the board above, and can write a notice to share.",
  dialogs: {},
  reviewDetails: () => ({}),
});

await AssistantMount.start(new URL("./", import.meta.url));
