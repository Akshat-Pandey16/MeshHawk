from __future__ import annotations

import uuid

from sqlalchemy import CheckConstraint, ForeignKey, Index, Integer
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from meshhawk.models.base import Base, TimestampMixin, UUIDPKMixin


class Analysis(UUIDPKMixin, TimestampMixin, Base):
    __tablename__ = "analyses"
    __table_args__ = (
        CheckConstraint("packet_count >= 0", name="packet_count_nonneg"),
        CheckConstraint("node_count >= 0", name="node_count_nonneg"),
        CheckConstraint("edge_count >= 0", name="edge_count_nonneg"),
        CheckConstraint("component_count >= 0", name="component_count_nonneg"),
        CheckConstraint(
            "mesh_component_count >= 0 AND mesh_component_count <= component_count",
            name="mesh_le_component_count",
        ),
        CheckConstraint("analysis_ms >= 0", name="analysis_ms_nonneg"),
        Index("ix_analyses_mesh_component_count", "mesh_component_count"),
        Index("ix_analyses_result_gin", "result", postgresql_using="gin"),
    )

    capture_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("captures.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
    )

    packet_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    node_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    edge_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    component_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    mesh_component_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    analysis_ms: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")

    result: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict, server_default="{}")

    capture: Mapped["Capture"] = relationship(back_populates="analysis")  # noqa: F821

    def __repr__(self) -> str:
        return f"<Analysis capture={self.capture_id} nodes={self.node_count}>"
