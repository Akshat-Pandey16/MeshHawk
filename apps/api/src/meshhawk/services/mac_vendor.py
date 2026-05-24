from __future__ import annotations

import asyncio
from collections.abc import Iterable
from dataclasses import dataclass

import httpx

from meshhawk.core.logging import get_logger
from meshhawk.repos import MacVendorRepo

log = get_logger(__name__)

_VENDOR_API = "https://api.macvendors.com"
_BATCH_CONCURRENCY = 4
_TIMEOUT = httpx.Timeout(3.0, connect=2.0)


def _oui_from_mac(mac: str) -> str | None:
    cleaned = mac.replace(":", "").replace("-", "").lower()
    return cleaned[:6] if len(cleaned) >= 6 else None


@dataclass(slots=True)
class MacVendorService:
    repo: MacVendorRepo
    http: httpx.AsyncClient | None = None

    async def lookup(self, macs: Iterable[str]) -> dict[str, str | None]:
        oui_by_mac: dict[str, str | None] = {}
        ouis: set[str] = set()
        for mac in macs:
            oui = _oui_from_mac(mac)
            oui_by_mac[mac] = oui
            if oui:
                ouis.add(oui)

        cached = await self.repo.get_many(ouis)
        missing = ouis - cached.keys()

        if missing:
            fetched = await self._fetch_many(missing)
            await self.repo.upsert_many(fetched)
            cached.update(fetched)

        return {mac: cached.get(oui) if oui else None for mac, oui in oui_by_mac.items()}

    async def _fetch_many(self, ouis: Iterable[str]) -> dict[str, str | None]:
        semaphore = asyncio.Semaphore(_BATCH_CONCURRENCY)
        owns_client = self.http is None
        client = self.http or httpx.AsyncClient(timeout=_TIMEOUT)

        async def fetch(oui: str) -> tuple[str, str | None]:
            async with semaphore:
                try:
                    response = await client.get(f"{_VENDOR_API}/{oui}")
                    if response.status_code == 200:
                        return oui, response.text.strip() or None
                except httpx.HTTPError as exc:
                    log.warning("vendor_lookup_failed", oui=oui, error=str(exc))
                return oui, None

        try:
            results = await asyncio.gather(*(fetch(o) for o in ouis))
        finally:
            if owns_client:
                await client.aclose()

        return dict(results)
