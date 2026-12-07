# Linh Tê AI — Cloudflare setup

## Architecture
- Cloudflare Worker serves the web app and API.
- Workers AI runs inference through the `AI` binding.
- D1 stores accounts, sessions, star balances, ledger entries, referrals, tasks and reward claims.
- New accounts receive 10 starter stars; each successful chat costs 1 star.
- A referral grants 10 stars to the inviter after the invited account completes its first successful chat.
- Reward claims are reviewed manually in `/admin.html`; approved claims credit the D1 wallet and ledger.

## Create and bind D1
1. Open Cloudflare Dashboard → Storage & databases → D1 SQL Database.
2. Select **Create database**, name it exactly `linh-te-ai-db`, then create it.
3. Copy its Database ID.
4. Open `wrangler.toml` in GitHub and replace `REPLACE_WITH_D1_DATABASE_ID` with that exact ID. Keep `binding = "DB"` and `database_name = "linh-te-ai-db"`.
5. Save the file. Cloudflare Pages/Workers Git deployment will redeploy the Worker with the real D1 binding.

Cloudflare D1 creation guide: https://developers.cloudflare.com/d1/get-started/

## Apply database migration
After the database exists and the ID is configured, open D1 → `linh-te-ai-db` → Console and run both migration files in order: `migrations/0001_init.sql`, then `migrations/0002_product_core.sql`.
Alternatively, from a local project checkout run:
```bash
npx wrangler d1 migrations apply linh-te-ai-db --remote
```
Cloudflare migration guide: https://developers.cloudflare.com/d1/reference/migrations/

## Workers AI
The Worker uses the `AI` binding and model `@cf/meta/llama-3.3-70b-instruct-fp8-fast`. Confirm Workers AI is enabled for the account and the model is available under the account's plan and billing settings.
Model documentation: https://developers.cloudflare.com/workers-ai/models/llama-3.3-70b-instruct-fp8-fast/

## Configure admin review
Set a Worker secret named `ADMIN_KEY` in Cloudflare Dashboard → Workers & Pages → linh-te-ai → Settings → Variables and Secrets. Use a long random value and do not commit it to GitHub.
Open `/admin.html`, sign in to the app with your normal account, enter the same admin key and load pending claims. Approving a claim credits the task's configured star amount. Do not share the key.

## Current economy MVP
- 10 starter stars.
- 1 star per successful AI chat.
- 10 referral stars after the invited account's first successful chat.
- Seeded tasks: community membership (20), shortlink completion (5), honest review (5). All claims require admin review.
- The review task rewards honest feedback; it does not require a positive rating.
- Admin review is available at `/admin.html`.

## Not yet connected
Automatic shortlink callbacks, automatic community membership verification, a real payment provider, purchase packages, abuse/fraud scoring and rate limiting still need provider-specific credentials and integration. Do not grant stars based only on client-side clicks. The current task system is intentionally manual-review until trusted provider callbacks are configured.

## Product core APIs added
- `GET/PATCH /api/preferences`, `POST /api/preferences/reset`
- `GET/POST /api/memory`, `DELETE /api/memory/:id`, `POST /api/memory/clear`, `POST /api/memory/export`
- `GET /api/conversations`, `GET /api/usage`
- `GET /api/skills`, `POST /api/skills/inspect`, `POST /api/skills/install`, `POST /api/skills/:id/load`, `POST /api/skills/:id/unload`, `DELETE /api/skills/:id`
- Slash commands are routed before model inference. Supported commands include `/help`, `/style`, `/learn`, `/memory` and basic `/skill list`.

Skill inspection currently accepts pasted SKILL.md content and stores small instruction-only content in D1. It is not a complete security scanner and does not execute scripts. GitHub/ZIP ingestion, R2 storage, skill version management and sandbox execution are future phases.


## Customer service database migration
Apply `migrations/0003_customer_service.sql` after migrations 0001 and 0002. It creates the five-platform channel registry, unified conversation/message inbox, agent handoff, business knowledge base and webhook idempotency tables.

The Customer Service Center is available from the app sidebar after login. At this stage it is the management UI and data/API foundation. It does not yet receive or send live platform messages. Provider OAuth/token flows, webhook signature validation and send adapters must be implemented and tested per platform before switching any channel to connected.
