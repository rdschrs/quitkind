<div align="center">

# QuitKind
### Small steps. Shared support.

A full-stack habit-support MVP for reducing smoking and vaping with private friend circles.

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![React Native](https://img.shields.io/badge/React_Native-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)

</div>

## What I built

QuitKind combines a React web app, an Expo mobile client and a FastAPI backend. The core loop is a private circle, a daily quest, a habit check-in and a short craving-support flow. Character states and progress feedback encourage returning after a slip.

- **Private circles:** invite-based groups, membership checks and a support feed.
- **Habit tracking:** cigarette/vape check-ins, personal summaries and timelines.
- **Craving support:** short rescue activities and recorded outcomes.
- **Progress:** daily quests, XP and character states.
- **Sessions:** revocable server-side sessions; native tokens stored with Expo SecureStore.

This is a portfolio MVP, not a clinically validated treatment. It does not diagnose conditions or guarantee quitting outcomes. Some internal package names still use the original project name, Puffless.

## Architecture

```mermaid
flowchart LR
  Web[React + Vite] --> API[FastAPI]
  Mobile[Expo + React Native] --> API
  API --> DB[(SQLAlchemy / SQLite or PostgreSQL)]
  API --> Sessions[Server-side sessions]
```

| Directory | Purpose |
| --- | --- |
| `backend/` | API, schemas, data models, migrations and tests |
| `web/` | React web client and static-host security headers |
| `mobile/` | Expo / React Native client |
| `scripts/` | Local development launchers |

## Run locally

Prerequisites: Python 3.12+, Node.js 22.12+ and npm. Start with synthetic data only.

```sh
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
python -m pip install -e ".[dev]"
python -m uvicorn app.main:app --reload --host 127.0.0.1
```

The backend uses a local SQLite database by default. In a second terminal:

```sh
cd web
npm ci
npm run dev -- --host 127.0.0.1
```

For mobile, see [mobile/README.md](mobile/README.md). To use Docker, copy the root `.env.example` to `.env`, set your own local credentials, then run `docker compose up --build`. Published ports bind to localhost.

## Validate

```sh
cd backend
python -m pytest -q
# From web/: npm run lint && npm run build
# From mobile/: npm run typecheck
```

## Security and privacy

This repository is a reviewed source snapshot. Local databases, real environment files, logs, build output, deployment state and internal operational documents are excluded. Example configuration contains placeholders only. No real user records are included.

See [SECURITY.md](SECURITY.md) for review scope and known limitations. Before public deployment, configure trusted proxy handling, shared rate limiting, HTTPS, explicit CORS origins, data retention and account deletion/export. Deployments and production secrets are managed separately from this repository.
