# Deploy Linh Tê AI to Cloudflare Workers

This repository now has a Cloudflare Worker entry point and static asset binding. The Worker serves `web/` and proxies `/api/models` and `/api/chat` to a separately hosted Ollama endpoint.

## Cloudflare setup

1. In Workers & Pages, create a Worker connected to this repository.
2. Use the repository root as the project directory.
3. Build command: leave empty.
4. Deploy command: `npx wrangler deploy`.
5. Preview command: `npx wrangler dev`.
6. Add Worker variables/secrets:
   - `OLLAMA_BASE_URL`: HTTPS URL of the protected Ollama hostname, e.g. `https://ollama-ai.example.com`.
   - `OLLAMA_MODEL`: model tag already pulled into Ollama, e.g. `qwen2.5-coder:7b`.
   - `CF_ACCESS_CLIENT_ID`: Cloudflare Access service-token client ID (secret/variable).
   - `CF_ACCESS_CLIENT_SECRET`: Cloudflare Access service-token secret (encrypted secret).
7. Deploy again after setting variables.

Do not expose Ollama port 11434 directly to the public internet. Protect the hostname with a Cloudflare Access Service Auth policy and use a service token. The Worker sends the Access service-token headers to the upstream.

## GPU host

See `gpu/README.md`. The GPU host runs Ollama and cloudflared in Docker. Create a Cloudflare Tunnel that routes the protected hostname to `http://ollama:11434`, then put its tunnel token in the GPU host's local `.env` file. Never commit the real token.

## Important

- Cloudflare Workers do not run Ollama or use a GPU. They only serve the web UI and proxy API requests.
- The first model pull happens on the GPU host, not in Workers.
- Keep Worker secrets out of GitHub.
- This deployment does not provision or rent a GPU machine for you.
