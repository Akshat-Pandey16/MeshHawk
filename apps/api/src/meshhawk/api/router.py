from __future__ import annotations

from fastapi import APIRouter

from meshhawk.api.routes import analyses, auth, captures, live, system

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(auth.router)
api_router.include_router(captures.router)
api_router.include_router(analyses.router)
api_router.include_router(live.router)
api_router.include_router(system.router)
