from __future__ import annotations

from meshhawk.services.graph_analyzer import GraphAnalyzer
from meshhawk.services.pcap_parser import PcapStats


def _stats(edges: list[tuple[str, str]]) -> PcapStats:
    s = PcapStats()
    s.edges = edges
    s.edge_bssid = {e: "00:11:22:33:44:55" for e in edges}
    s.bssids = {"00:11:22:33:44:55"}
    s.packet_count = len(edges)
    s.qos_data_count = len(edges)
    return s


def test_empty_graph_has_no_components():
    metrics = GraphAnalyzer().analyze(_stats([]))
    assert metrics.node_count == 0
    assert metrics.edge_count == 0
    assert metrics.component_count == 0
    assert metrics.mesh_component_count == 0


def test_two_disconnected_pairs_form_two_components():
    metrics = GraphAnalyzer().analyze(
        _stats([("a", "b"), ("c", "d"), ("d", "c")])
    )
    assert metrics.component_count == 2
    assert metrics.node_count == 4
    assert metrics.mesh_component_count == 0


def test_fully_connected_triangle_is_mesh_under_default_threshold():
    edges = [
        ("a", "b"), ("b", "a"),
        ("b", "c"), ("c", "b"),
        ("a", "c"), ("c", "a"),
    ]
    metrics = GraphAnalyzer().analyze(_stats(edges))
    assert metrics.component_count == 1
    assert metrics.mesh_component_count == 1
    assert metrics.components[0].is_mesh is True
    assert 0 < metrics.components[0].density <= 1


def test_single_edge_is_not_mesh():
    metrics = GraphAnalyzer().analyze(_stats([("a", "b")]))
    assert metrics.components[0].is_mesh is False
    assert metrics.components[0].diameter == 1


def test_invalid_threshold_raises():
    import pytest

    with pytest.raises(ValueError):
        GraphAnalyzer(mesh_degree_threshold=0)
    with pytest.raises(ValueError):
        GraphAnalyzer(mesh_degree_threshold=1.5)
