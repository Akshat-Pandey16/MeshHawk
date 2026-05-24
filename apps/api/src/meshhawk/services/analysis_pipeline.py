from __future__ import annotations

import time
from dataclasses import dataclass
from pathlib import Path

from meshhawk.core.exceptions import CaptureParseError
from meshhawk.core.logging import get_logger
from meshhawk.models import Analysis, Capture, CaptureStatus
from meshhawk.repos import AnalysisRepo, CaptureRepo
from meshhawk.schemas.analysis import (
    ComponentResult,
    GraphResult,
    MacEntry,
)
from meshhawk.services.csv_parser import parse_airodump_csv
from meshhawk.services.graph_analyzer import GraphAnalyzer, GraphMetrics
from meshhawk.services.mac_vendor import MacVendorService
from meshhawk.services.pcap_parser import PcapParser

log = get_logger(__name__)


@dataclass(slots=True)
class AnalysisPipeline:
    capture_repo: CaptureRepo
    analysis_repo: AnalysisRepo
    mac_vendor: MacVendorService
    parser: PcapParser
    analyzer: GraphAnalyzer

    async def run(self, capture: Capture) -> Analysis:
        await self.capture_repo.set_status(capture, CaptureStatus.ANALYZING, error_message=None)
        started = time.perf_counter()
        try:
            stats = await self.parser.parse(Path(capture.storage_path))
            metrics = self.analyzer.analyze(stats)
            vendors = await self.mac_vendor.lookup(metrics.nodes)
            csv_sections = self._load_csv(capture.csv_storage_path)

            def _entry(mac: str) -> MacEntry:
                return MacEntry(
                    mac=mac,
                    vendor=vendors.get(mac),
                    essid=stats.essid_by_bssid.get(mac),
                )

            result = GraphResult(
                nodes=[_entry(mac) for mac in metrics.nodes],
                edges=metrics.edges,
                components=[
                    ComponentResult(
                        index=c.index,
                        node_count=len(c.nodes),
                        edge_count=len(c.edges),
                        density=c.density,
                        diameter=c.diameter,
                        is_mesh=c.is_mesh,
                        bssids=c.bssids,
                        nodes=[_entry(mac) for mac in c.nodes],
                        edges=c.edges,
                    )
                    for c in metrics.components
                ],
                csv_first_section=csv_sections.networks if csv_sections else [],
                csv_second_section=csv_sections.stations if csv_sections else [],
            )

            elapsed_ms = int((time.perf_counter() - started) * 1000)
            analysis = await self.analysis_repo.upsert(
                capture_id=capture.id,
                packet_count=stats.packet_count,
                node_count=metrics.node_count,
                edge_count=metrics.edge_count,
                component_count=metrics.component_count,
                mesh_component_count=metrics.mesh_component_count,
                analysis_ms=elapsed_ms,
                result=result.model_dump(mode="json"),
            )
            await self.capture_repo.set_status(capture, CaptureStatus.READY, error_message=None)
            log.info(
                "analysis_complete",
                capture_id=str(capture.id),
                nodes=metrics.node_count,
                components=metrics.component_count,
                mesh=metrics.mesh_component_count,
                elapsed_ms=elapsed_ms,
            )
            return analysis
        except CaptureParseError as exc:
            await self.capture_repo.set_status(
                capture,
                CaptureStatus.FAILED,
                error_message=str(exc),
            )
            raise
        except Exception as exc:
            await self.capture_repo.set_status(
                capture,
                CaptureStatus.FAILED,
                error_message=f"Unexpected analysis error: {exc}",
            )
            log.exception("analysis_failed", capture_id=str(capture.id))
            raise

    @staticmethod
    def _load_csv(csv_path: str | None):
        if not csv_path:
            return None
        path = Path(csv_path)
        if not path.exists():
            return None
        return parse_airodump_csv(path.read_bytes())

    @staticmethod
    def _aggregate_metrics(metrics: GraphMetrics) -> dict[str, int]:
        return {
            "node_count": metrics.node_count,
            "edge_count": metrics.edge_count,
            "component_count": metrics.component_count,
            "mesh_component_count": metrics.mesh_component_count,
        }
