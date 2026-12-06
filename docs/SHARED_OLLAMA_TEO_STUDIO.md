# Connect TeoStudio to the shared Ollama runtime

TeoStudio's current Worker uses an OpenAI-compatible chat-completions endpoint configured by `AI_API_URL`, `AI_API_KEY` and `AI_MODEL`. Do not change its production Worker or replace its existing MCP manager.

Deploy the compatibility proxy as a separate Worker using `cloudflare/wrangler.teostudio-proxy.toml`. Configure encrypted secrets/variables on that proxy:

- `PROXY_API_KEY`: long random secret. This becomes TeoStudio's `AI_API_KEY`.
- `OLLAMA_BASE_URL`: protected HTTPS hostname routed through Cloudflare Tunnel to Ollama.
- `OLLAMA_MODEL`: model tag already pulled on the GPU host.
- `CF_ACCESS_CLIENT_ID` and `CF_ACCESS_CLIENT_SECRET`: Cloudflare Access service-token credentials for the Ollama hostname.

Then configure TeoStudio's existing production Worker secrets:
- `AI_API_URL`: `https://<proxy-worker-host>/v1/chat/completions`
- `AI_API_KEY`: same value as the proxy's `PROXY_API_KEY`
- `AI_MODEL`: same model tag as `OLLAMA_MODEL`

This keeps TeoStudio's current OpenAI-compatible provider integration intact. It does not modify TeoStudio's production Worker automatically. Configure these values in the Cloudflare dashboard after the proxy is deployed.

Both Linh Tê AI and TeoStudio can now use the same Ollama model store on the one GPU host. Do not expose Ollama port 11434 directly to the internet.
