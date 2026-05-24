from __future__ import annotations

import asyncio
from dataclasses import dataclass, field
from pathlib import Path

from scapy.layers.dot11 import Dot11, Dot11Beacon, Dot11Elt, Dot11ProbeResp, Dot11QoS
from scapy.utils import PcapNgReader, PcapReader

from meshhawk.core.exceptions import CaptureParseError

_BROADCAST_MAC = "ff:ff:ff:ff:ff:ff"
_NULL_MAC = "00:00:00:00:00:00"
_DATA_FRAME_TYPE = 2

_PCAPNG_MAGIC = b"\x0a\x0d\x0d\x0a"
_PCAP_MAGICS = (b"\xa1\xb2\xc3\xd4", b"\xd4\xc3\xb2\xa1", b"\xa1\xb2\x3c\x4d", b"\x4d\x3c\xb2\xa1")
_KNOWN_NON_WIFI = {
    b"btsn": "Bluetooth HCI snoop capture (btsnoop). MeshHawk analyzes 802.11 WiFi captures only.",
    b"erf\x00": "Endace ERF capture. MeshHawk supports libpcap / pcapng (802.11 WiFi).",
    b"\x55\x80\x47\x00": "Microsoft Network Monitor capture. MeshHawk supports libpcap / pcapng.",
}


def _detect_format(path: Path) -> tuple[str, bytes]:
    with path.open("rb") as fh:
        magic = fh.read(4)
    if magic == _PCAPNG_MAGIC:
        return "pcapng", magic
    if magic in _PCAP_MAGICS:
        return "pcap", magic
    if magic in _KNOWN_NON_WIFI:
        raise CaptureParseError(_KNOWN_NON_WIFI[magic])
    return "unknown", magic


def _open_reader(path: Path):
    fmt, magic = _detect_format(path)
    readers = (
        [PcapNgReader, PcapReader]
        if fmt == "pcapng"
        else [PcapReader, PcapNgReader]
        if fmt == "pcap"
        else [PcapReader, PcapNgReader]
    )
    last_error: Exception | None = None
    for cls in readers:
        try:
            return cls(str(path))
        except Exception as exc:
            last_error = exc
            continue
    if fmt == "unknown":
        raise CaptureParseError(
            f"Unrecognized capture format (magic bytes: {magic.hex()}). "
            f"Expected libpcap or pcapng.",
        ) from last_error
    raise CaptureParseError(f"Unable to open capture: {last_error}") from last_error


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
    wlan_frame_count: int = 0
    qos_data_count: int = 0
    edges: list[tuple[str, str]] = field(default_factory=list)
    edge_bssid: dict[tuple[str, str], str] = field(default_factory=dict)
    bssids: set[str] = field(default_factory=set)
    essid_by_bssid: dict[str, str] = field(default_factory=dict)


def _extract_essid(pkt) -> str | None:
    layer = pkt.getlayer(Dot11Elt)
    while layer is not None:
        if getattr(layer, "ID", None) == 0:
            try:
                value = bytes(layer.info)
            except Exception:
                value = b""
            try:
                decoded = value.decode("utf-8", errors="replace").strip()
            except Exception:
                decoded = ""
            if decoded and not all(ch == "\x00" for ch in decoded):
                return decoded
            return None
        layer = layer.payload.getlayer(Dot11Elt) if hasattr(layer, "payload") else None
    return None


class PcapParser:
    @staticmethod
    def _parse_sync(path: Path) -> PcapStats:
        stats = PcapStats()
        seen: set[tuple[str, str]] = set()

        reader = _open_reader(path)

        try:
            with reader:
                for pkt in reader:
                    stats.packet_count += 1
                    if not pkt.haslayer(Dot11):
                        continue
                    dot11 = pkt[Dot11]
                    stats.wlan_frame_count += 1

                    if pkt.haslayer(Dot11Beacon) or pkt.haslayer(Dot11ProbeResp):
                        bssid_mgmt = getattr(dot11, "addr3", None) or getattr(dot11, "addr2", None)
                        if bssid_mgmt and _is_unicast(bssid_mgmt):
                            essid = _extract_essid(pkt)
                            if essid:
                                stats.essid_by_bssid.setdefault(bssid_mgmt.lower(), essid)
                        continue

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

        if stats.packet_count > 0 and stats.wlan_frame_count == 0:
            raise CaptureParseError(
                "Capture has no 802.11 frames at all — this doesn't look like a WiFi capture. "
                "Either the file is from another medium (Ethernet, Bluetooth, USB), or it was "
                "recorded without monitor mode (which strips 802.11 headers).",
            )

        return stats

    async def parse(self, path: Path) -> PcapStats:
        return await asyncio.to_thread(self._parse_sync, path)
