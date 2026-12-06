# Shared Ollama GPU host

This host is intended to provide one Ollama runtime that Linh Tê AI and TeoStudio can both call. It must be a Linux GPU VM with Docker Engine, Docker Compose and NVIDIA Container Toolkit installed.

## Start

1. Create a Cloudflare Tunnel in Zero Trust.
2. Add a public hostname such as `ollama-ai.example.com` and route it to `http://ollama:11434`.
3. Protect that hostname with a Cloudflare Access Service Auth policy. Create a service token for the Worker.
4. Copy `.env.example` to `.env` and fill `CLOUDFLARED_TUNNEL_TOKEN`.
5. Run:

```bash
docker compose --env-file .env -f compose.yaml up -d
docker exec -it linh-te-ollama ollama pull qwen2.5-coder:7b
docker exec -it linh-te-ollama ollama list
```

## TeoStudio reuse

Configure TeoStudio's existing AI provider gateway to use the same protected Ollama hostname and model. Do not create a second Ollama container or download a second copy of the model.

## Security

- Ollama is exposed only on the Docker network; do not publish port 11434.
- The Cloudflare Tunnel hostname must require Access Service Auth.
- Store tunnel and Access tokens as encrypted secrets, never in Git.
- Use a dedicated least-privilege service token and rotate it if exposed.

A GPU VM is not created by this repository. Provision the GPU host first, then deploy this stack there.
