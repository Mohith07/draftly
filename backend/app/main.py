import os
import logging
from fastapi import Depends, FastAPI, HTTPException
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse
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
    auto_send_router,
    ops_router,
)
from app.core import config
from app.db.session import SessionLocal
from app.core.auth import get_current_active_user
from app.core.celery_app import celery_app
from app import tasks

logger = logging.getLogger(__name__)


openapi_tags = [
    {"name": "auth", "description": "Authentication and token management."},
    {"name": "users", "description": "User profiles and access management."},
    {"name": "accounts", "description": "WhatsApp business account setup."},
    {"name": "conversations", "description": "Customer conversations and threads."},
    {"name": "knowledge", "description": "Knowledge sources and uploads."},
    {"name": "drafts", "description": "Draft replies and safety metadata."},
    {"name": "send", "description": "Outbound delivery requests."},
    {"name": "webhooks", "description": "Inbound provider callbacks."},
    {"name": "auto-send", "description": "Auto-send rule engine settings and rules."},
    {"name": "ops", "description": "Daily operations summary and highlights."},
]

app = FastAPI(
    title=config.PROJECT_NAME,
    docs_url="/api/docs",
    openapi_url="/api/openapi.json",
    openapi_tags=openapi_tags,
)

def get_cors_origins():
    env_origins = os.getenv("CORS_ORIGINS", "")
    origins = [origin.strip() for origin in env_origins.split(",") if origin.strip()]
    if origins:
        return origins
    return [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ]


app.add_middleware(
    CORSMiddleware,
    allow_origins=get_cors_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Range", "X-Total-Count"],
)


def build_error_response(error: str, message: str, details=None):
    return {"error": error, "message": message, "details": details}


@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException):
    detail = exc.detail
    if isinstance(detail, str):
        message = detail
        details = None
    else:
        message = "Request failed"
        details = detail

    if exc.status_code >= 500:
        logger.error(
            "HTTP %s at %s %s: %s",
            exc.status_code,
            request.method,
            request.url.path,
            message,
            exc_info=(type(exc), exc, exc.__traceback__),
        )

    return JSONResponse(
        status_code=exc.status_code,
        content=build_error_response("http_error", message, details),
    )


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    return JSONResponse(
        status_code=422,
        content=build_error_response("validation_error", "Validation failed", exc.errors()),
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
app.include_router(
    auto_send_router,
    prefix="/api/v1",
    tags=["auto-send"],
    dependencies=[Depends(get_current_active_user)],
)
app.include_router(
    ops_router,
    prefix="/api/v1",
    tags=["ops"],
    dependencies=[Depends(get_current_active_user)],
)

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", reload=True, port=8888)
