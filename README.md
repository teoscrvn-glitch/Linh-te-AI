# Linh Tê AI

A cloud-first Vietnamese AI workspace built with Cloudflare Workers, Workers AI and D1.

## Implemented foundation
- Responsive ChatGPT-inspired dark chat UI, mobile-first.
- Cloudflare Workers AI inference; no Ollama or personal VPS required.
- Username/password registration and login with HTTP-only session cookies.
- D1 star wallet, transaction ledger, starter stars and referral rewards.
- Manual-review reward tasks for community participation, shortlinks and honest feedback.
- Admin claim review at `/admin.html` using the `ADMIN_KEY` Worker secret.
- Per-account preference and memory APIs.
- Slash commands: `/help`, `/style`, `/learn`, `/memory`, `/skill`.
- Instruction-only Skill inspection/install/load/unload endpoints with content hash, basic risk scanning and audit logs.
- D1 schemas for conversations, messages, Skills, audit and usage.

## Cloudflare resources
- Worker name: `linh-te-ai`
- Workers AI binding: `AI`
- D1 binding: `DB`, database name `linh-te-ai-db`
- Static assets: `./web`

See [Cloudflare setup](docs/CLOUDFLARE_ECONOMY_SETUP.md). Create the D1 database, replace the placeholder database ID in `wrangler.toml`, and apply migrations `0001_init.sql` and `0002_product_core.sql`.

## Model
Default model: `@cf/meta/llama-3.3-70b-instruct-fp8-fast`. Availability and quotas depend on Cloudflare account settings. The inference provider is intentionally Workers AI for the current MVP, although the product specification also describes RunPod Serverless or equivalent GPU cloud as an alternative architecture.

## Star economy
- New account: 10 starter stars.
- Successful chat: 1 star (placeholder price; benchmark actual inference cost before public launch).
- Referral: 10 stars after the invited account's first successful chat.
- Task rewards: admin-reviewed. The review task rewards honest feedback, not necessarily a positive rating.
- Purchases and automatic shortlink/community callbacks are not integrated yet.

## Important implementation boundaries
- Skill support currently stores small instruction-only SKILL.md text in D1. It does not execute scripts. GitHub/ZIP ingestion, R2 storage, sandboxing and full version/update workflow remain future work.
- Streaming responses, persistent chat UI/history, automatic style learning proposals, full memory settings UI, rate limiting and payment integration remain to be completed.
- The basic Skill scanner is heuristic, not a security certification.
- Do not commit passwords, API keys, payment secrets or Cloudflare tokens.
- Never grant stars based only on client-side events.

## Omnichannel customer service\nFive-platform customer service center UI and D1 schema are added for Telegram, Messenger, Zalo OA, Discord and TikTok. See [Omnichannel Customer Service](docs/OMNICHANNEL_CUSTOMER_SERVICE.md). The current release includes channel registry, unified inbox data model, agent handoff state and business knowledge storage APIs/UI. Provider webhook signature verification, OAuth/token onboarding and outbound send adapters are not yet live; channels remain pending until each official integration is implemented and authorized.\n\n## Product specification
See [Linh Tê AI specification and roadmap](docs/Linh-Te-AI-Specification-and-Roadmap.md).

## License
MIT — see [LICENSE](LICENSE).
