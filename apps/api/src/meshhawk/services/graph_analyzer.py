from __future__ import annotations

from dataclasses import dataclass
from typing import Iterable

import networkx as nx

from meshhawk.services.pcap_parser import PcapStats


@dataclass(slots=True)
class ComponentMetrics:
    index: int
    nodes: list[str]
    edges: list[tuple[str, str]]
    bssids: list[str]
    density: float
    diameter: int | None
    is_mesh: bool


@dataclass(slots=True)
class GraphMetrics:
    node_count: int
    edge_count: int
    component_count: int
    mesh_component_count: int
    components: list[ComponentMetrics]
    nodes: list[str]
    edges: list[tuple[str, str]]


class GraphAnalyzer:
    def __init__(self, mesh_degree_threshold: float = 0.7) -> None:
        if not 0 < mesh_degree_threshold <= 1:
            raise ValueError("mesh_degree_threshold must be in (0, 1]")
        self.threshold = mesh_degree_threshold

    @staticmethod
    def _build_graph(edges: Iterable[tuple[str, str]]) -> nx.DiGraph:
        g: nx.DiGraph = nx.DiGraph()
        g.add_edges_from(edges)
        return g

    def _component_metrics(
        self,
        index: int,
        subgraph: nx.DiGraph,
        edge_bssid: dict[tuple[str, str], str],
    ) -> ComponentMetrics:
        undirected = subgraph.to_undirected()
        nodes = sorted(subgraph.nodes)
        edges = list(subgraph.edges)
        bssids = sorted({edge_bssid[e] for e in edges if e in edge_bssid})

        density = nx.density(subgraph) if subgraph.number_of_nodes() > 1 else 0.0
        try:
            diameter = nx.diameter(undirected) if undirected.number_of_nodes() > 1 else 0
        except nx.NetworkXError:
            diameter = None

        is_mesh = self._is_mesh(undirected)

        return ComponentMetrics(
            index=index,
            nodes=nodes,
            edges=edges,
            bssids=bssids,
            density=round(density, 6),
            diameter=diameter,
            is_mesh=is_mesh,
        )

    def _is_mesh(self, undirected: nx.Graph) -> bool:
        n = undirected.number_of_nodes()
        if n < 3:
            return False
        required = (n - 1) * self.threshold
        return all(deg >= required for _, deg in undirected.degree())

    def analyze(self, stats: PcapStats) -> GraphMetrics:
        graph = self._build_graph(stats.edges)
        components: list[ComponentMetrics] = []
        for idx, nodes in enumerate(nx.weakly_connected_components(graph), start=1):
            sub = graph.subgraph(nodes).copy()
            components.append(self._component_metrics(idx, sub, stats.edge_bssid))

        return GraphMetrics(
            node_count=graph.number_of_nodes(),
            edge_count=graph.number_of_edges(),
            component_count=len(components),
            mesh_component_count=sum(1 for c in components if c.is_mesh),
            components=components,
            nodes=sorted(graph.nodes),
            edges=list(graph.edges),
        )
