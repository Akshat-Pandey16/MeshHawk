from __future__ import annotations

import uuid
from dataclasses import dataclass

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from meshhawk.models import Analysis


@dataclass(slots=True)
class AnalysisRepo:
    session: AsyncSession

    async def get_by_capture(self, capture_id: uuid.UUID) -> Analysis | None:
        stmt = select(Analysis).where(Analysis.capture_id == capture_id)
        return (await self.session.scalars(stmt)).one_or_none()

    async def upsert(
        self,
        *,
        capture_id: uuid.UUID,
        packet_count: int,
        node_count: int,
        edge_count: int,
        component_count: int,
        mesh_component_count: int,
        analysis_ms: int,
        result: dict,
    ) -> Analysis:
        stmt = (
            insert(Analysis)
            .values(
                capture_id=capture_id,
                packet_count=packet_count,
                node_count=node_count,
                edge_count=edge_count,
                component_count=component_count,
                mesh_component_count=mesh_component_count,
                analysis_ms=analysis_ms,
                result=result,
            )
            .on_conflict_do_update(
                index_elements=[Analysis.capture_id],
                set_={
                    "packet_count": packet_count,
                    "node_count": node_count,
                    "edge_count": edge_count,
                    "component_count": component_count,
                    "mesh_component_count": mesh_component_count,
                    "analysis_ms": analysis_ms,
                    "result": result,
                },
            )
            .returning(Analysis)
        )
        analysis = (await self.session.scalars(stmt)).one()
        await self.session.flush()
        return analysis
