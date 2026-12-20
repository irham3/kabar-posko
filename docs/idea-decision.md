# Idea decision

Date: 2026-12-20. Audience, problem and constraints first, then candidates.

- **Deadline and budget:** 11 Jan 2027 16:00 UTC, one developer, no paid services required.
- **Mandatory:** conforming open agentic website (see `research.md`).
- **Field:** about 198 published agentic sites on 2026-12-19. Crowded themes: trust and
  verification of agent sites (Agent Atlas, TrustDesk, Gatehouse, Rayo, Pinned, AgentGuard and
  more), procurement and sealed bids, scam and message checks (Ask the Sender, Nijama, Pinjam
  Aman, Cek Izin Pindar), recalls, travel and shop demos.

## Candidates

| Candidate | Problem evidence | Competitors and gaps | Disqualifying test | Criteria fit | Decision |
| --- | --- | --- | --- | --- | --- |
| **Kabar Posko**: families search every evacuation post (posko) for a missing relative; each posko publishes its own agentic page | BNPB: 378,164 people displaced by the Sumatra floods on 31 Dec 2025 (Kompas TV); 521 people still missing at one report (Kompas TV). Families today walk from posko to posko or scroll WhatsApp groups. Google Person Finder kept one central store and expired records months after each crisis (Google support page). | No family-tracing site in the list. FloodVeya and FairRelay cover supplies and synthetic disaster drills, not people. | Can a peer network answer a name search across origins within the runtime's limit of 4 partner calls per message? Shown in the local demo with 3 posko sites. | Idea: no central registry is the spec's own premise and the crisis case where it matters most. Impact: named audience (families, posko volunteers), plus a reusable Posko Kit. Tech: peer loading, consent per origin, bridge reads with caller allow-lists, irreversible hand-over with confirmation, Indonesian name matching in code. Design: two real user roles. | **Advance** |
| Posyandu growth companion (child growth book for mothers) | Real need, Indonesian specific | Single site; peers add little | Little use of the peer protocol | Weak on Tech and Idea | Drop |
| Halal status check across certifier sites | Real need | Data access and CORS unclear; certifier sites are not agentic | Data source access | Risky in 3 weeks | Drop |
| Self-reshaping government regulation page (non-chat agent) | Spec section 7 invites non-chat agents | Retrofit, Agentify Wizard nearby | Stage 1 needs a message box or start button | Gimmick risk on Impact | Drop |
| Agentify the owner's Xenkio tools | Existing code | Generic utilities | Impact story is thin | Weak on Impact | Drop |

Win probability is not estimated: the field size is known, the scoring is not.

## What the demo must show (three states)

1. Start: a daughter does not know which of three posko took in her mother and her nephew.
2. Decision: the hub assistant prepares spelling variants (Indonesian old and new spelling,
   Muhammad and Siti variants), asks each posko after a consent card per origin.
3. Result: one posko reports a likely match with a board code and desk hours; another holds the
   child under child-protection rules (hand-over only at the desk after an ID check); the third
   has no match. The posko volunteer records the hand-over, which asks first.

## Risks to test

- Small models may skip partner calls or merge results wrongly. Test with the default Otari model
  and one larger model.
- Public posko lists can be enumerated. The kit publishes masked names and keys only and says so.
