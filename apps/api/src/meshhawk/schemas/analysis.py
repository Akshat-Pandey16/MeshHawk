from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class MacEntry(BaseModel):
    mac: str
    vendor: str | None = None


class ComponentSummary(BaseModel):
    index: int
    node_count: int
    edge_count: int
    density: float
    diameter: int | None
    is_mesh: bool
    bssids: list[str] = Field(default_factory=list)


class ComponentResult(ComponentSummary):
    nodes: list[MacEntry]
    edges: list[tuple[str, str]]


class GraphResult(BaseModel):
    nodes: list[MacEntry]
    edges: list[tuple[str, str]]
    components: list[ComponentResult]
    csv_first_section: list[dict[str, str]] = Field(default_factory=list)
    csv_second_section: list[dict[str, str]] = Field(default_factory=list)


class AnalysisOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    capture_id: uuid.UUID
    packet_count: int
    node_count: int
    edge_count: int
    component_count: int
    mesh_component_count: int
    analysis_ms: int
    created_at: datetime
    result: GraphResult
