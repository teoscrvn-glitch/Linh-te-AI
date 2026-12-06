# Roadmap

## v0.1 — Foundation
- [x] Ollama API connection
- [x] Basic chat UI
- [x] Health and model-list endpoints
- [x] ZIP entry listing with path-traversal checks
- [x] Docker Compose GPU deployment starting point

## v0.2 — Safe file workspace
- [ ] Authenticated sessions and per-user workspaces
- [ ] Safe ZIP extraction into an isolated workspace
- [ ] File tree, text preview, and searchable project contents
- [ ] File-size, entry-count, and decompression-ratio limits
- [ ] Download generated archive

## v0.3 — Editing agent
- [ ] Tool-calling loop with strict JSON schemas
- [ ] Read, search, patch, and write tools scoped to workspace
- [ ] Diff preview and explicit approval before applying changes
- [ ] Syntax checks and project-specific tests in a sandbox
- [ ] Rollback and operation log

## v1.0 — Multi-user cloud app
- [ ] Authentication, roles, and rate limits
- [ ] Persistent database and object storage
- [ ] Job queue for long-running tasks
- [ ] GPU health, model management, usage and cost controls
- [ ] Monitoring, backups, and deployment automation

A feature is not considered complete until it has tests, documented limits, and safe failure behavior.
