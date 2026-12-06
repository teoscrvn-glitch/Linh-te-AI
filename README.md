# Linh Tê AI

Linh Tê AI is a cloud-hosted AI workspace built on Cloudflare Workers, Workers AI and D1.

## Current MVP
- Responsive Vietnamese chat interface.
- Cloudflare Workers AI inference (no Ollama server required).
- Account registration and login.
- D1-backed star wallet and transaction ledger.
- 10 starter stars for a new account.
- 1 star per successful chat request.
- Referral code support: the inviter earns 10 stars after the invited account completes its first successful chat.
- Secure, HTTP-only session cookies and hashed passwords.

## Cloudflare setup
Read [Cloudflare AI + Economy Setup](docs/CLOUDFLARE_ECONOMY_SETUP.md) before deploying. You must create a D1 database and replace the placeholder database ID in `wrangler.toml`, then apply the SQL migration.

The configured default model is `@cf/meta/llama-3.3-70b-instruct-fp8-fast`. Model access, quotas and billing depend on the Cloudflare account and model availability.

## Economy roadmap
Community membership, verified shortlink rewards, review tasks and paid star packages are not enabled yet. They must be integrated with trusted provider callbacks or payment verification. The browser must never be allowed to award itself stars.

## Security notes
- Never commit passwords, API keys, payment secrets or Cloudflare tokens.
- Keep D1 as the authoritative source for balances and ledger entries.
- Add abuse prevention, rate limits, monitoring and payment reconciliation before opening the service widely.
- The initial chat price is a placeholder. Measure actual inference costs and adjust before public launch.

## License
MIT — see [LICENSE](LICENSE).
