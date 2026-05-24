from __future__ import annotations

from pydantic import BaseModel


class HealthOut(BaseModel):
    status: str = "ok"
    version: str
    database: bool


class CapabilitiesOut(BaseModel):
    live_capture: bool
    monitor_interfaces: list[str]
    wireless_interfaces: list[str] = []
    needs_root: bool = False
    reason: str | None = None


class MonitorActionRequest(BaseModel):
    interface: str


class MonitorActionResponse(BaseModel):
    interface: str
    capabilities: CapabilitiesOut
