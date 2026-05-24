from __future__ import annotations

from datetime import UTC, datetime

from fastapi import APIRouter, status

from meshhawk.api.deps import (
    CaptureRepoDep,
    CurrentUser,
    LiveCaptureDep,
    RedisQueueDep,
)
from meshhawk.db import SessionDep
from meshhawk.models import CaptureSource
from meshhawk.schemas import CaptureOut, LiveCaptureRequest
from meshhawk.schemas.system import (
    CapabilitiesOut,
    MonitorActionRequest,
    MonitorActionResponse,
)

router = APIRouter(prefix="/live", tags=["live"])


def _resolve_capture_name(payload: LiveCaptureRequest, fallback: str) -> str:
    if payload.name and payload.name.strip():
        name = payload.name.strip()
        if not name.lower().endswith((".pcap", ".pcapng", ".cap")):
            name = f"{name}.pcap"
        return name
    timestamp = datetime.now(UTC).strftime("%Y%m%d-%H%M%S")
    base = fallback.rsplit(".", 1)[0]
    return f"{base}-{timestamp}.pcap"


def _capabilities_out(live: LiveCaptureDep) -> CapabilitiesOut:
    cap = live.capability()
    return CapabilitiesOut(
        live_capture=cap.available,
        monitor_interfaces=cap.interfaces,
        wireless_interfaces=cap.wireless_interfaces,
        needs_root=cap.needs_root,
        reason=cap.reason,
    )


@router.get("/capabilities", response_model=CapabilitiesOut)
async def get_capabilities(live: LiveCaptureDep) -> CapabilitiesOut:
    return _capabilities_out(live)


@router.post("/monitor-mode/enable", response_model=MonitorActionResponse)
async def enable_monitor(
    payload: MonitorActionRequest,
    current_user: CurrentUser,
    live: LiveCaptureDep,
) -> MonitorActionResponse:
    mon_iface = await live.enable_monitor(payload.interface)
    return MonitorActionResponse(interface=mon_iface, capabilities=_capabilities_out(live))


@router.post("/monitor-mode/disable", response_model=MonitorActionResponse)
async def disable_monitor(
    payload: MonitorActionRequest,
    current_user: CurrentUser,
    live: LiveCaptureDep,
) -> MonitorActionResponse:
    await live.disable_monitor(payload.interface)
    return MonitorActionResponse(interface=payload.interface, capabilities=_capabilities_out(live))


@router.post("/captures", response_model=CaptureOut, status_code=status.HTTP_201_CREATED)
async def start_live_capture(
    payload: LiveCaptureRequest,
    current_user: CurrentUser,
    captures: CaptureRepoDep,
    live: LiveCaptureDep,
    session: SessionDep,
    queue: RedisQueueDep,
) -> CaptureOut:
    stored = await live.capture(payload.interface, payload.duration_seconds)
    name = _resolve_capture_name(payload, stored.original_filename)
    capture = await captures.create(
        user_id=current_user.id,
        original_filename=name,
        storage_path=str(stored.path),
        csv_storage_path=None,
        size_bytes=stored.size_bytes,
        source=CaptureSource.LIVE,
    )
    await session.commit()
    await queue.enqueue_job("analyze_capture", str(capture.id))
    return CaptureOut(
        id=capture.id,
        original_filename=capture.original_filename,
        size_bytes=capture.size_bytes,
        source=capture.source,
        status=capture.status,
        created_at=capture.created_at,
        error_message=capture.error_message,
        has_csv=False,
    )
