from __future__ import annotations

import uuid
from enum import StrEnum

from sqlalchemy import BigInteger, CheckConstraint, ForeignKey, Index, String
from sqlalchemy.dialects.postgresql import ENUM, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from meshhawk.models.base import Base, TimestampMixin, UUIDPKMixin


class CaptureSource(StrEnum):
    UPLOAD = "upload"
    LIVE = "live"


class CaptureStatus(StrEnum):
    PENDING = "pending"
    ANALYZING = "analyzing"
    READY = "ready"
    FAILED = "failed"


_capture_source_enum = ENUM(
    CaptureSource,
    name="capture_source",
    values_callable=lambda enum: [e.value for e in enum],
)
_capture_status_enum = ENUM(
    CaptureStatus,
    name="capture_status",
    values_callable=lambda enum: [e.value for e in enum],
)


class Capture(UUIDPKMixin, TimestampMixin, Base):
    __tablename__ = "captures"
    __table_args__ = (
        CheckConstraint("size_bytes > 0", name="size_bytes_positive"),
        CheckConstraint("char_length(original_filename) > 0", name="filename_not_empty"),
        Index(
            "ix_captures_user_id_created_at",
            "user_id",
            "created_at",
            postgresql_ops={"created_at": "DESC"},
        ),
        Index("ix_captures_user_id_status", "user_id", "status"),
        Index("ix_captures_status", "status"),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )
    original_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    storage_path: Mapped[str] = mapped_column(String(1024), nullable=False, unique=True)
    csv_storage_path: Mapped[str | None] = mapped_column(String(1024))
    size_bytes: Mapped[int] = mapped_column(BigInteger, nullable=False)
    source: Mapped[CaptureSource] = mapped_column(
        _capture_source_enum,
        nullable=False,
        default=CaptureSource.UPLOAD,
        server_default=CaptureSource.UPLOAD.value,
    )
    status: Mapped[CaptureStatus] = mapped_column(
        _capture_status_enum,
        nullable=False,
        default=CaptureStatus.PENDING,
        server_default=CaptureStatus.PENDING.value,
    )
    error_message: Mapped[str | None] = mapped_column(String(1024))

    user: Mapped["User"] = relationship(back_populates="captures")  # noqa: F821
    analysis: Mapped["Analysis | None"] = relationship(  # noqa: F821
        back_populates="capture",
        uselist=False,
        cascade="all, delete-orphan",
        passive_deletes=True,
    )

    def __repr__(self) -> str:
        return f"<Capture {self.original_filename} status={self.status}>"
