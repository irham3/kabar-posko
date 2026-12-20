# Devpost submission draft

Draft for the owner to check, edit and paste. Links marked TODO are filled in after deploying.

## One sentence (use word for word everywhere)

Kabar Posko lets every evacuation post publish its own small agentic page, so a family can ask all of them at once, without a central database.

## Tagline

Find a missing relative across every evacuation post, without a central list of people.

## Description

### The problem

After a disaster in Indonesia, displaced people stay in dozens of posko: village halls, mosques, schools. Families look for a missing relative by walking from one posko to the next or by scrolling WhatsApp groups. A central registry rarely exists in the first days, and when one does, it holds a list of vulnerable people in one place. Before recording, re-check this figure and its source: BNPB counted 378,164 people displaced by the Sumatra floods on 31 Dec 2025 (reported by Kompas TV).

### Why not one central list

Person-finder tools so far keep one central store per crisis (Google Person Finder) or run through hotlines and volunteers (PMI's Restoring Family Links after the Sumatra floods). Kabar Posko keeps each posko's list on that posko's own site. The hub only receives answers to a family's question, never the list, and a posko's list goes offline when the posko closes. It supports posko desks and PMI tracing volunteers; it does not replace BNPB's official evacuee data.

### What it does

Each posko publishes a small agentic website from one JSON file: a public board with shortened names, age ranges and board codes, desk hours, what the posko needs, and a desk assistant. The Kabar Posko hub is a separate site. A family types a name in any spelling. The hub's agent asks each posko's agent in turn, and the family agrees to every call on a consent card that shows the question. Answers land on one result board with the board code to bring to the desk. The hub can also write a missing-person notice in Indonesian and English; the family's phone number is filled in by the page in their browser and never goes to a model or a posko.

Volunteers use the same posko page: paste the WhatsApp list of new arrivals and the clerk agent adds them to the board draft; record a hand-over after a confirmation dialog. A child, or anyone with no recorded age, may be collected only by a parent, guardian or officer after an ID check at the desk.

### How it uses the open agentic web

- Four sites on four origins, each with its own agent network, manifest and bridge.
- The hub calls each posko's network by URL as a partner tool; each call needs the visitor's consent.
- Each posko's bridge shares its public state with any site and board searches only with the hub's origin.
- Site actions are typed and grounded: reads, writes, and one irreversible action with the site's own confirmation.
- Indonesian name matching in code: old and new spellings (Djoko and Joko, Sitti and Siti) share one key.
- Built on the reference runtime for MVP Profile 0.3; the official conformance check passes for the hub and a posko.

### Limits (stated plainly)

- The demo posko and people are fictional.
- Board hashes are salted with a public salt, so a list of names could be tested against them. A real deployment should match names on a server with a secret key.
- Desk drafts live in one browser until a volunteer publishes the next list.
- One family message reaches at most four posko, the runtime's partner limit.

### Otari (required fields, owner fills in)

Kabar Posko uses Mozilla Otari: it is the default model route in every site's manifest (`byok_router`), and the optional capped proxy in `proxy/`, not deployed, forwards to it. The form needs:

- Otari account email: TODO (owner).
- One or two sentences on a problem met with Otari: TODO. Write it from real use while testing the deployed sites; do not invent one.

### Built with

JavaScript, HTML, CSS, the agentify-website reference runtime, Mozilla Otari, Cloudflare Pages, Cloudflare Workers (optional capped proxy), GSAP, Motion, Lenis.

### Links

- Hub: TODO
- Posko sites: TODO (three)
- Source: TODO (public GitHub repository)
- Video: TODO (YouTube)

## Screenshots to take (after deploying)

1. Hub result board after searching "Joko Santoso, 67": Cibening shows CBN-001, the others show no match.
2. A consent card in the hub chat naming the posko and the question.
3. A child match with the hand-over rule.
4. Posko page board with the tag codes and the needs list.
5. The hand-over confirmation dialog on a posko page.
6. The notice panel with the phone number filled in.
7. Conformance checker PASS output.

## Video script (target 1:50, own voice, no music)

| Time | Picture | Say |
| --- | --- | --- |
| 0:00 | The hub result board, with the displacement figure and its source on screen | After the 2025 Sumatra floods, families searched evacuation posts one by one. |
| 0:10 | Hub page, top | Kabar Posko lets every evacuation post publish its own small agentic page, so a family can ask all of them at once, without a central database. |
| 0:22 | Type "Joko Santoso, about 67" in the chat; consent cards appear | The hub asks each posko's own assistant. I agree to each call, and the card shows exactly what it sends: a name and an age, nothing about me. |
| 0:50 | Result board fills in; zoom on CBN-001, "Djoko S." | The board spelled him Djoko. Old spellings match. I get a board code to bring to the desk, never a full name or an address. |
| 1:05 | A child match with the hand-over rule | Children are handed over only at the desk, to a parent, guardian or officer, after an ID check. |
| 1:15 | Posko page as a volunteer: paste a WhatsApp list, then record a hand-over; the dialog | Volunteers paste their list, and anything that cannot be undone asks first. |
| 1:35 | agent-manifest.json, then the conformance check passing | Four sites, four origins, built on the open agentic web reference runtime. The kit is open source. |
| 1:45 | Name and the one sentence over the result board | One limit: the demo lists are fictional and a public board can be guessed at. Kabar Posko. |
