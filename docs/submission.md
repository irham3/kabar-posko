# Submission: requirement by requirement

Entry for the Open Agentic Web Challenge. Submitted address: https://kabar-posko.pages.dev/. Checked on 23 December 2026 with the official checker at commit `6d14439`.

## Stage 1

`node conformance/check_site.mjs https://kabar-posko.pages.dev/` ends with PASS, and so do the three posko addresses. The checker had no key, so it skipped its one request to a real model.

| Requirement | Where it is met | State |
| --- | --- | --- |
| Public manifest and network files, readable by other sites | [agent-manifest.json](https://kabar-posko.pages.dev/agent-manifest.json), [kabar_posko.network.json](https://kabar-posko.pages.dev/kabar_posko.network.json) | Met |
| The network runs in the visitor's browser on their own key | "Ask the assistant", on the reference runtime, unchanged | Met with a scripted model. A run with a real model is still to do |
| Any OpenAI-compatible provider | Provider and address fields under "AI model settings" | Met with a scripted model on two addresses |
| The visitor's key goes only to the provider | See "Where the key goes" | Met |
| Consent before another site is contacted | A card per posko in the chat. The search button names what it does, and nothing is fetched from a posko before it is pressed | Met |
| Partner sites listed and explained | `allowed_peers` and `peer_policy.note` in the manifest, and the table below | Met |
| Irreversible actions ask first | Hand-over dialog on the posko pages | Met |
| Demo video under two minutes | | Not recorded yet |

## The partner sites

The author built all three with invented data, each on its own origin, with its own agent network and board.

| Site | What it answers |
| --- | --- |
| [Posko Balai Desa Sukamaju](https://posko-sukamaju.pages.dev/) | Who is on its own board, desk hours, what it needs |
| [Posko Masjid Al-Ikhlas Pasirjaya](https://posko-alikhlas.pages.dev/) | The same, for its own board |
| [Posko SDN 2 Cibening](https://posko-cibening.pages.dev/) | The same. The demo search for "Joko Santoso, 67" finds `CBN-001` here |

## Both sides of the desk

"View as" at the top of every page switches between a family and a posko volunteer. After a match on the hub, "Posko volunteer" opens that posko's desk with the board code filled in, so one person can follow a match to the hand-over. It is a demo view. A real desk needs a login, which this demo does not have.

## Where the key goes

A headless browser recorded every request while a random test key was saved, a question was asked and all three consent cards were allowed. The provider's replies were scripted, so no real key was used.

| Destination | Requests | With the key |
| --- | --- | --- |
| The AI provider the visitor chose | 8 | 8 |
| kabar-posko.pages.dev | 134 | 0 |
| The three posko sites | 32 each | 0 |

The key was in no address and no cookie. It is kept in this browser's storage for that site. The phone number typed on the hub appeared in no request at all. The three posko pages gave the same result.

## The four criteria

| Criterion | What to look at |
| --- | --- |
| Technological implementation | Four origins, a bridge that shares `find_person` only with the hub, typed actions that check their own input, a strict Content Security Policy, tests for the matching and hand-over rules |
| Design | One question at the top, answers as slips from each posko, and a page that works on a phone, without motion and without the 3D village |
| Potential impact | Families and volunteers in the first days after a disaster in Indonesia. No field test yet. The parts others can reuse are in [reuse.md](reuse.md) |
| Quality of the idea | The question travels to each list, and the lists are never merged. Old and new Indonesian spellings of a name match |

Security and prompt injection: see [THREAT-MODEL.md](../THREAT-MODEL.md).
