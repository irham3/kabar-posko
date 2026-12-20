# Competition scan: Kabar Posko

Checked on 2026-12-20. Builds on `research.md` and `idea-decision.md`; facts already there are not repeated.
Every claim is labelled **observed** (seen on the cited page) or **inferred** (my reading).

## 1. Live competitors

### 1a. Devpost gallery for this challenge

- **Observed:** https://cognizant-agenticweb.devpost.com/project-gallery shows "The hackathon managers
  haven't published this gallery yet". No submissions can be read before the deadline.
- **Observed:** the challenge page metadata tags it "Machine Learning/AI", "Web" and "Social Good"
  (same URL, JSON-LD keywords).
- **Inferred:** the "Social Good" tag means humanitarian entries are expected, so a disaster theme alone
  will not stand out; the specific mechanism has to.

### 1b. Published agentic websites (cognizant-ai-labs/agentic-web)

Source: https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/agentic_websites.md
(198 rows on 2026-12-20, last change to the file `94ef63d`, 2026-12-19).

Keyword scan (disaster, evacuation, missing, family, refugee, humanitarian, emergency, shelter, flood,
posko, crisis, rescue, tracing, reunite, registry, person). **Observed** hits that touch the theme:

| Site | What it does (observed, from its list row) | Overlap with Kabar Posko (inferred) |
| --- | --- | --- |
| [Second Helping](https://second-helping-delta.vercel.app/) | Routes surplus food from shops to food banks, shelters and community fridges "with no platform in the middle". Each shop keeps its own site, agent and feed; a coordinator asks each shop's agent after a consent card; three demo shops on three origins. | **Closest in architecture.** Same pattern: many small independent sites, one hub that fans out with consent cards, humanitarian framing. Different object (food, not people) and no privacy problem of the same weight. |
| [Overlap](https://overlap-ana.vercel.app/) | Each person's page answers other agents only yes or no for exact times, within limits its server enforces. | Same privacy idea (answer a narrow question, reveal nothing else). Calendar domain, not disaster. |
| [QuakeShield Desk](https://ngominhtam1998.github.io/quakeshield-desk/) | Multi-hazard readiness desk: USGS quakes, GloFAS floods, smoke AQI, NOAA alerts; deny-by-default private data. | Disaster theme, but hazard information for one person. No people search. |
| [FloodVeya](https://floodveya-agentic-desk.vercel.app/) | "Read-only synthetic disaster-exercise intelligence", route comparisons, consent-gated review on a second origin. | Disaster theme, synthetic drills only. No people. |
| [Harborlight Library / Repair Café](https://harborlight-2nu.pages.dev/) | Two community sites on two origins calling each other. | Community multi-origin demo; not disaster. |

- **Observed:** no row mentions missing persons, family tracing, evacuees, refugees or reunification.
- **Observed:** Indonesian entries exist but none in disaster response: BacaJelas (reading), Kasirku
  (shop), DramaDesk (scripts), Trido (classroom), plus Pinjam Aman and Cek Izin Pindar noted in
  `idea-decision.md`.
- **Observed:** 17 open PRs and 35 issues (all states) in the repo; none mention disaster, evacuation,
  missing persons, refugees or shelters (`gh pr list`, `gh issue list`, 2026-12-20). Of 217 closed PRs the
  only hit is #244, the FloodVeya rename
  (https://github.com/cognizant-ai-labs/agentic-web/pull/244).
- **Inferred:** listing is optional, so unlisted entries may exist. The real field is hidden until the
  gallery opens.

### 1c. Similar tools outside the challenge

| Tool | Status and model | Source | Label |
| --- | --- | --- | --- |
| Google Person Finder | Landing page still served at google.org/personfinder. One central repository per crisis; records carry an expiry date and Google takes the repository down "several months after a crisis has subsided". | https://google.org/personfinder/ , https://support.google.com/personfinder/?hl=en | observed |
| Google Person Finder code | GitHub repo is archived; last push 2024-07-15. Built on PFIF (People Finder Interchange Format) with import, export and Atom feeds. | https://github.com/google/personfinder | observed |
| Person Finder in practice | Over 600,000 names tracked; used in Haiti 2010, Tohoku 2011, Boston 2013. | https://en.wikipedia.org/wiki/Google_Person_Finder | observed |
| Person Finder caution | Google Crisis Response once did not launch Person Finder for the European refugee situation "due to concern for safety of the displaced". | search result for @GoogleCR, linked from firecrawl search; tweet not opened | observed (snippet only) |
| PMI Restoring Family Links (Sumatra floods) | PMI opened RFL for Aceh, North Sumatra, West Sumatra on 1 Dec 2025: "Saya Selamat" (report yourself safe) and "Saya Mencari" (search). Channels are phone numbers per province plus volunteers recording reports at evacuation sites. Open for two weeks. | https://www.idntimes.com/news/indonesia/pmi-buka-layanan-pemulihan-hubungan-keluarga-untuk-korban-banjir-sumatra-00-kb4l4-kqdw2b | observed |
| PMI RFL history | PMI reunited 69 families after the 2006 Yogyakarta quake. | https://reliefweb.int/report/indonesia/indonesia-pmi-reunited-separate-family-after-jogyas-quake | observed (title and snippet) |
| ICRC Family Links | Central site with an online tracing form, local office directory and "3 steps to start a search"; current emergencies listed are Iraq and Russia-Ukraine, not Indonesia. | https://familylinks.icrc.org/ | observed |
| ICRC Trace the Face | Online photo database of missing migrants (about 2,200 photos at the 2016 report). | https://www.icmp.int/wp-content/uploads/2017/11/Inter-Agency-Report-The-Hague-9-Dec-2016.pdf | observed (snippet) |
| ICRC data protection | Family Links network has written data-protection principles for staff. | https://missingpersons.icrc.org/library/data-protection-key-principles-personnel-family-links-network | observed (title) |
| REFUNITE | Refugee family reconnection platform; "hundreds of families are reconnected" monthly per its site. | https://refunite.org/organisation-s-refugees-consortium-of-kenya/attachment/339/ | observed (snippet) |
| BNPB disaggregated evacuee data | Juklak No. 9/2023 on managing disaggregated evacuee data says BNPB prepares the data-collection app (forms and dashboard). | https://data.bnpb.go.id/dataset/f66eccf5-801a-4a11-a202-6d386357cc8c/resource/da6468f1-fc53-4c3c-9480-9c1afdd503f1/download/juklak-no-9-tahun-2023-tentang-pengelolaan-data-informasi-pengungsi-terpilah.pdf | observed (snippet) |
| UNFPA on evacuee data | Learning paper says evacuee data is the responsibility of BNPB and BPBD under Perka BNPB 1/2023 (Satu Data Bencana). | https://indonesia.unfpa.org/sites/default/files/pub-pdf/2025-11/Pembelajaran%20dan%20Praktik%20Baik_%20Pengelolaan%20Data%20dan%20Informasi%20Pengungsi%20Terpilah.pdf | observed (snippet) |
| BNPB shelter staff app | BNPB trained shelter (barak) staff on an Android app for evacuee handling, 2017. | https://bpbd.slemankab.go.id/bnpb-mengenalkan-aplikasi-berbasis-android-untuk-petugas-barak-pengungsian/ | observed |
| District posko systems | Manggarai Barat runs a "Sistem Informasi Posko Bencana" as the district data centre for posko staff. | https://poskobencana.manggaraibaratkab.go.id/panduan/manual-book-posko-bencana.pdf?v=2026-11-16 | observed (snippet) |
| Academic posko apps | UGM evacuee information app; Petra Android posko app for donors and posko staff. | https://ugm.ac.id/id/berita/16242-ugm-luncurkan-aplikasi-informasi-pengungsi-korban-bencana/ , https://publication.petra.ac.id/index.php/teknik-informatika/article/download/3154/2843 | observed (snippets) |
| PetaBencana.id | Crowd-reported disaster map, integrated with BNPB and BMKG. Hazard map, not people. | https://info.petabencana.id/about-petabencana-id-2-1 | observed (snippet) |
| Facebook Safety Check | Permanent feature since 2017; users mark themselves safe. Needs the person's own account and signal. | https://www.fastcompany.com/40456867/facebooks-safety-check-will-now-be-a-permanent-feature-on-its-app | observed (snippet) |

**Inferred reading of 1c:**
- Every existing tool is central (Google, ICRC, PMI phone desk, BNPB dashboard, district server) or
  depends on the missing person's own phone (Safety Check). None lets each posko publish and answer for
  itself.
- The Indonesian gap is real: in the Sumatra floods PMI ran tracing through provincial phone numbers for
  two weeks. That is the workflow Kabar Posko would sit beside, not replace.
- BNPB's own direction is central (Satu Data Bencana). Kabar Posko must not read as "against BNPB data";
  it should read as the layer that works before data reaches the centre, or when the network is cut.

## 2. Prior-year research

### What won comparable events

| Event | Winner and what it did | Why it won | Source | Label |
| --- | --- | --- | --- | --- |
| Call for Code 2018 (IBM) | Project OWL: emergency communications after Hurricane Maria | First Call for Code winner; post-disaster comms when networks fail | https://www.linkedin.com/posts/omerarad_projectowl-ibm-callforcode-activity-7528110017095561216-Ll1z | observed (snippet); "why" inferred |
| Call for Code 2019 | Prometeo: real-time health monitoring for firefighters; team of a nurse, a firefighter and three developers; 200,000 USD | Born from a field gap seen by practitioners on the team | https://thenextweb.com/news/ibm-announces-2019-call-for-code-grand-prize-winner | observed |
| Cognizant Neuro AI Multi-Agent Accelerator Hackathon (internal, 1,650+ associates, Neuro SAN) | Top 10 teams named on the page | Reviewed on innovation, business value and technical execution | https://www.cognizant.com/us/en/ai-lab/blog/multi-agent-ai-hackathon-recap | observed (criteria); winners' names not extracted |
| Open Agentic Web Challenge 2026 | First edition, no past winners | n/a | https://www.cognizant.com/us/en/ai-lab/blog/open-agentic-web-challenge | observed |

**Inferred patterns from these winners:**
- Practitioner credibility wins disaster challenges (Prometeo had a firefighter and a nurse). Kabar Posko
  should name the real posko roles and quote the PMI RFL workflow.
- Winners solve one narrow, physical moment (a firefighter's vitals, a cut network), not "disaster
  management" in general.
- Working in degraded conditions is a recurring theme (Project OWL). An offline or low-signal story for
  posko pages would fit the pattern.

### Has decentralized family tracing across shelters already won or shipped?

- **Observed:** PFIF exists as an interchange format, and Person Finder supported import and export
  between repositories (GitHub README above). That is the nearest precedent to federated tracing.
- **Inferred:** PFIF was a sync format into a central store, not a live query of each shelter's own
  page. I found no shipped tool or hackathon winner where each shelter answers searches itself.
- **Not found:** Devpost searches for missing-person, family-reunification and shelter projects returned
  only generic gallery pages, no matching winner. This is absence of evidence, not proof.

## 3. Verdict

**Nothing found is too close.** No listed agentic site, open PR or issue does family tracing. Outside
the challenge, every tracing tool is central.

The nearest risks are:

1. **Second Helping** uses the same hub-and-many-origins pattern for a humanitarian case. A judge who saw
   it first may read Kabar Posko as "the same pattern, different data". (inferred)
2. **Person Finder's history** is the obvious judge question: "Google tried this." (inferred)
3. **Privacy of displaced people** is the known objection; Google itself held back Person Finder for
   refugees on safety grounds. (observed snippet, see 1c)

### What to stress in positioning

- **Why per-posko pages matter, in one line:** each posko already keeps its own handwritten or WhatsApp
  list; Kabar Posko lets that list answer a search without being copied to any central server, and the
  list can be taken down the day the posko closes. Contrast with Person Finder's central repository and
  PMI's two-week phone desk. (inferred)
- **Privacy as the design, not a feature:** masked board, yes or no plus desk hours as the only answer,
  child records never matched remotely, hand-over only at the desk after an ID check. Cite the ICRC
  data-protection principles and the Person Finder refugee decision as the reason. This also
  separates Kabar Posko from Second Helping, where the data is not sensitive. (inferred)
- **Fits the existing workflow:** frame it as a tool for PMI RFL volunteers and posko desks, matching
  "Saya Selamat" and "Saya Mencari", and compatible with BNPB's disaggregated evacuee forms (fields can
  be exported to Satu Data Bencana later). Avoid any "replaces BNPB" wording. (inferred)
- **Indonesian name matching in code:** old and new spelling, Muhammad and Siti variants, done by
  deterministic code rather than the model. No other entry or tool found does this. (inferred)

### Optional scope changes worth considering

- Add a PFIF export (or PFIF-shaped JSON) from each posko page. It costs little, answers the
  "Google tried this" question with "and we speak its format", and counts as a shared tool under
  Potential Impact. (inferred)
- Add a "Saya Selamat" path: a survivor at a posko can mark themselves found, so the search works from
  both sides as PMI's service does. (inferred)
- In the description, cite Second Helping by name only if asked; otherwise state the difference plainly:
  the hub never receives the list, only per-query answers. (inferred)
