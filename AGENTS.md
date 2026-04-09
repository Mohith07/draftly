# AGENTS.md

## Purpose

This repository is a split-stack Draftly app:

- `backend/`: FastAPI API, SQLAlchemy models, Alembic migrations, Celery tasks, WhatsApp/LLM/document services
- `frontend/`: Vite + React app with two main surfaces:
  - public marketing/auth views (`LandingPage`, `Login`, `SignUp`)
  - authenticated React Admin app under `/admin`
- `frontend/src/devmetrics/`: a second UI subtree mounted through `Home`
- `docs/`: setup, runbook, architecture, rollout notes

Use this file as the first-stop orientation doc before changing code.

## Quick Start

### Backend

```bash
cd backend
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
alembic upgrade head
uvicorn app.main:app --reload --port 8888
```

### Frontend

```bash
cd frontend
npm install
npm run dev -- --port 5173
```

### Optional background worker

```bash
cd backend
source .venv/bin/activate
celery -A app.core.celery_app worker -l info
```

The frontend expects the backend on `127.0.0.1:8888` through the Vite proxy in [`frontend/vite.config.ts`](/Users/mohithjain/Draftly/frontend/vite.config.ts).

## Repo Map

### Backend

- [`backend/app/main.py`](/Users/mohithjain/Draftly/backend/app/main.py): FastAPI app setup, middleware, exception handlers, router registration
- [`backend/app/api/api_v1/routers/`](/Users/mohithjain/Draftly/backend/app/api/api_v1/routers): HTTP endpoints
  - `auth.py`: `/api/token`, `/api/signup`
  - `users.py`: `/api/v1/users*`, `/api/v1/users/me`
  - `accounts.py`, `conversations.py`, `knowledge.py`, `drafts.py`, `send.py`, `webhooks.py`, `auto_send.py`, `ops.py`
- [`backend/app/db/models.py`](/Users/mohithjain/Draftly/backend/app/db/models.py): SQLAlchemy models
- [`backend/app/db/schemas.py`](/Users/mohithjain/Draftly/backend/app/db/schemas.py): Pydantic request/response schemas
- [`backend/app/db/crud.py`](/Users/mohithjain/Draftly/backend/app/db/crud.py): basic user CRUD helpers
- [`backend/app/db/session.py`](/Users/mohithjain/Draftly/backend/app/db/session.py): engine/session setup, DSN normalization
- [`backend/app/services/`](/Users/mohithjain/Draftly/backend/app/services): LLM, RAG, document, inbound media, WhatsApp, OAuth, auto-send logic
- [`backend/app/tasks/`](/Users/mohithjain/Draftly/backend/app/tasks): Celery task package
- [`backend/app/alembic/versions/`](/Users/mohithjain/Draftly/backend/app/alembic/versions): DB migrations

### Frontend

- [`frontend/src/main.tsx`](/Users/mohithjain/Draftly/frontend/src/main.tsx): app bootstrap with `ThemeProvider` and router
- [`frontend/src/Routes.tsx`](/Users/mohithjain/Draftly/frontend/src/Routes.tsx): top-level routing
- [`frontend/src/views/`](/Users/mohithjain/Draftly/frontend/src/views): public pages and auth flows
- [`frontend/src/admin/`](/Users/mohithjain/Draftly/frontend/src/admin): React Admin app, layout, auth provider, resource pages
- [`frontend/src/theme/`](/Users/mohithjain/Draftly/frontend/src/theme): theme context; components using `useTheme()` must render under `ThemeProvider`
- [`frontend/src/devmetrics/`](/Users/mohithjain/Draftly/frontend/src/devmetrics): separate UI subsystem used by `Home`
- [`frontend/src/utils/auth.ts`](/Users/mohithjain/Draftly/frontend/src/utils/auth.ts): login/signup/logout/token helpers

## Environment And Services

Expected local services:

- Postgres with pgvector
- Redis
- backend on `8888`
- frontend on `5173`

