from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError
from starlette.middleware.gzip import GZipMiddleware

from meshhawk import __version__
from meshhawk.api.router import api_router
from meshhawk.config import settings
from meshhawk.core.exceptions import ConflictError, MeshHawkError
from meshhawk.core.logging import configure_logging, get_logger
from meshhawk.db import engine
from meshhawk.queue import close_redis_pool, get_redis_pool

log = get_logger(__name__)


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    configure_logging()
    log.info("api_starting", version=__version__, env=settings.env.value)
    await get_redis_pool()
    yield
    await close_redis_pool()
    await engine.dispose()
    log.info("api_stopped")


def _error_response(status_code: int, code: str, message: str, **extra) -> JSONResponse:
    body: dict = {"error": {"code": code, "message": message}}
    if extra:
        body["error"].update(extra)
    return JSONResponse(status_code=status_code, content=body)


def create_app() -> FastAPI:
    app = FastAPI(
        title="MeshHawk API",
        version=__version__,
        description="Local-first WiFi mesh-network detector and analyzer.",
        lifespan=lifespan,
        docs_url="/docs",
        redoc_url=None,
        openapi_url="/openapi.json",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.add_middleware(GZipMiddleware, minimum_size=1024)

    app.include_router(api_router)

    @app.exception_handler(MeshHawkError)
    async def _handle_app_error(_: Request, exc: MeshHawkError) -> JSONResponse:
        return _error_response(exc.status_code, exc.code, exc.message)

    @app.exception_handler(IntegrityError)
    async def _handle_integrity(_: Request, __: IntegrityError) -> JSONResponse:
        return _error_response(
            status.HTTP_409_CONFLICT,
            ConflictError.code,
            "Database constraint violation.",
        )

    @app.exception_handler(RequestValidationError)
    async def _handle_validation(_: Request, exc: RequestValidationError) -> JSONResponse:
        return _error_response(
            422,
            "validation_error",
            "Invalid request payload.",
            detail=exc.errors(),
        )

    @app.get("/", include_in_schema=False)
    async def root() -> dict[str, str]:
        return {"name": "MeshHawk API", "version": __version__, "docs": "/docs"}

    return app


app = create_app()
