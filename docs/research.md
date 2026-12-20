# Open Agentic Web Challenge: rules and spec summary

Checked on 2026-12-20. Re-check the pages before submitting: the spec repository changes often
(last commit read: `588a6b1`, 2026-12-19).

## Sources

- Challenge page: https://cognizant-agenticweb.devpost.com
- Official rules: https://cognizant-agenticweb.devpost.com/rules
- Spec, MVP Profile 0.3 (18 Nov 2026): https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md
- Stage 1 conformance checker: https://github.com/cognizant-ai-labs/agentic-web/tree/main/conformance
- agentify-website skill and reference runtime (Apache-2.0): https://github.com/cognizant-ai-labs/agentic-web/tree/main/skills/agentify-website
- List of agentic websites (about 198 entries on 2026-12-19): https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/agentic_websites.md

## Key facts

| Item | Value |
| --- | --- |
| Deadline | 11 Jan 2027, 11:00 EST = 16:00 UTC = 23:00 WIB |
| Judging period | 11 Jan 2027 10:00 PT to 18 Jan 2027 17:00 PT |
| Prizes | 1st 5,000 USD + 1,500 USD Otari credit; 2nd 3,000 USD + 750; 3rd 2,000 USD + 500; employee prize (credit only) |
| Participants | 7,398 registered on 2026-12-20 |
| Gallery | Not published yet |
| Language | English, or an English translation of every submission material |

## Eligibility for an individual in Indonesia

Open to individuals at or above the age of majority where they live. Excluded: residents of
places where US or local law forbids taking part or receiving a prize, "including, but not limited
to, Brazil, Quebec, Russia, Crimea, Cuba, Iran, and North Korea and any other country which is
comprehensively sanctioned by" OFAC. Indonesia is not named and is not under comprehensive OFAC
sanctions. **No blocker found.** Winners fill in tax forms (W-8BEN for non-US residents) and pay
any wire or exchange fees.

## Deliverables

1. Public URL of a working open agentic website with:
   - a public `agent-manifest.json` (CORS enabled) that lists the network(s);
   - the resolved network definition (`<network>.network.json`, Neuro SAN data model);
   - a runtime that runs the network in the browser;
   - a chat or other interface for users or agents;
   - optional: a settings panel for model and key (BYOK);
   - the network acts on the site, and may call or be called by other agentic sites.
2. Text description of features and functionality.
3. Public YouTube video under 2 minutes, project running in a browser, explained by the entrant
   in person (not AI generated), no third-party trademarks or unlicensed music.
4. One or more screenshots.
5. If Mozilla Otari is used: the Otari account email and one problem met with Otari.
6. Optional: tools built and shared with the community (counts under Potential Impact).

The project must stay publicly reachable, free, through the judging period.

## Judging

- **Stage 1, pass/fail:** the conformance checker (`conformance/check_site.mjs`) runs on every
  submitted URL. HTTPS only. File checks (manifest, CORS, network, agents, grounding,
  private-context rules, no keys in files) and a page check in headless Chrome (the page sends a
  model request carrying a published agent's instructions, a grounded tool runs, irreversible
  actions ask first, partner contact asks first, the key goes only to the router).
- **Stage 2, equal weights:** Technological Implementation, Design (complete product, not a proof
  of concept), Potential Impact (specific real problem and audience, shared tools), Quality of the
  Idea (creative, non-obvious use, understanding of the problem space). Ties break in that order.
- Judges: Babak Hodjat (Cognizant), Ramesh Raskar (MIT, Project NANDA), Risto Miikkulainen
  (UT Austin), Toto Bille (Mozilla.ai), Madisen Taylor (AI Commons). Judges may score from the
  description, images and video alone.

## Spec requirements that shape the build (MVP Profile 0.3)

- Network as declarative data; JSON form published for the browser.
- Runtime in JavaScript: validate before any model call, tool calls, delegation, bounded limits.
- Grounded capability through MCP or a registered local site action.
- Peer loading: URL = site base + network name; fetch the peer's `agent-manifest.json`, pick the
  exact name, run the peer's agents in the caller's browser on the caller's router.
- Consent before every third-party contact, naming the origin and purpose.
- BYOK key goes only to the router; never to peers, URLs or prompts.
- Private context (`sly_data`) deny-by-default across sites; allow rules name fields.
- Writes and irreversible actions show destination and arguments before running.
- Fail closed; unknown outcomes are reported as unknown and never retried.
