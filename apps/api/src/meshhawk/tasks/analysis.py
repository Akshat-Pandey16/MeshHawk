from __future__ import annotations

import uuid
from typing import Any

from sqlalchemy import select

from meshhawk.core.logging import get_logger
from meshhawk.db import session_scope
from meshhawk.models import Capture
from meshhawk.repos import AnalysisRepo, CaptureRepo, MacVendorRepo
from meshhawk.services import (
    AnalysisPipeline,
    GraphAnalyzer,
    MacVendorService,
    PcapParser,
)

log = get_logger(__name__)


async def analyze_capture(ctx: dict[str, Any], capture_id: str) -> dict[str, Any]:
    cap_uuid = uuid.UUID(capture_id)
    async with session_scope() as session:
        capture = (
            await session.scalars(select(Capture).where(Capture.id == cap_uuid))
        ).one_or_none()
        if capture is None:
            log.warning("analysis_task_missing_capture", capture_id=capture_id)
            return {"status": "missing"}

        pipeline = AnalysisPipeline(
            capture_repo=CaptureRepo(session=session),
            analysis_repo=AnalysisRepo(session=session),
            mac_vendor=MacVendorService(repo=MacVendorRepo(session=session)),
            parser=PcapParser(),
            analyzer=GraphAnalyzer(),
        )
        analysis = await pipeline.run(capture)
        return {
            "status": "ok",
            "capture_id": capture_id,
            "analysis_id": str(analysis.id),
            "nodes": analysis.node_count,
            "components": analysis.component_count,
            "mesh_components": analysis.mesh_component_count,
        }
