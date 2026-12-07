# Connect Linh Te AI to Claude through MCP

The main Linh Te AI Worker exposes a remote MCP endpoint at `/mcp`. This means the app and MCP tools can share one Cloudflare Worker deployment.

## Deploy the main Worker
1. Deploy the main app from the repository using the root `wrangler.toml`.
2. Ensure the Workers AI binding `AI` is enabled (already declared in `wrangler.toml`).
3. Set a long random value as the encrypted Worker secret `MCP_ACCESS_TOKEN` in Cloudflare Dashboard -> Workers & Pages -> linh-te-ai -> Settings -> Variables and Secrets.
4. MCP endpoint: `https://linh-te-ai.<your-account>.workers.dev/mcp` (use the actual workers.dev hostname shown by Cloudflare).

The endpoint requires `Authorization: Bearer <MCP_ACCESS_TOKEN>`. Never commit the token or paste it into a public chat.

## Claude Code
Run in a terminal on the machine where Claude Code is installed:
```bash
claude mcp add --transport http linh-te-ai https://linh-te-ai.<your-account>.workers.dev/mcp --header "Authorization: Bearer YOUR_MCP_ACCESS_TOKEN"
claude mcp list
```
Replace the hostname and token locally. Do not include the real token in a shared command screenshot.

## Claude web / desktop
If the Claude account exposes custom remote connectors, go to Settings -> Connectors (or Customize -> Connectors), add a custom connector using the MCP URL, and complete authentication. If the connector UI requires OAuth and does not accept a static Bearer token, this implementation cannot connect there directly; use Claude Code or add OAuth support to the Worker.

## Available MCP tools
- `linh_te_ai_health`: check the service and Workers AI binding.
- `linh_te_ai_models`: list enabled models.
- `linh_te_ai_chat`: send a prompt to Linh Te AI on Workers AI and return the answer.

Important: this makes Linh Te AI an external tool available to Claude. It does not replace Claude's underlying model with Linh Te AI. The tool does not access private customer conversations or send messages to Telegram, Messenger, Zalo, Discord or TikTok.

## Security scope
The MCP server has no shell, D1 admin, arbitrary file access or social-message sending tools. Keep it limited until tenant-scoped authorization, audit logs, explicit side-effect approvals and per-user permissions are implemented.
