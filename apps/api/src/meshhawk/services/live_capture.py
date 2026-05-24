from __future__ import annotations

import asyncio
import os
import shutil
import socket
from contextlib import suppress
from dataclasses import dataclass
from pathlib import Path

from meshhawk.core.exceptions import LiveCaptureUnavailableError
from meshhawk.core.logging import get_logger
from meshhawk.services.storage import FileStorage, StoredFile

log = get_logger(__name__)


@dataclass(slots=True)
class CaptureCapability:
    available: bool
    interfaces: list[str]
    reason: str | None = None


class LiveCaptureService:
    def __init__(self, storage: FileStorage) -> None:
        self.storage = storage

    def capability(self) -> CaptureCapability:
        if os.name != "posix":
            return CaptureCapability(False, [], "Live capture requires a POSIX host.")
        if shutil.which("ip") is None and shutil.which("iw") is None:
            return CaptureCapability(False, [], "Neither `ip` nor `iw` found in PATH.")
        interfaces = self._monitor_interfaces()
        if not interfaces:
            return CaptureCapability(
                False,
                [],
                "No interface in monitor mode. Run e.g. `airmon-ng start wlan0`.",
            )
        if os.geteuid() != 0:
            return CaptureCapability(
                False,
                interfaces,
                "Live capture requires root privileges (run the API with sudo).",
            )
        return CaptureCapability(True, interfaces)

    @staticmethod
    def _monitor_interfaces() -> list[str]:
        from scapy.arch import get_if_list

        candidates: list[str] = []
        for iface in get_if_list():
            try:
                with open(f"/sys/class/net/{iface}/type") as fh:
                    iface_type = fh.read().strip()
            except OSError:
                continue
            if iface_type == "803":
                candidates.append(iface)
        return candidates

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
