# Deploying Kabar Posko

Every step here is the owner's. Nothing in the repository deploys, pushes or spends money by itself.

## 1. Four static sites

1. Create four Cloudflare Pages projects with the names in `config/sites.prod.json` (`kabar-posko`, `posko-sukamaju`, `posko-alikhlas`, `posko-cibening`), or change the origins there to the names you get.
2. Run `npm run build:prod`. The build stops while the proxy URL in that file still says `REPLACE`; either deploy the proxy first (step 2) or set `publisher_funded` to `false` and the `base_url` to `https://api.otari.ai/api/v1`.
3. Upload each folder: `dist/hub` to `kabar-posko`, `dist/sukamaju` to `posko-sukamaju`, and so on. Pages reads each `_headers` file, which sets the CORS and sandbox-worker headers the runtime needs.
4. Check each site with the conformance checker from a checkout of `cognizant-ai-labs/agentic-web`:
   `node conformance/check_site.mjs https://kabar-posko.pages.dev/`

## 2. The capped proxy (optional)

The proxy spends the owner's money on every hub chat. Its caps are in `proxy/wrangler.toml`.

1. Open a Mozilla Otari account (the upstream already set in `wrangler.toml`) and create a key with its own spending limit. Note the account email for the Devpost form.
2. In `proxy/`, run `npx wrangler deploy`, then `npx wrangler secret put UPSTREAM_KEY` and paste the key when wrangler asks. Never put the key in a file.
3. Put the Worker URL plus `/v1` in `config/sites.prod.json` as `llmRouter.base_url`, rebuild and redeploy the hub.
4. Lower `DAILY_TOKEN_CAP` to whatever a day of judging should cost at most. Once the cap is spent, visitors see a message asking for their own key.

## 3. Owner checklist for the challenge

- Register on Devpost (done 20 Dec 2026).
- Test the hub chat through Otari and write down one real problem met with it, for the Devpost form.
- Create the public GitHub repository and push `feat/kabar-posko` through an issue and pull request.
- Deploy the four sites and, if wanted, the proxy.
- Record the demo video in your own voice from `docs/submission.md`, upload it to YouTube.
- Submit on Devpost by 10 Jan 2027 (deadline 11 Jan 2027, 23:00 WIB).
- Keep the sites online until judging ends on 18 Jan 2027.
- After submitting, open a pull request adding the hub to the list of agentic websites.
