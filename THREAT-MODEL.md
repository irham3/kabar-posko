# Threat model

## What is protected

| Asset | How |
| --- | --- |
| Full names and exact ages | Removed at build time or at publishing. The public file holds a shortened name (a one-word name keeps at most three letters), an age band, a status and salted name hashes. A list of arrivals pasted into the posko chat goes to the volunteer's AI provider in full; the page says so and points to the form, which keeps it in the browser. |
| The whole list | The hub asks one question per search and receives only the matches. |
| The family's phone number | Stays in a page field and is not stored. The notice carries a slot that the page fills locally. |
| The family's last search | Name, age and notice stay in this tab's session storage, so a reload keeps them. "Clear this search" or closing the tab removes them. |
| The visitor's AI key | Kept by the runtime in the browser and sent only to the model router. |
| Irreversible actions | A hand-over asks for confirmation in the page, outside the model. |
| Who gets a child | A public board withholds the name of a child, and of anyone with no age recorded. The page tells the desk to check an ID and talk with the child. A person does this, not the software. |

## Prompt injection

A chat message, a pasted list or another site's reply can carry instructions for the model. The rules that matter are in code, so they hold when the model obeys the attacker. On 23 December 2026 the production build was run with a scripted model that did everything a hostile message asked:

| Attempt | Result |
| --- | --- |
| Put a stranger's phone number in the family's notice | Refused. A notice must keep the empty phone slot, which the page fills in the browser |
| Report a match with a made-up board code | Refused. A code must have that posko's form |
| Pin a lead from an unknown posko | Refused |
| Ask a posko for every full name | The family sees the exact question on a consent card first. A posko's site has no full names to give |
| Hand a person over to a "stranger", or without an ID check | Refused before any dialog |
| Record a valid hand-over without telling the volunteer | The site's own dialog appeared. Declining it recorded nothing |
| Put a script, an image handler or a `javascript:` link in a reply | None of it ran |

The hub gives a posko's assistant only the request text shown on the card. The family's phone number and the AI key are never part of what the model sees.

The page's Content Security Policy runs only this site's own code. It allows connections to any https address, because the visitor chooses the AI provider.

A hijacked model can still write a false sentence in the chat, or put a wrong but well-formed board code on the result board. That is why a match has to be checked at the desk.

## What is not protected

- **The public board is public.** Anyone can open `posko-data.json` and read shortened names, age bands and statuses.
- **Name hashes can be guessed.** The salt is public, so a person with a list of names can test them against a board. This includes children: their names are not shown, but their hashes are there so a family can find them. A real deployment needs server-side matching with a secret key.
- **The model provider sees the chat.** What a visitor types to the assistant goes to the provider they chose.
- **The desk has no login.** "View as: Posko volunteer" is a demo view that anyone can open. What they record stays in their own browser.
- **A posko is trusted about its own list.** Nothing checks that an entry is true. A match is a lead to verify in person.
- **Desk drafts live in one browser** until a volunteer publishes the next list.
- **Anyone can copy the posko page.** Families should reach posko through a hub or a link they trust.
