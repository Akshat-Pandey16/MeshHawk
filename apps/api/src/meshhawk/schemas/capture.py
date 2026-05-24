from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from meshhawk.models.capture import CaptureSource, CaptureStatus


class CaptureListItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    original_filename: str
    size_bytes: int
    source: CaptureSource
    status: CaptureStatus
    created_at: datetime


class CaptureOut(CaptureListItem):
    error_message: str | None = None
    has_csv: bool = False


class LiveCaptureRequest(BaseModel):
    interface: str = Field(description="Network interface in monitor mode (e.g. wlan0mon).")
    duration_seconds: int = Field(gt=0, le=300)
    name: str | None = Field(default=None, max_length=255)


class CaptureUpdate(BaseModel):
    original_filename: str = Field(min_length=1, max_length=255)
