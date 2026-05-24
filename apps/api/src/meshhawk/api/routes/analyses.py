from __future__ import annotations

import asyncio
import uuid

from fastapi import APIRouter, Response, status

from meshhawk.api.deps import (
    AnalysisRepoDep,
    CaptureRepoDep,
    CurrentUser,
    RedisQueueDep,
)
from meshhawk.core.exceptions import NotFoundError
from meshhawk.db import SessionDep
from meshhawk.models import CaptureStatus
from meshhawk.schemas import AnalysisOut, GraphResult
from meshhawk.services.report import generate_pdf, report_filename

router = APIRouter(prefix="/analyses", tags=["analyses"])


@router.get("/by-capture/{capture_id}", response_model=AnalysisOut)
async def get_analysis(
    capture_id: uuid.UUID,
    current_user: CurrentUser,
    captures: CaptureRepoDep,
    analyses: AnalysisRepoDep,
) -> AnalysisOut:
    capture = await captures.get_for_user(capture_id, current_user.id)
    if capture is None:
        raise NotFoundError("Capture not found.")
    analysis = await analyses.get_by_capture(capture_id)
    if analysis is None:
        raise NotFoundError("Analysis not ready yet.")
    return AnalysisOut(
        id=analysis.id,
        capture_id=analysis.capture_id,
        packet_count=analysis.packet_count,
        node_count=analysis.node_count,
        edge_count=analysis.edge_count,
        component_count=analysis.component_count,
        mesh_component_count=analysis.mesh_component_count,
        analysis_ms=analysis.analysis_ms,
        created_at=analysis.created_at,
        result=GraphResult.model_validate(analysis.result),
    )


@router.get(
    "/by-capture/{capture_id}/report.pdf",
    response_class=Response,
    responses={200: {"content": {"application/pdf": {}}}},
)
async def get_report_pdf(
    capture_id: uuid.UUID,
    current_user: CurrentUser,
    captures: CaptureRepoDep,
    analyses: AnalysisRepoDep,
) -> Response:
    capture = await captures.get_for_user(capture_id, current_user.id)
    if capture is None:
        raise NotFoundError("Capture not found.")
    analysis = await analyses.get_by_capture(capture_id)
    if analysis is None:
        raise NotFoundError("Analysis not ready yet.")

    pdf = await asyncio.to_thread(generate_pdf, analysis, capture)
    filename = report_filename(capture)
    return Response(
        content=pdf,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Cache-Control": "no-store",
        },
    )


@router.post(
    "/by-capture/{capture_id}/rerun",
    status_code=status.HTTP_202_ACCEPTED,
)
async def rerun_analysis(
    capture_id: uuid.UUID,
    current_user: CurrentUser,
    captures: CaptureRepoDep,
    queue: RedisQueueDep,
    session: SessionDep,
) -> dict[str, str]:
    capture = await captures.get_for_user(capture_id, current_user.id)
    if capture is None:
        raise NotFoundError("Capture not found.")
    await captures.set_status(capture, CaptureStatus.PENDING, error_message=None)
    await session.commit()
    await queue.enqueue_job("analyze_capture", str(capture.id))
    return {"status": "scheduled"}
