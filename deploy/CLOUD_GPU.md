# Cloud GPU deployment

This project can use an Ollama instance on a Linux cloud GPU host. Treat the GPU host as a private inference service, not a public API endpoint.

## Recommended layout
- Public HTTPS reverse proxy / application gateway
- Linh Tê AI Node.js backend
- Ollama bound to a private interface or localhost
- NVIDIA GPU with a compatible driver and NVIDIA Container Toolkit

## Docker Compose
The root `compose.yaml` declares an app and Ollama service. On a Linux host with Docker Compose and NVIDIA Container Toolkit configured, run:

```bash
cp .env.example .env
# For Compose networking, set OLLAMA_BASE_URL=http://ollama:11434 in .env
docker compose up -d --build
docker compose exec ollama ollama pull qwen2.5-coder:7b
```

The compose GPU reservation is a request to Docker; it does not install drivers. Install and verify the NVIDIA driver and NVIDIA Container Toolkit on the host first.

## Security checklist
- Do not publish port 11434 to the public Internet.
- Place the web app behind HTTPS and an authentication layer before multi-user use.
- Add per-user quotas, request limits, and audit logs.
- Store uploaded files in isolated temporary directories and enforce retention limits.
- Never execute uploaded scripts or binaries on the host.
- Use a dedicated unprivileged user and restricted container permissions.
- Pin tested container and model versions before production deployment.

## Costs
GPU rental, storage, and bandwidth depend on provider, GPU type, region, and usage. This repository does not provision a server or incur cloud charges.
