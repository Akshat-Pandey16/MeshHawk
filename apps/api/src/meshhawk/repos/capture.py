from __future__ import annotations

import uuid
from dataclasses import dataclass

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from meshhawk.models import Capture, CaptureSource, CaptureStatus


@dataclass(slots=True)
class CaptureRepo:
    session: AsyncSession

    async def get_for_user(self, capture_id: uuid.UUID, user_id: uuid.UUID) -> Capture | None:
        stmt = (
            select(Capture)
            .options(joinedload(Capture.analysis))
            .where(Capture.id == capture_id, Capture.user_id == user_id)
        )
        return (await self.session.scalars(stmt)).unique().one_or_none()

    async def list_for_user(
        self, user_id: uuid.UUID, *, limit: int = 100, offset: int = 0
    ) -> list[Capture]:
        stmt = (
            select(Capture)
            .where(Capture.user_id == user_id)
            .order_by(Capture.created_at.desc())
            .limit(limit)
            .offset(offset)
        )
        return list((await self.session.scalars(stmt)).all())

    async def create(
        self,
        *,
        user_id: uuid.UUID,
        original_filename: str,
        storage_path: str,
        csv_storage_path: str | None,
        size_bytes: int,
        source: CaptureSource,
    ) -> Capture:
        capture = Capture(
            user_id=user_id,
            original_filename=original_filename,
            storage_path=storage_path,
            csv_storage_path=csv_storage_path,
            size_bytes=size_bytes,
            source=source,
            status=CaptureStatus.PENDING,
        )
        self.session.add(capture)
        await self.session.flush()
        await self.session.refresh(capture)
        return capture

    async def set_status(
        self,
        capture: Capture,
        status: CaptureStatus,
        *,
        error_message: str | None = None,
    ) -> None:
        capture.status = status
        if error_message is not None:
            capture.error_message = error_message
        await self.session.flush()

    async def rename(self, capture: Capture, name: str) -> Capture:
        capture.original_filename = name.strip()
        await self.session.flush()
        await self.session.refresh(capture)
        return capture

    async def delete(self, capture: Capture) -> None:
        await self.session.delete(capture)
        await self.session.flush()
