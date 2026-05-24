from __future__ import annotations

import shutil
import uuid
from dataclasses import dataclass
from pathlib import Path

from fastapi import UploadFile

from meshhawk.config import settings
from meshhawk.core.exceptions import UnprocessableError


@dataclass(slots=True)
class StoredFile:
    path: Path
    size_bytes: int
    original_filename: str


class FileStorage:
    def __init__(self, root: Path | None = None, max_bytes: int | None = None) -> None:
        self.root = root or settings.upload_dir
        self.max_bytes = max_bytes if max_bytes is not None else settings.max_upload_bytes
        self.root.mkdir(parents=True, exist_ok=True)

    def _new_path(self, suffix: str) -> Path:
        key = uuid.uuid4().hex
        return self.root / f"{key}{suffix}"

    @staticmethod
    def _safe_suffix(filename: str | None) -> str:
        if not filename:
            return ""
        suffix = Path(filename).suffix.lower()
        return suffix if len(suffix) <= 16 else ""

    async def save_upload(self, upload: UploadFile, *, allowed_suffixes: set[str]) -> StoredFile:
        original = upload.filename or "capture"
        suffix = self._safe_suffix(original)
        if allowed_suffixes and suffix not in allowed_suffixes:
            raise UnprocessableError(
                f"Unsupported file type {suffix or '(none)'}. "
                f"Allowed: {', '.join(sorted(allowed_suffixes))}.",
            )

        target = self._new_path(suffix)
        written = 0
        chunk_size = 1 << 20
        try:
            with target.open("wb") as fh:
                while chunk := await upload.read(chunk_size):
                    written += len(chunk)
                    if written > self.max_bytes:
                        raise UnprocessableError(
                            f"File too large (>{settings.max_upload_mb} MB).",
                        )
                    fh.write(chunk)
        except Exception:
            target.unlink(missing_ok=True)
            raise

        if written == 0:
            target.unlink(missing_ok=True)
            raise UnprocessableError("Uploaded file is empty.")

        return StoredFile(path=target, size_bytes=written, original_filename=original)

    def write_bytes(self, suffix: str, payload: bytes) -> StoredFile:
        if len(payload) > self.max_bytes:
            raise UnprocessableError(f"Payload too large (>{settings.max_upload_mb} MB).")
        target = self._new_path(suffix)
        target.write_bytes(payload)
        return StoredFile(path=target, size_bytes=len(payload), original_filename=target.name)

    @staticmethod
    def remove(path: str | Path | None) -> None:
        if not path:
            return
        Path(path).unlink(missing_ok=True)

    @staticmethod
    def copy_to(path: str | Path, destination: Path) -> None:
        shutil.copy2(path, destination)