Primary env vars live in [`backend/.env.example`](/Users/mohithjain/Draftly/backend/.env.example):

- `DATABASE_URL`
- `REDIS_URL`
- `SECRET_KEY`
- `CORS_ORIGINS`
- Meta / WhatsApp credentials
- Together / OpenAI keys
- S3 storage credentials

## Working Rules For Future Changes

- Prefer the direct local workflow from [`docs/SETUP.md`](/Users/mohithjain/Draftly/docs/SETUP.md) over the shell scripts under `scripts/`.
- For frontend API calls, prefer relative `/api/...` paths so Vite proxying keeps local dev simple.
- Many backend routes are tenant-scoped via `current_user.tenant_id`; keep tenant filtering consistent when adding queries.
- React tests that render app surfaces often need both router context and theme context.
- If you touch Celery tasks, inspect both [`backend/app/tasks/`](/Users/mohithjain/Draftly/backend/app/tasks) and [`backend/app/core/celery_app.py`](/Users/mohithjain/Draftly/backend/app/core/celery_app.py).

## Useful Commands

### Backend checks

```bash
cd backend
source .venv/bin/activate
./.venv/bin/pytest app/tests/test_ops_router.py -q
./.venv/bin/pytest app/tests/test_tasks.py -q
./.venv/bin/pytest app/tests/test_main.py -q
```

### Frontend checks

```bash
cd frontend
npm test -- --runInBand --runTestsByPath src/__tests__/login.test.tsx
npm test -- --runInBand --runTestsByPath src/__tests__/home.test.tsx
npm run build
```

## Known Gotchas

- There is no `docker-compose.yml` in the repo. The scripts in [`scripts/test.sh`](/Users/mohithjain/Draftly/scripts/test.sh) and [`scripts/test_backend.sh`](/Users/mohithjain/Draftly/scripts/test_backend.sh) still assume Docker Compose.
- [`backend/app/main.py`](/Users/mohithjain/Draftly/backend/app/main.py) currently opens a DB session in middleware and closes it after `call_next`. If `call_next` raises, that close path is skipped.
- The repo contains both [`backend/app/tasks.py`](/Users/mohithjain/Draftly/backend/app/tasks.py) and the package [`backend/app/tasks/`](/Users/mohithjain/Draftly/backend/app/tasks). `import app.tasks` resolves to the package, not the standalone module.
- Some tests are stale relative to the current UI/app behavior:
  - [`backend/app/tests/test_main.py`](/Users/mohithjain/Draftly/backend/app/tests/test_main.py)
  - [`backend/app/tests/test_tasks.py`](/Users/mohithjain/Draftly/backend/app/tests/test_tasks.py)
  - [`frontend/src/__tests__/login.test.tsx`](/Users/mohithjain/Draftly/frontend/src/__tests__/login.test.tsx)
  - [`frontend/src/__tests__/home.test.tsx`](/Users/mohithjain/Draftly/frontend/src/__tests__/home.test.tsx)
- [`frontend/src/config/index.tsx`](/Users/mohithjain/Draftly/frontend/src/config/index.tsx) still contains `{{cookiecutter.port}}` placeholders from the template.

## Reference Docs

- [`docs/SETUP.md`](/Users/mohithjain/Draftly/docs/SETUP.md): local setup
- [`docs/RUNBOOK.md`](/Users/mohithjain/Draftly/docs/RUNBOOK.md): operational commands and incidents
- [`docs/RAG_ARCHITECTURE.md`](/Users/mohithjain/Draftly/docs/RAG_ARCHITECTURE.md): retrieval/document pipeline notes
- [`docs/INBOUND_MEDIA_PROCESSING.md`](/Users/mohithjain/Draftly/docs/INBOUND_MEDIA_PROCESSING.md): inbound media flow
- [`docs/STATUS.md`](/Users/mohithjain/Draftly/docs/STATUS.md): completed assistant-side work
