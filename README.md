<p align="center"><img src="sites/shared/brand/mark.svg" alt="Kabar Posko mark: an evacuee tag with a question that goes out and comes back" width="72" height="72"></p>

# Kabar Posko

Every evacuation post publishes its own small agentic page, so a family can ask all of them at once, without a central database.

[![CI](https://github.com/irham3/kabar-posko/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/irham3/kabar-posko/actions/workflows/ci.yml) [![License](https://img.shields.io/badge/license-Apache--2.0-blue)](LICENSE)

**Live:** [kabar-posko.pages.dev](https://kabar-posko.pages.dev/) · Posko [Sukamaju](https://posko-sukamaju.pages.dev/), [Al-Ikhlas](https://posko-alikhlas.pages.dev/), [Cibening](https://posko-cibening.pages.dev/) · Demo video: not recorded yet.

**Try it in one press, no key needed:** open the hub and press **Try this example**.

![The hub: one search field over a map of a flooded district with three shelters](docs/screenshots/1-hub-hero.png)

## The problem

After a flood or an earthquake in Indonesia, displaced people sleep in evacuation posts (*posko*): village halls, mosques, schools. Families look for a missing relative by walking from one posko to the next or by scrolling chat groups. Each posko already keeps a list. After the Sumatra floods of late 2025, the Indonesian Red Cross (PMI) [opened a tracing service](https://www.idntimes.com/news/indonesia/pmi-buka-layanan-pemulihan-hubungan-keluarga-untuk-korban-banjir-sumatra-00-kb4l4-kqdw2b) for people separated from their families, with a contact in each of three provinces.

Kabar Posko turns that list into an [open agentic website](https://github.com/cognizant-ai-labs/agentic-web): a public board with shortened names and board codes, plus a desk assistant. A hub asks each posko in turn, after the family agrees to the call, and puts the answers on one board.

Earlier tools such as Google Person Finder gathered the records in one store per crisis. Here the full list stays with its posko, which publishes only a shortened board on its own site. The hub stores no copy of a board, only each posko's address, desk hours and needs. Its search form reads those public boards in the family's browser, and its chat asks each posko's assistant one question. A board goes offline when its posko closes. It is a tool for posko desks and Red Cross (PMI) tracing volunteers, not a replacement for official data.

## Try it

1. Open [the hub](https://kabar-posko.pages.dev/).
2. Press **Try this example** to search for Joko Santoso, 67.
3. The school, Posko SDN 2 Cibening, answers with board code `CBN-001`, listed there as "Djoko S.". The other two have no match.
4. Press **Save this code**, or press **Write a notice** and add your phone number. The search and the notice are still there after a reload.

Then press **For shelters** at the top to see the same match from the desk, with its code filled in.

This search needs no AI key. The chat assistants do: press **Use your own AI key** on the hub, or **Set up the assistant** on a posko page, and add your own key for any OpenAI-compatible provider, or point it at a model on your own computer. The posko, the people and the needs are invented, and the pages say so.

![The answer: the school lights up on the map, with the board code CBN-001, the address and the desk hours](docs/screenshots/4-hub-results.png)

## How it works

```mermaid
sequenceDiagram
    participant F as Family
    participant H as Hub page (kabar_posko)
    participant P as Posko page (posko_cibening)
    F->>H: Joko Santoso, about 67
    H->>F: Consent card: ask this posko?
    F->>H: Yes
    H->>P: find_person(name, age) through the bridge
    P-->>H: CBN-001, Djoko S., staying
    H-->>F: Possible match. Bring the code and an ID to the desk
```

- **Hub** (`sites/hub/`): the front agent `cari_kerabat` asks each posko network once per message and records each answer. `notice_writer` drafts a notice to share; the page can write a plain one without a model. The phone number is added to the notice in the browser, so it never reaches a model or a posko.
- **Posko** (`sites/posko/`): `posko_desk` searches the board; `intake_clerk` adds pasted arrivals and records a hand-over, which asks for confirmation first.
- **Bridge** (`sites/posko/bridge/`): shares `get_posko_state` with any site and `find_person` only with the hub origins in the config.
- **Name matching** (`sites/shared/js/name-key.js`): old and new Indonesian spellings share one key (Djoko and Joko, Sitti and Siti, Moehammad and Muhammad). Titles such as Bu or Pak are ignored.

## What each side can see

| | At the posko desk | On the public board | Sent by a family search |
| --- | --- | --- | --- |
| Full name | yes | no, shortened | the name the family typed |
| Exact age | yes | no, a range | the approximate age the family typed |
| Family phone number | no | no | no |
| Name hash | yes | yes, salted with a public salt | no |

The optional assistants send your chat to the AI provider you choose. On a posko site that includes full names in a list of arrivals pasted into the chat. The arrivals form does the same job without a model and keeps the list in the browser.

## Challenge requirements

| Requirement or criterion | Where it is met |
| --- | --- |
| Public `agent-manifest.json` with CORS | [Hub manifest](https://kabar-posko.pages.dev/agent-manifest.json) and one per posko |
| Resolved network definition | [kabar_posko.network.json](https://kabar-posko.pages.dev/kabar_posko.network.json) |
| Runtime in the browser, chat, own-key settings | The assistant on every page, running the reference runtime |
| Calls other agentic sites, with consent | The hub asks the three posko networks |
| Both roles in one demo | **For shelters** on the hub opens the desk; "View as" on a posko page switches between a family and a volunteer |
| The visitor's key goes only to the AI provider | [Recorded traffic](docs/submission.md#where-the-key-goes) |
| Irreversible actions ask first | Hand-over dialog, [screenshot](docs/screenshots/6-handover-dialog.png) |
| Technological implementation | Four origins, a bridge with per-caller rules, tests in `tests/` and `proxy/tests/`, and [prompt-injection results](THREAT-MODEL.md#prompt-injection) |
| Design | Each question travels over the map to a shelter, and the answer appears on its pin. The posko pages stand in a live 3D village. Both work on a phone and without motion |
| Potential impact | Families and posko volunteers after a disaster in Indonesia, and [parts others can reuse](docs/reuse.md). No field test yet |
| Quality of the idea | A query travels to the data instead of the data travelling to a registry |
| Demo video | Not recorded yet |

Each requirement with its evidence is in [docs/submission.md](docs/submission.md).

## Real and simulated

| Part | Status |
| --- | --- |
| Agent runtime, partner calls, consent cards, bridge | Real: the reference runtime, unchanged, in `vendor/agentify-website/runtime/` |
| Board search, name matching, hand-over rules | Real code with tests |
| Model calls | Real, with the visitor's own key. [Tried with a small local model](docs/submission.md#runs-with-a-real-model), not yet with Otari. The capped proxy in `proxy/` is not deployed |
| Posko lists, people, the map and the village | Invented demo data |
| Publishing a new list | Manual: a volunteer downloads `posko-data.json` and replaces the file |

## Run it

Needs Node.js 22 or later.

```bash
git clone https://github.com/irham3/kabar-posko && cd kabar-posko
npm ci && npm run build
npm run serve
```

The hub is at http://127.0.0.1:8080/, the posko at `localhost:8081`, `localhost:8082` and `localhost:8083`. `npm test` and `npm run lint` check the code.

To add a posko, copy `data/posko/sukamaju.json`, edit it and add it to `config/sites.local.json` or `config/sites.prod.json`. The build writes a static site for it; full names and exact ages never leave the build.

## Limits

- It needs an internet connection at the posko and for the family. It does not help while the network is down.
- Anyone can read the public board, and someone with a list of names could test them against its hashes, children's names included.
- Two desks on two laptops do not see each other's drafts.
- The runtime allows four partner calls per message, so one message asks at most four posko.
- A match is a lead, not an identification.

More in [THREAT-MODEL.md](THREAT-MODEL.md) and [SECURITY.md](SECURITY.md). How to give another posko a site is in [docs/reuse.md](docs/reuse.md). Design sources are in [docs/design-references.md](docs/design-references.md).

## What comes next

1. Run the chat on larger models, starting with Otari's default. So far it has run on one very small local model, which missed the board code in one of six searches.
2. Try it with a volunteer at a real posko desk. No one has used it in the field yet.
3. Let a posko publish its next list from the page. Today a volunteer downloads a file and replaces it on the site.

## License

Apache 2.0, see [LICENSE](LICENSE). Third-party parts and fonts are listed in [NOTICE](NOTICE).
