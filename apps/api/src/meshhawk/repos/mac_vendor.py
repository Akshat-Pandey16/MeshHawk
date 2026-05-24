from __future__ import annotations

from collections.abc import Iterable
from dataclasses import dataclass

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from meshhawk.models import MacVendor


@dataclass(slots=True)
class MacVendorRepo:
    session: AsyncSession

    async def get_many(self, ouis: Iterable[str]) -> dict[str, str | None]:
        ouis = list({o for o in ouis})
        if not ouis:
            return {}
        stmt = select(MacVendor).where(MacVendor.oui.in_(ouis))
        rows = (await self.session.scalars(stmt)).all()
        return {row.oui: row.vendor for row in rows}

    async def upsert_many(self, items: dict[str, str | None]) -> None:
        if not items:
            return
        stmt = insert(MacVendor).values(
            [{"oui": oui, "vendor": vendor} for oui, vendor in items.items()]
        )
        stmt = stmt.on_conflict_do_update(
            index_elements=[MacVendor.oui],
            set_={"vendor": stmt.excluded.vendor},
        )
        await self.session.execute(stmt)
        await self.session.flush()
