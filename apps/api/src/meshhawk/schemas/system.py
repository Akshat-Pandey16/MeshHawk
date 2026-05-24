from __future__ import annotations

from pydantic import BaseModel


class HealthOut(BaseModel):
    status: str = "ok"
    version: str
    database: bool


class CapabilitiesOut(BaseModel):
    live_capture: bool
    monitor_interfaces: list[str]
    reason: str | None = None
