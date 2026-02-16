# Draftly — Local Setup

## Prereqs
- Node 18+
- Python 3.9+
- Postgres + pgvector
- Redis

## Backend
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# update DATABASE_URL, REDIS_URL, SECRET_KEY, and any API keys
uvicorn app.main:app --reload --port 8888
```

## Frontend
```bash
cd frontend
npm install
npm run dev -- --port 5173
```

## Migrations
```bash
cd backend
source .venv/bin/activate
alembic upgrade head
```

## Celery (optional for now)
```bash
cd backend
source .venv/bin/activate
celery -A app.core.celery_app worker -l info
```

## Notes
- No docker-compose yet (can add later).
- Default ports: backend 8888, frontend 5173.
