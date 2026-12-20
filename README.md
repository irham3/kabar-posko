# Kabar Posko

Kabar Posko lets every evacuation post publish its own small agentic page, so a family can ask all of them at once, without a central database.

<!-- GIF placeholder: docs/media/demo.gif is recorded after the owner deploys. -->

After a flood or an earthquake in Indonesia, displaced people sleep in dozens of posko (evacuation posts): village halls, mosques, schools. Families look for a missing relative by walking from one posko to the next or by scrolling WhatsApp groups. Each posko already keeps a handwritten or typed list. Kabar Posko turns that list into an [open agentic website](https://github.com/cognizant-ai-labs/agentic-web): a public board with shortened names and board codes, plus a desk assistant. A hub site asks every posko's assistant in turn, after the family agrees to each call, and puts the answers on one board.

**Why not a central registry?** Earlier tools such as Google Person Finder gathered every record in one store per crisis. Here each posko's list stays on that posko's site and answers one question at a time: the hub only ever receives answers to a family's query, never the list, and the list goes offline when the posko closes. It is a tool for posko desks and Red Cross (PMI) tracing volunteers, not a replacement for official BNPB data.

- **Live demo:** not deployed yet. The links go here once the four sites are online.
- **Entry:** Open Agentic Web Challenge, built on the reference runtime from `cognizant-ai-labs/agentic-web` (spec 0.3).

## Try it locally (under 5 minutes)

Needs Node.js 22 or later.

```bash
git clone <this repository> kabar-posko
cd kabar-posko
npm ci
npm run build
npm run serve
```

Then open:

| Site | Address |
| --- | --- |
| Hub (families search here) | http://127.0.0.1:8080/ |
| Posko Balai Desa Sukamaju | http://localhost:8081/ |
| Posko Masjid Al-Ikhlas Pasirjaya | http://localhost:8082/ |
| Posko SDN 2 Cibening | http://[::1]:8083/ |

The four sites run on four origins, so every partner call in the demo crosses origins the way it would online. On the hub, type `Joko Santoso` and `67`, then **Search every posko**: Posko SDN 2 Cibening answers with board code `CBN-001`, listed there as "Djoko S.". That search needs no AI key. The assistants need one: open **AI model settings** under the chat and add a key for any OpenAI-compatible provider, or deploy the capped proxy in `proxy/`.

The posko, the people and the needs are fictional, and each page says so.

## Publish a posko

A posko is one JSON file. Copy `data/posko/sukamaju.json`, change it, and add the posko to `config/sites.local.json` (or `sites.prod.json`):

```json
{
  "id": "harapan",
  "code": "HRP",
  "name": "Posko Gereja Harapan",
  "area": "Kecamatan Cimanglid",
  "address": "Jl. Melati 4",
  "deskHours": "07.00 to 21.00 WIB",
  "updated": "2026-12-20T08:00:00+07:00",
  "needs": [{ "item": "Blankets", "level": "urgent" }],
  "residents": [{ "name": "Siti Rahmawati", "age": 34, "status": "staying", "since": "2026-12-18" }]
}
```

`npm run build` writes `dist/harapan/`, a static site you can host anywhere that serves the `_headers` file (Cloudflare Pages does). Full names and exact ages never leave the build: the published `posko-data.json` holds a shortened name, an age range and salted name hashes. Volunteers add arrivals and record hand-overs on the posko page; those stay in that browser until a volunteer downloads the next list and replaces the file.

## How it works

```
family ─▶ hub (kabar_posko network)
            ├─ website_* actions: result board, leads, notice
            ├─ posko_sukamaju ─▶ http://localhost:8081/posko_sukamaju ─▶ bridge: find_person
            ├─ posko_alikhlas ─▶ ...
            └─ posko_cibening ─▶ ...
```

- **Hub** (`sites/hub/`): front agent `cari_kerabat` asks each posko network once per message, records each answer with `website_record_result`, and hands notices to `notice_writer`. The family's phone number stays in a page field; the notice holds a slot the page fills in that browser, so the number never reaches a model or a posko.
- **Posko** (`sites/posko/`): front agent `posko_desk` searches the board; `intake_clerk` adds pasted arrivals and records a hand-over. Recording a hand-over is irreversible, so the browser shows its own confirmation dialog first. A child, or anyone with no recorded age, may be collected only by a parent, guardian or officer, after an ID check at the desk.
- **Bridge** (`sites/posko/bridge/`): shares `get_posko_state` with any site and `find_person` only with the hub origins in the config.
- **Name matching** (`sites/shared/js/name-key.js`): old and new Indonesian spellings share one key (Djoko and Joko, Sitti and Siti, Moehammad and Muhammad), and titles such as Bu or Pak are ignored.
- **Proxy** (`proxy/`): an optional Cloudflare Worker the hub can name as its publisher-funded router, with a hard daily token cap, a per-visitor cap, one allowed model and no visitor keys.

## Real vs mock

| Part | Status |
| --- | --- |
| Agent runtime, partner calls, consent cards, bridge | Real: the reference runtime, unchanged, in `vendor/agentify-website/runtime/` |
| Model calls | Real: the visitor's key, or the capped proxy once the owner deploys it |
| Posko lists and people | Fictional demo data, labelled on every page |
| Board search, name matching, hand-over rules | Real code, tested in `tests/` |
| Publishing a new list | Manual: download `posko-data.json` and replace the file |

## Limits

- The board hashes are salted but the salt is public, so someone with a list of names could test them. A real deployment should match names on a server with a secret key.
- Desk work (new arrivals, hand-overs) lives in one browser until a volunteer publishes the next list. Two desks on two laptops do not see each other's drafts.
- The runtime allows four partner calls per message, so one family message asks at most four posko. More posko need another message or a regional hub.
- A match is a lead, not an identification. The site never confirms who someone is.

## Development

```bash
npm run lint      # ESLint
npm test          # builds, then runs the unit tests
npm run build     # writes dist/ and fails on any network warning
```

The official conformance check, run from a checkout of `cognizant-ai-labs/agentic-web` while `npm run serve` is running, passes for the hub and a posko:

```bash
node conformance/check_site.mjs http://127.0.0.1:8080/ --local-site --scripted-only
```

Deployment and the owner's account steps are in [docs/deploy.md](docs/deploy.md).

## Licence

Apache 2.0, see [LICENSE](LICENSE). Third-party parts and fonts are listed in [NOTICE](NOTICE).
