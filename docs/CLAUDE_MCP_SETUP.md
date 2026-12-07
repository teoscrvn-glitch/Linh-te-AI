# Connect Linh Te AI to Claude through MCP

This is a separate remote MCP Worker. It exposes Linh Te AI's Cloudflare Workers AI model to Claude as MCP tools.

## Deploy
1. Create a separate Cloudflare Worker named `linh-te-ai-claude-mcp`.
2. Deploy with `cloudflare/wrangler.claude-mcp.toml`.
3. Ensure the Worker has the Workers AI binding named `AI`.
4. Set a long random secret as Worker secret `MCP_ACCESS_TOKEN`. Do not commit it or paste it into public chats.
5. Endpoint: `https://linh-te-ai-claude-mcp.<your-account>.workers.dev/mcp`.

This Worker is not deployed by the main app's `wrangler.toml`. Deploy it separately.

## Claude Code
Run in a terminal:
```bash
claude mcp add --transport http linh-te-ai https://linh-te-ai-claude-mcp.<your-account>.workers.dev/mcp --header "Authorization: Bearer YOUR_MCP_ACCESS_TOKEN"
claude mcp list
```
Use the real Worker URL and token locally. Never put the token in a GitHub file.

## Claude web / desktop
If your Claude account offers custom remote connectors, open Settings -> Connectors (or Customize -> Connectors), add a custom connector with the remote MCP URL and complete the authentication flow if prompted. If the UI only accepts OAuth and does not support static Bearer headers, this simple token-protected Worker cannot be added there directly; use Claude Code or implement OAuth for the remote MCP server.

## Available tools
- `linh_te_ai_health`
- `linh_te_ai_models`
- `linh_te_ai_chat`

The MCP tools call Cloudflare Workers AI. They do not make Claude use Linh Te AI as its underlying model: Claude remains the model, and Linh Te AI is an external tool Claude can call. To use Linh Te AI inside your own app, call the main app's `/api/chat` endpoint instead.

## Security and scope
The MCP server only exposes text generation and model health/listing. It has no shell, database admin, social inbox access, or customer-message sending tools. Add those later only with tenant-scoped authentication, audit logs, explicit approvals for side effects and per-user permissions.
