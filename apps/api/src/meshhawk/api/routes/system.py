from __future__ import annotations

from fastapi import APIRouter
from sqlalchemy import text

from meshhawk import __version__
from meshhawk.db import SessionDep
from meshhawk.schemas import HealthOut

router = APIRouter(prefix="/system", tags=["system"])


@router.get("/health", response_model=HealthOut)
async def health(session: SessionDep) -> HealthOut:
    try:
        await session.execute(text("SELECT 1"))
        db_ok = True
    except Exception:
        db_ok = False
    return HealthOut(status="ok" if db_ok else "degraded", version=__version__, database=db_ok)
