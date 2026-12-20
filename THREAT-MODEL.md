# Threat model

## What is protected

| Asset | How |
| --- | --- |
| Full names and exact ages | Removed at build time or at publishing. The public file holds a shortened name (a one-word name keeps at most three letters), an age band, a status and salted name hashes. |
| The whole list | The hub asks one question per search and receives only the matches. |
| The family's phone number | Stays in a page field. The notice carries a slot that the page fills locally. |
| The visitor's AI key | Kept by the runtime in the browser and sent only to the model router. |
| Irreversible actions | A hand-over asks for confirmation in the page, outside the model. |
| Who gets a child | The page tells the desk to check an ID and talk with the child. A person does this, not the software. |

## What is not protected

- **The public board is public.** Anyone can open `posko-data.json` and read shortened names, age bands and statuses.
- **Name hashes can be guessed.** The salt is public, so a person with a list of names can test them against a board. A real deployment needs server-side matching with a secret key.
- **The model provider sees the chat.** What a visitor types to the assistant goes to the provider they chose.
- **A posko is trusted about its own list.** Nothing checks that an entry is true. A match is a lead to verify in person.
- **Desk drafts live in one browser** until a volunteer publishes the next list.
- **Anyone can copy the posko page.** Families should reach posko through a hub or a link they trust.
