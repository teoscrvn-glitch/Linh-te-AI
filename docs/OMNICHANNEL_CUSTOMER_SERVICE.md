# Linh Tê AI — Omnichannel Customer Service

## Product decision
The Customer Service Center supports five target platforms through one normalized inbox and one AI Brain:
1. Telegram
2. Facebook Messenger
3. Zalo Official Account (OA)
4. Discord
5. TikTok Business Messaging

## Architecture
Platform webhooks -> signature/authentication validation -> normalized inbound event -> idempotency check -> D1 inbox/conversation -> customer context + approved knowledge -> Workers AI response draft -> policy/rules check -> platform send adapter -> delivery status.
A human-handoff state pauses AI replies for that conversation until an authorized agent resumes it.

## Data model
Migration `0003_customer_service.sql` creates:
- `channel_accounts`: connected channel accounts, per owner.
- `channel_conversations`: customer threads and AI/human/waiting/closed state.
- `channel_messages`: inbound, outbound and internal message history.
- `channel_agents` and `channel_handoffs`: staff and handover.
- `channel_knowledge`: business-approved knowledge base.
- `channel_webhook_events`: webhook idempotency and processing state.

## Official API constraints and source references
- Telegram: Bot API webhooks and sendMessage. Create a bot with BotFather, configure webhook secret token, then set `TELEGRAM_BOT_TOKEN` as a Worker secret. https://core.telegram.org/bots/api
- Messenger: Messenger Platform Webhooks and Send API; requires a Facebook Page, app, Page access token, subscribed webhook fields, and applicable Meta permissions/app review. https://developers.facebook.com/docs/messenger-platform/
- Zalo: Official Account Open API; requires OA, app authorization/OAuth token, webhook URL and signature validation. A normal personal Zalo account is not an OA integration. https://developers.zalo.me/docs
- Discord: bot application and bot token for message events; HTTP interactions require validating Ed25519 signatures and PING handshake. https://discord.com/developers/docs/interactions/overview
- TikTok: Business Messaging API; requires eligible/authorized business account, developer app, granted API access, authorization, webhook subscription and privacy/security review. Messaging window and per-conversation limits apply. https://business-api.tiktok.com/portal/docs/business-messaging-api-get-started/v1.3

## Important boundaries
- Adding a platform to the product does not automatically connect a user's account. Each customer must authorize the official account/app and supply required credentials through a secure setup flow.
- Never put access tokens, app secrets, signing secrets or bot tokens in Git, browser code, chat transcripts or D1 plaintext. Store platform credentials as encrypted secrets (Cloudflare Secrets Store / encrypted tenant credential vault) with owner-level access control and rotation.
- Do not scrape private inboxes, automate personal-account browser sessions, or bypass platform restrictions.
- Verify webhook signatures/tokens, deduplicate event IDs, enforce tenant isolation and respect platform messaging windows/rate limits.
- AI must not invent order/payment/refund status. Only answer transaction facts from an authenticated business API or approved knowledge source. Otherwise ask for an order reference or hand off to a human.
- If the AI is uncertain, detects a complaint/refund/legal/security issue, or customer explicitly asks for a human, set conversation status to human_active and stop auto-replies.
- Do not auto-send sensitive account changes, refunds, cancellations, or financial actions without explicit business workflow authorization.

## Deployment phases
1. Database and unified inbox schema (migration 0003).
2. Customer Service Center UI, channel setup checklist, agent handoff.
3. Telegram adapter end-to-end (first pilot).
4. Messenger and Zalo adapters, each tested with real authorized app/OA.
5. Discord adapter.
6. TikTok Business Messaging after access approval.
7. Knowledge base, order lookup connectors, response quality review, monitoring and abuse protection.

## Environment secrets (do not commit values)
Per platform credentials are set in Cloudflare Worker secrets, not checked into Git. Names to be used by adapters:
- `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`
- `META_PAGE_ACCESS_TOKEN`, `META_APP_SECRET`, `META_VERIFY_TOKEN`
- `ZALO_OA_ACCESS_TOKEN`, `ZALO_OA_SECRET_KEY`
- `DISCORD_BOT_TOKEN`, `DISCORD_PUBLIC_KEY`
- `TIKTOK_BUSINESS_ACCESS_TOKEN`, `TIKTOK_CLIENT_SECRET`

This document defines the integration target. It does not claim the five channels are already connected or approved. Actual production messaging is enabled only after the corresponding official credentials and permissions are configured and each adapter passes live tests.
