import logging
from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse
from redis import Redis
from sqlalchemy import text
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
from app.db.session import engine
from app.core.auth import get_current_active_user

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


app.add_middleware(
    CORSMiddleware,
    allow_origins=config.CORS_ORIGINS,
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


def _collect_readiness_checks():
    checks = {"database": "ok", "redis": "ok"}

    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
    except Exception:
        logger.exception("Database readiness check failed")
        checks["database"] = "error"

    redis_client = None
    try:
        redis_client = Redis.from_url(
            config.REDIS_URL,
            socket_connect_timeout=2,
            socket_timeout=2,
        )
        redis_client.ping()
    except Exception:
        logger.exception("Redis readiness check failed")
        checks["redis"] = "error"
    finally:
        if redis_client is not None:
            redis_client.close()

    return checks


@app.get("/api/v1")
async def root():
    return {"message": "Draftly API"}


@app.get("/health/live")
async def health_live():
    return {"status": "ok"}


@app.get("/health/ready")
async def health_ready():
    checks = _collect_readiness_checks()
    failures = [name for name, state in checks.items() if state != "ok"]
    return JSONResponse(
        status_code=status.HTTP_200_OK if not failures else status.HTTP_503_SERVICE_UNAVAILABLE,
        content={
            "status": "ok" if not failures else "degraded",
            "checks": checks,
        },
    )


@app.get("/health")
async def health():
    return await health_ready()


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
