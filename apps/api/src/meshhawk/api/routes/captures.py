from __future__ import annotations

import uuid

from fastapi import APIRouter, File, Query, UploadFile, status
from fastapi.responses import FileResponse

from meshhawk.api.deps import (
    CaptureRepoDep,
    CurrentUser,
    FileStorageDep,
    RedisQueueDep,
)
from meshhawk.core.exceptions import NotFoundError, UnprocessableError
from meshhawk.db import SessionDep
from meshhawk.models import Capture, CaptureSource
from meshhawk.schemas import CaptureListItem, CaptureOut, CaptureUpdate

router = APIRouter(prefix="/captures", tags=["captures"])

_PCAP_SUFFIXES = {".pcap", ".pcapng", ".cap"}
_CSV_SUFFIXES = {".csv"}


def _to_capture_out(capture: Capture) -> CaptureOut:
    return CaptureOut(
        id=capture.id,
        original_filename=capture.original_filename,
        size_bytes=capture.size_bytes,
        source=capture.source,
        status=capture.status,
        created_at=capture.created_at,
        error_message=capture.error_message,
        has_csv=capture.csv_storage_path is not None,
    )


@router.get("", response_model=list[CaptureListItem])
async def list_captures(
    current_user: CurrentUser,
    captures: CaptureRepoDep,
    limit: int = Query(default=100, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
) -> list[CaptureListItem]:
    rows = await captures.list_for_user(current_user.id, limit=limit, offset=offset)
    return [CaptureListItem.model_validate(c) for c in rows]


@router.get("/{capture_id}", response_model=CaptureOut)
async def get_capture(
    capture_id: uuid.UUID,
    current_user: CurrentUser,
    captures: CaptureRepoDep,
) -> CaptureOut:
    capture = await captures.get_for_user(capture_id, current_user.id)
    if capture is None:
        raise NotFoundError("Capture not found.")
    return _to_capture_out(capture)


@router.post("", response_model=CaptureOut, status_code=status.HTTP_201_CREATED)
async def upload_capture(
    current_user: CurrentUser,
    captures: CaptureRepoDep,
    storage: FileStorageDep,
    session: SessionDep,
    queue: RedisQueueDep,
    pcap: UploadFile = File(...),
    csv: UploadFile | None = File(default=None),
) -> CaptureOut:
    stored_pcap = await storage.save_upload(pcap, allowed_suffixes=_PCAP_SUFFIXES)
    stored_csv = None
    try:
        if csv is not None and (csv.filename or "").strip():
            stored_csv = await storage.save_upload(csv, allowed_suffixes=_CSV_SUFFIXES)
    except Exception:
        storage.remove(stored_pcap.path)
        raise

    try:
        capture = await captures.create(
            user_id=current_user.id,
            original_filename=stored_pcap.original_filename,
            storage_path=str(stored_pcap.path),
            csv_storage_path=str(stored_csv.path) if stored_csv else None,
            size_bytes=stored_pcap.size_bytes,
            source=CaptureSource.UPLOAD,
        )
        await session.commit()
    except Exception:
        storage.remove(stored_pcap.path)
        if stored_csv:
            storage.remove(stored_csv.path)
        raise

    await queue.enqueue_job("analyze_capture", str(capture.id))
    return _to_capture_out(capture)


@router.patch("/{capture_id}", response_model=CaptureOut)
async def rename_capture(
    capture_id: uuid.UUID,
    payload: CaptureUpdate,
    current_user: CurrentUser,
    captures: CaptureRepoDep,
    session: SessionDep,
) -> CaptureOut:
    capture = await captures.get_for_user(capture_id, current_user.id)
    if capture is None:
        raise NotFoundError("Capture not found.")
    await captures.rename(capture, payload.original_filename)
    await session.commit()
    return _to_capture_out(capture)


@router.delete("/{capture_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_capture(
    capture_id: uuid.UUID,
    current_user: CurrentUser,
    captures: CaptureRepoDep,
    storage: FileStorageDep,
    session: SessionDep,
) -> None:
    capture = await captures.get_for_user(capture_id, current_user.id)
    if capture is None:
        raise NotFoundError("Capture not found.")
    storage.remove(capture.storage_path)
    storage.remove(capture.csv_storage_path)
    await captures.delete(capture)
    await session.commit()


@router.get("/{capture_id}/file")
async def download_capture(
    capture_id: uuid.UUID,
    current_user: CurrentUser,
    captures: CaptureRepoDep,
) -> FileResponse:
    capture = await captures.get_for_user(capture_id, current_user.id)
    if capture is None:
        raise NotFoundError("Capture not found.")
    return FileResponse(
        capture.storage_path,
        media_type="application/vnd.tcpdump.pcap",
        filename=capture.original_filename,
    )


@router.get("/{capture_id}/csv")
async def download_csv(
    capture_id: uuid.UUID,
    current_user: CurrentUser,
    captures: CaptureRepoDep,
) -> FileResponse:
    capture = await captures.get_for_user(capture_id, current_user.id)
    if capture is None:
        raise NotFoundError("Capture not found.")
    if not capture.csv_storage_path:
        raise UnprocessableError("This capture has no CSV attached.")
    return FileResponse(
        capture.csv_storage_path,
        media_type="text/csv",
        filename=f"{capture.original_filename}.csv",
    )
