# Linh Tê AI

Linh Tê AI is an independent, cloud-hosted AI workspace powered by Ollama. The initial release provides a web chat interface, an Ollama-backed API, and a guarded ZIP inspection endpoint. The project is designed to grow into a file-editing agent with validation and downloadable output archives.

## Features in v0.1
- Responsive browser chat UI.
- Node.js backend with health, model-list, chat, and ZIP-inspection endpoints.
- Ollama API integration using a configurable base URL.
- ZIP upload limits and path-traversal checks for archive entry names.
- Docker Compose deployment profile for an Ollama server with NVIDIA GPU access.

## Requirements
- Node.js 20+
- Ollama reachable from the backend
- Optional: Linux host with NVIDIA Container Toolkit for GPU-backed Ollama

## Quick start
1. Copy `.env.example` to `.env` and configure `OLLAMA_BASE_URL`.
2. Install dependencies: `npm install`
3. Start Ollama separately and pull a model, for example: `ollama pull qwen2.5-coder:7b`
4. Start the app: `npm start`
5. Open `http://localhost:3000`

The model name is configurable through `OLLAMA_MODEL`. Choose a model that fits the server's RAM/VRAM; model availability and tags can change.

## Docker / cloud GPU
See [deploy/CLOUD_GPU.md](deploy/CLOUD_GPU.md). Do not expose Ollama's port directly to the public Internet. Put the app behind HTTPS and authentication, and restrict access to the backend.

## Current limitations
This is an early scaffold, not a fully autonomous coding agent. ZIP inspection lists and validates archive entries; it does not yet extract arbitrary user code, execute uploaded files, modify project files, or generate a finished ZIP. Those capabilities are planned and must be implemented with sandboxing, quotas, and explicit user approval before running commands.

## Configuration
See `.env.example` for environment variables. Never commit real API keys, passwords, or server credentials.

## License
MIT — see [LICENSE](LICENSE).
