# Tester AI — Project Structure

This repository is organized as a pnpm workspace so the web client, API, and shared packages can evolve independently.

```text
.
├── apps/
│   ├── web/                 # Browser/mobile-first client (RTL Arabic + LTR English)
│   └── api/                 # Backend API, authentication, uploads, AI orchestration
├── packages/
│   ├── config/              # Shared runtime and validation configuration
│   └── types/               # Shared TypeScript contracts and DTOs
├── prisma/                  # Database schema and migrations
├── docs/                    # Architecture and operational documentation
├── scripts/                 # Development and maintenance scripts
├── .env.example             # Safe environment-variable template
├── docker-compose.yml       # Local PostgreSQL service
├── package.json             # Workspace scripts and root tooling
├── pnpm-workspace.yaml      # Workspace package discovery
└── tsconfig.base.json       # Shared TypeScript compiler settings
```

## Planned boundaries

- `apps/web` must never contain provider API keys or privileged administration logic.
- `apps/api` is the only layer allowed to call Gemini/OpenRouter and process uploaded files.
- `packages/types` contains transport-safe contracts shared by both applications.
- `prisma` owns persistence schema and migrations; secrets remain outside version control.
- `docs` records decisions, threat-model notes, deployment instructions, and test plans.

This commit provides the repository foundation only. Application features should be implemented incrementally behind tested API and domain boundaries.
