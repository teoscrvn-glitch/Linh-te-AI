# Linh Tê AI — Cloud setup

## Current architecture
- Cloudflare Worker serves the web app and API.
- Workers AI runs inference through the `AI` binding (no Ollama endpoint).
- D1 stores accounts, sessions, star balances, ledger entries and referrals.
- Each successful chat currently costs 1 star. New accounts receive 10 starter stars.
- A referral earns 10 stars for the inviter after the invited account completes its first successful chat.

## Deploy
1. In Cloudflare, create a D1 database named `linh-te-ai-db`.
2. Copy its database ID into `wrangler.toml`, replacing `REPLACE_WITH_D1_DATABASE_ID`.
3. Apply `migrations/0001_init.sql` to that D1 database (Dashboard > D1 > database > Console, or `npx wrangler d1 migrations apply linh-te-ai-db --remote`).
4. Confirm Workers AI is enabled for the account. The Worker uses the `AI` binding configured in `wrangler.toml`.
5. Deploy the Worker again from the connected GitHub repository.

## Important
- Do not publish secrets or passwords in Git.
- Starter stars and referral rewards are MVP values. Set sustainable prices after measuring actual model usage.
- Referral qualification is server-side, but it is not a complete anti-fraud system.
- Box membership, shortlink completion callbacks, review tasks and real-money purchases are not enabled yet. They require provider-specific verification and payment integration; never award stars from a client-side button alone.
- The initial AI model is `@cf/meta/llama-3.3-70b-instruct-fp8-fast`. Model availability and account billing can vary; if Cloudflare reports that the model is unavailable, change `AI_MODELS` to an enabled model ID.
