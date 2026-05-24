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

    async def enable_monitor(self, interface: str) -> str:
        if os.geteuid() != 0:
            raise LiveCaptureUnavailableError(
                "Switching monitor mode requires root. Run the API with sudo."
            )
        if not _is_wireless(interface):
            raise LiveCaptureUnavailableError(
                f"Interface {interface!r} is not a wireless interface."
            )
        if shutil.which("airmon-ng") is not None:
            await self._run(["airmon-ng", "check", "kill"])
            stdout = await self._run(["airmon-ng", "start", interface])
            mon_iface = self._extract_airmon_iface(stdout, interface)
        else:
            if shutil.which("iw") is None:
                raise LiveCaptureUnavailableError(
                    "Neither `airmon-ng` nor `iw` was found in PATH."
                )
            mon_iface = f"{interface}mon"
            await self._run(["ip", "link", "set", interface, "down"])
            await self._run(["iw", "dev", interface, "set", "type", "monitor"])
            await self._run(["ip", "link", "set", interface, "up"])
            mon_iface = interface
        log.info("monitor_mode_enabled", iface=mon_iface)
        return mon_iface

    async def disable_monitor(self, interface: str) -> None:
        if os.geteuid() != 0:
            raise LiveCaptureUnavailableError(
                "Switching monitor mode requires root. Run the API with sudo."
            )
        original = interface[:-3] if interface.endswith("mon") else interface
        if shutil.which("airmon-ng") is not None:
            await self._run(["airmon-ng", "stop", interface])
        else:
            if shutil.which("iw") is None:
                raise LiveCaptureUnavailableError(
                    "Neither `airmon-ng` nor `iw` was found in PATH."
                )
            await self._run(["ip", "link", "set", interface, "down"])
            if interface.endswith("mon"):
                await self._run(["iw", "dev", interface, "del"])
            else:
                await self._run(["iw", "dev", interface, "set", "type", "managed"])
                await self._run(["ip", "link", "set", interface, "up"])
        if shutil.which("systemctl") is not None:
            try:
                await self._run(["systemctl", "restart", "NetworkManager"])
            except LiveCaptureUnavailableError as exc:
                log.warning("network_manager_restart_failed", error=str(exc))
        log.info("monitor_mode_disabled", iface=interface, original=original)

    @staticmethod
    def _extract_airmon_iface(stdout: str, requested: str) -> str:
        for line in stdout.splitlines():
            stripped = line.strip()
            for marker in ("monitor mode enabled on ", "monitor mode vif enabled on ", "monitor mode vif enabled for "):
                if marker in stripped:
                    return stripped.split(marker, 1)[1].strip().split()[0].rstrip(")").rstrip(":")
        return f"{requested}mon"

    @staticmethod
    async def _run(cmd: list[str]) -> str:
        try:
            proc = await asyncio.create_subprocess_exec(
                *cmd, stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.STDOUT
            )
            stdout, _ = await asyncio.wait_for(proc.communicate(), timeout=15)
        except TimeoutError as exc:
            raise LiveCaptureUnavailableError(f"{cmd[0]} timed out.") from exc
        except FileNotFoundError as exc:
            raise LiveCaptureUnavailableError(f"{cmd[0]}: command not found.") from exc
        output = stdout.decode("utf-8", errors="replace")
        if proc.returncode != 0:
            raise LiveCaptureUnavailableError(
                f"{' '.join(cmd)} failed (exit {proc.returncode}): {output.strip()[:200]}"
            )
        return output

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
