from __future__ import annotations

from sqlalchemy import CheckConstraint, String
from sqlalchemy.orm import Mapped, mapped_column

from meshhawk.models.base import Base, TimestampMixin


class MacVendor(TimestampMixin, Base):
    __tablename__ = "mac_vendors"
    __table_args__ = (
        CheckConstraint("oui ~ '^[0-9a-f]{6}$'", name="oui_hex_format"),
    )

    oui: Mapped[str] = mapped_column(String(6), primary_key=True)
    vendor: Mapped[str | None] = mapped_column(String(255))

    def __repr__(self) -> str:
        return f"<MacVendor {self.oui}={self.vendor}>"
