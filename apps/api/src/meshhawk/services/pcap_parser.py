from __future__ import annotations

import asyncio
from dataclasses import dataclass, field
from pathlib import Path

from scapy.layers.dot11 import Dot11, Dot11QoS
from scapy.utils import PcapReader

from meshhawk.core.exceptions import CaptureParseError

_BROADCAST_MAC = "ff:ff:ff:ff:ff:ff"
_NULL_MAC = "00:00:00:00:00:00"
_DATA_FRAME_TYPE = 2


def _is_unicast(mac: str | None) -> bool:
    if not mac:
        return False
    mac = mac.lower()
    if mac in (_BROADCAST_MAC, _NULL_MAC):
        return False
    try:
        first_octet = int(mac[:2], 16)
    except ValueError:
        return False
    return (first_octet & 0x01) == 0


def _resolve_addresses(dot11: Dot11) -> tuple[str | None, str | None, str | None]:
    fc = int(getattr(dot11, "FCfield", 0) or 0)
    to_ds = bool(fc & 0x01)
    from_ds = bool(fc & 0x02)

    addr1 = getattr(dot11, "addr1", None)
    addr2 = getattr(dot11, "addr2", None)
    addr3 = getattr(dot11, "addr3", None)
    addr4 = getattr(dot11, "addr4", None)

    if not to_ds and not from_ds:
        return addr2, addr1, addr3
    if from_ds and not to_ds:
        return addr3, addr1, addr2
    if to_ds and not from_ds:
        return addr2, addr3, addr1
    return addr4, addr3, addr1 or addr2


@dataclass(slots=True)
class PcapStats:
    packet_count: int = 0
    qos_data_count: int = 0
    edges: list[tuple[str, str]] = field(default_factory=list)
    edge_bssid: dict[tuple[str, str], str] = field(default_factory=dict)
    bssids: set[str] = field(default_factory=set)


class PcapParser:
    @staticmethod
    def _parse_sync(path: Path) -> PcapStats:
        stats = PcapStats()
        seen: set[tuple[str, str]] = set()

        try:
            reader = PcapReader(str(path))
        except Exception as exc:
            raise CaptureParseError(f"Unable to open capture: {exc}") from exc

        try:
            with reader:
                for pkt in reader:
                    stats.packet_count += 1
                    if not pkt.haslayer(Dot11):
                        continue
                    dot11 = pkt[Dot11]
                    if dot11.type != _DATA_FRAME_TYPE:
                        continue
                    if not pkt.haslayer(Dot11QoS):
                        continue

                    sa, da, bssid = _resolve_addresses(dot11)
                    if not _is_unicast(sa) or not _is_unicast(da):
                        continue

                    src = sa.lower() if sa else None
                    dst = da.lower() if da else None
                    if not src or not dst or src == dst:
                        continue

                    stats.qos_data_count += 1
                    edge = (src, dst)
                    if edge in seen:
                        continue
                    seen.add(edge)
                    stats.edges.append(edge)
                    if bssid:
                        b = bssid.lower()
                        stats.bssids.add(b)
                        stats.edge_bssid[edge] = b
        except Exception as exc:
            raise CaptureParseError(f"Failed to parse capture: {exc}") from exc

        return stats

    async def parse(self, path: Path) -> PcapStats:
        return await asyncio.to_thread(self._parse_sync, path)
