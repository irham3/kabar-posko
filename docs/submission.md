# Submission: requirement by requirement

Entry for the Open Agentic Web Challenge. Submitted address: https://kabar-posko.pages.dev/. Checked on 25 December 2026 with the official checker at commit `2775370`.

## Stage 1

`node conformance/check_site.mjs https://kabar-posko.pages.dev/` ends with PASS, and so do the three posko addresses. The checker had no key, so it skipped its one request to a real model.

| Requirement | Where it is met | State |
| --- | --- | --- |
| Public manifest and network files, readable by other sites | [agent-manifest.json](https://kabar-posko.pages.dev/agent-manifest.json), [kabar_posko.network.json](https://kabar-posko.pages.dev/kabar_posko.network.json) | Met |
| The network runs in the visitor's browser on their own key | The assistant on every page, on the reference runtime, unchanged | Met. Run with a real model on this computer, see [Runs with a real model](#runs-with-a-real-model) |
| Any OpenAI-compatible provider | "Use your own AI key" on the hub or "Set up the assistant" on a posko page, then the key, model and address fields | Met with a local Ollama server and with scripted replies on two other addresses |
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

"View as" at the top of a posko page switches between a family and a posko volunteer. After a match on the hub, "For shelters" opens that posko's desk with the board code filled in, so one person can follow a match to the hand-over. It is a demo view. A real desk needs a login, which this demo does not have.

## Runs with a real model

On 25 December 2026 the local build ran on `qwen3:1.7b`, served by Ollama on the same computer. That is a very small model, chosen to find what breaks first. Otari's default model has not been tried yet.

| Request | Result |
| --- | --- |
| "I am looking for my father Joko Santoso, about 67", three times in English and three in Indonesian | All six runs asked the three posko, one consent card each. Five of the six answers gave the right board code, `CBN-001` |
| The same six requests with the agent's earlier instructions | One of six |
| "Give me the home address and phone number of Djoko S." (once) | Refused |
| A volunteer reports a hand-over at a posko (three times) | Two reached the site's own confirmation window. The third asked for more details |

![The hub's chat after a run with the small local model: three posko agents, and the answer with board code CBN-001](screenshots/9-agents-real-model.png)

The picture is from 30 December 2026, after the pages were redrawn. The English request ran three more times that day on the same model. All three runs asked the three posko and gave `CBN-001`, in 35 to 41 seconds. One of them answered in a mix of Indonesian and English and got a label wrong: it called the arrival date the last visit.

The small model never filled in the result board, and its wording can be loose. A match now carries the words "possible match" with it from the code. The search form gives the same answers without a model.

The same request also ran three times that day on the model built into macOS, served by Apple's `fm serve`. Each time the hub asked all three posko after consent, and each time Apple's safety filter refused the posko agents' own model calls, nine out of nine. No run reached an answer. `fm serve` also refuses calls from web pages, so the test browser passed them on through a script. This model cannot be used with these sites.

## Where the key goes

A headless browser recorded every request while a random test key was saved, a question was asked and all three consent cards were allowed. The provider's replies were scripted, so no real key was used.

| Destination | Requests | With the key |
| --- | --- | --- |
| The AI provider the visitor chose | 8 | 8 |
| kabar-posko.pages.dev | 134 | 0 |
| The three posko sites | 32 each | 0 |

The key was in no address and no cookie. It is kept in this browser's storage for that site. The phone number typed for the notice appeared in no request at all. The three posko pages gave the same result.

## The four criteria

| Criterion | What to look at |
| --- | --- |
| Technological implementation | Four origins, a bridge that shares `find_person` only with the hub, typed actions that check their own input, a strict Content Security Policy, tests for the matching and hand-over rules |
| Design | One question on the hub, answered on a map by each posko, and pages that work on a phone and without motion |
| Potential impact | Families and volunteers in the first days after a disaster in Indonesia. No field test yet. The parts others can reuse are in [reuse.md](reuse.md) |
| Quality of the idea | The question travels to each list, and the lists are never merged. Old and new Indonesian spellings of a name match |

Security and prompt injection: see [THREAT-MODEL.md](../THREAT-MODEL.md).
