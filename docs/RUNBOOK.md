# Draftly — Runbook

## Services
- Backend: FastAPI (port 8888)
- Frontend: Vite (port 5173)
- Redis: 6379
- Postgres: 5432

## Start/Stop
```bash
# Backend
cd backend && source .venv/bin/activate && uvicorn app.main:app --reload --port 8888

# Frontend
cd frontend && npm run dev -- --port 5173
```

## Health Checks
- Backend docs: http://127.0.0.1:8888/api/docs
- Frontend: http://localhost:5173/

## Common Incidents
- **DB connection error**: verify DATABASE_URL in backend/.env
- **Port in use**: change port or stop existing process
- **Missing env vars**: copy backend/.env.example and fill

## Logs
- Backend: terminal stdout
- Frontend: terminal stdout

## Deployment Notes
- Ensure DB migrations applied before deploy.
- Run Celery worker if background jobs enabled.
