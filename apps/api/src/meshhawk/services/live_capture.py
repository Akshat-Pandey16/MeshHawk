from __future__ import annotations

import asyncio
import os
import shutil
import socket
import subprocess
from contextlib import suppress
from dataclasses import dataclass
from pathlib import Path

from meshhawk.core.exceptions import LiveCaptureUnavailableError
from meshhawk.core.logging import get_logger
from meshhawk.services.storage import FileStorage, StoredFile

log = get_logger(__name__)

_MONITOR_TYPES = {"801", "802", "803", "824"}


@dataclass(slots=True)
class CaptureCapability:
    available: bool
    interfaces: list[str]
    wireless_interfaces: list[str]
    needs_root: bool
    reason: str | None = None


def _read_iface_type(iface: str) -> str | None:
    try:
        with open(f"/sys/class/net/{iface}/type") as fh:
            return fh.read().strip()
    except OSError:
        return None


def _is_wireless(iface: str) -> bool:
    return os.path.isdir(f"/sys/class/net/{iface}/phy80211") or os.path.isdir(
        f"/sys/class/net/{iface}/wireless"
    )


def _iw_mode(iface: str) -> str | None:
    iw = shutil.which("iw")
    if iw is None:
        return None
    try:
        result = subprocess.run(
            [iw, "dev", iface, "info"],
            capture_output=True,
            text=True,
            timeout=2,
            check=False,
        )
    except Exception:
        return None
    for line in result.stdout.splitlines():
        line = line.strip()
        if line.startswith("type "):
            return line.split(None, 1)[1].strip().lower()
    return None


def _list_interfaces() -> list[str]:
    try:
        return sorted(os.listdir("/sys/class/net"))
    except OSError:
        return []


def _classify(iface: str) -> str | None:
    if not _is_wireless(iface):
        return None
    mode = _iw_mode(iface)
    if mode == "monitor":
        return "monitor"
    iface_type = _read_iface_type(iface)
    if iface_type in _MONITOR_TYPES:
        return "monitor"
    if mode is None and iface.endswith("mon"):
        return "monitor"
    return "wireless"


class LiveCaptureService:
    def __init__(self, storage: FileStorage) -> None:
        self.storage = storage

    def capability(self) -> CaptureCapability:
        if os.name != "posix":
            return CaptureCapability(
                False, [], [], False, "Live capture requires a Linux host."
            )
        if shutil.which("ip") is None and shutil.which("iw") is None:
            return CaptureCapability(
                False, [], [], False, "Neither `ip` nor `iw` was found in PATH."
            )

        monitor: list[str] = []
        wireless: list[str] = []
        for iface in _list_interfaces():
            kind = _classify(iface)
            if kind == "monitor":
                monitor.append(iface)
            elif kind == "wireless":
                wireless.append(iface)

        needs_root = os.geteuid() != 0

        if not monitor:
            hint = ", ".join(wireless) if wireless else "your wireless interface"
            reason = (
                "No interface is currently in 802.11 monitor mode. "
                f"To enable, put {hint} into monitor mode (requires root); "
                "for example with `airmon-ng start <iface>` or `iw dev <iface> set type monitor`. "
                "Doing this disconnects the interface from any WiFi network."
            )
            return CaptureCapability(False, [], wireless, needs_root, reason)

        if needs_root:
            return CaptureCapability(
                False,
                monitor,
                wireless,
                True,
                "A monitor-mode interface was detected, but live capture requires running "
                "the API as root (e.g. `sudo -E uv run uvicorn meshhawk.main:app`).",
            )

        return CaptureCapability(True, monitor, wireless, False)

    async def capture(self, interface: str, duration_seconds: int) -> StoredFile:
        cap = self.capability()
        if not cap.available:
            raise LiveCaptureUnavailableError(cap.reason or "Live capture unavailable.")
        if interface not in cap.interfaces:
            raise LiveCaptureUnavailableError(
                f"Interface {interface!r} is not in monitor mode. "
                f"Available: {', '.join(cap.interfaces) or 'none'}.",
            )

        target = self.storage._new_path(".pcap")
        await asyncio.to_thread(self._sniff, interface, duration_seconds, target)

        size = target.stat().st_size
        if size == 0:
            with suppress(FileNotFoundError):
                target.unlink()
            raise LiveCaptureUnavailableError("Capture produced no packets.")

        return StoredFile(
            path=target,
            size_bytes=size,
            original_filename=f"{socket.gethostname()}-{interface}.pcap",
        )

    @staticmethod
    def _sniff(interface: str, duration: int, output: Path) -> None:
        from scapy.sendrecv import sniff
        from scapy.utils import wrpcap

        packets = sniff(iface=interface, timeout=duration, store=True)
        wrpcap(str(output), packets)
