# Linh Tê AI Ollama MCP

This separate Worker exposes narrowly scoped MCP tools for the shared Ollama runtime:

- `ollama_health` — read-only version/availability check.
- `ollama_list_models` — read-only installed model inventory.
- `ollama_pull_model` — downloads a named model only with explicit `confirm=true`.

It does not provide shell access, arbitrary Docker commands, filesystem access, or server administration.

## Deploy

Deploy this Worker as a separate Cloudflare Worker using `cloudflare/wrangler.mcp.toml`. Set encrypted Worker secrets:

- `MCP_ACCESS_TOKEN`: long random bearer token used by the MCP client.
- `OLLAMA_BASE_URL`: protected HTTPS hostname routed through Cloudflare Tunnel.
- `CF_ACCESS_CLIENT_ID` and `CF_ACCESS_CLIENT_SECRET`: Cloudflare Access service token for the protected Ollama hostname.

Configure ChatGPT's custom MCP connector with the Worker URL and bearer token. The endpoint is `https://<worker-host>/mcp`.

The GPU host and Cloudflare Tunnel must already be running. This MCP does not provision a GPU VM or bypass Cloudflare Access.
