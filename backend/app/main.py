from fastapi import FastAPI, Depends
from fastapi.middleware.cors import CORSMiddleware
from starlette.requests import Request
import uvicorn

from app.api.api_v1.routers import (
    users_router,
    auth_router,
    accounts_router,
    conversations_router,
    knowledge_router,
    drafts_router,
    send_router,
    webhooks_router,
)
from app.core import config
from app.db.session import SessionLocal
from app.core.auth import get_current_active_user
from app.core.celery_app import celery_app
from app import tasks


app = FastAPI(
    title=config.PROJECT_NAME, docs_url="/api/docs", openapi_url="/api"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def db_session_middleware(request: Request, call_next):
    request.state.db = SessionLocal()
    response = await call_next(request)
    request.state.db.close()
    return response


@app.get("/api/v1")
async def root():
    return {"message": "Draftly API"}


@app.get("/api/v1/task")
async def example_task():
    celery_app.send_task("app.tasks.example_task", args=["Hello World"])
    return {"message": "success"}


# Routers
app.include_router(
    users_router,
    prefix="/api/v1",
    tags=["users"],
    dependencies=[Depends(get_current_active_user)],
)
app.include_router(auth_router, prefix="/api", tags=["auth"])
app.include_router(
    accounts_router,
    prefix="/api/v1",
    tags=["accounts"],
    dependencies=[Depends(get_current_active_user)],
)
app.include_router(
    conversations_router,
    prefix="/api/v1",
    tags=["conversations"],
    dependencies=[Depends(get_current_active_user)],
)
app.include_router(
    knowledge_router,
    prefix="/api/v1",
    tags=["knowledge"],
    dependencies=[Depends(get_current_active_user)],
)
app.include_router(
    drafts_router,
    prefix="/api/v1",
    tags=["drafts"],
    dependencies=[Depends(get_current_active_user)],
)
app.include_router(
    send_router,
    prefix="/api/v1",
    tags=["send"],
    dependencies=[Depends(get_current_active_user)],
)
app.include_router(webhooks_router, prefix="/api", tags=["webhooks"])

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", reload=True, port=8888)
