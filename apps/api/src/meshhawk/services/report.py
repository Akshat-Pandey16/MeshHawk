from __future__ import annotations

import io
from datetime import UTC, datetime
from typing import Any

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import networkx as nx
from jinja2 import Environment, PackageLoader, select_autoescape, StrictUndefined
from weasyprint import HTML

from meshhawk.models import Analysis, Capture

_env = Environment(
    loader=PackageLoader("meshhawk", "templates"),
    autoescape=select_autoescape(["html", "xml", "j2"]),
    undefined=StrictUndefined,
)
_env.globals["size_human"] = lambda n: _size_human(n)


def _size_human(n: int) -> str:
    if n < 1024:
        return f"{n} B"
    units = ("KB", "MB", "GB", "TB")
    val = float(n) / 1024.0
    i = 0
    while val >= 1024 and i < len(units) - 1:
        val /= 1024.0
        i += 1
    return f"{val:.2f} {units[i]}"


_MESH_COLOR = "#16a34a"
_PRIMARY_COLOR = "#2563eb"
_EDGE_COLOR = "#94a3b8"
_NODE_EDGE = "#ffffff"


def _layout(g: nx.DiGraph) -> dict[Any, tuple[float, float]]:
    n = g.number_of_nodes()
    if n <= 1:
        return {node: (0.0, 0.0) for node in g.nodes}
    if n <= 12:
        return nx.circular_layout(g)
    try:
        return nx.kamada_kawai_layout(g)
    except Exception:
        return nx.spring_layout(g, seed=42)


def _render_component_svg(edges: list[tuple[str, str]], is_mesh: bool) -> str:
    g: nx.DiGraph = nx.DiGraph()
    g.add_edges_from(edges)
    if g.number_of_nodes() == 0:
        return '<svg viewBox="0 0 100 60" xmlns="http://www.w3.org/2000/svg"></svg>'

    pos = _layout(g)
    fig, ax = plt.subplots(figsize=(3.6, 3.6), dpi=120)
    ax.set_facecolor("none")
    fig.patch.set_alpha(0.0)

    node_color = _MESH_COLOR if is_mesh else _PRIMARY_COLOR
    node_size = max(80, min(280, 1400 // max(g.number_of_nodes(), 1)))

    nx.draw_networkx_edges(
        g.to_undirected(),
        pos,
        ax=ax,
        edge_color=_EDGE_COLOR,
        width=0.7,
        alpha=0.7,
    )
    nx.draw_networkx_nodes(
        g,
        pos,
        ax=ax,
        node_color=node_color,
        node_size=node_size,
        edgecolors=_NODE_EDGE,
        linewidths=1.2,
    )

    ax.set_axis_off()
    fig.tight_layout(pad=0.4)

    buf = io.StringIO()
    fig.savefig(buf, format="svg", bbox_inches="tight", transparent=True)
    plt.close(fig)

    svg = buf.getvalue()
    return _strip_xml_decl(svg)


def _strip_xml_decl(svg: str) -> str:
    if svg.startswith("<?xml"):
        end = svg.find("?>")
        if end != -1:
            svg = svg[end + 2 :]
    if "<!DOCTYPE" in svg:
        start = svg.find("<!DOCTYPE")
        end = svg.find(">", start)
        if end != -1:
            svg = svg[:start] + svg[end + 1 :]
    return svg.lstrip()


def generate_pdf(analysis: Analysis, capture: Capture) -> bytes:
    template = _env.get_template("report.html.j2")

    components_payload: list[dict[str, Any]] = []
    for comp in analysis.result.get("components", []):
        edges = [(e[0], e[1]) for e in comp.get("edges", []) if len(e) >= 2]
        svg = _render_component_svg(edges, bool(comp.get("is_mesh")))
        components_payload.append(
            {
                "index": comp["index"],
                "node_count": comp["node_count"],
                "edge_count": comp["edge_count"],
                "density": comp.get("density", 0.0),
                "diameter": comp.get("diameter"),
                "is_mesh": comp.get("is_mesh", False),
                "bssids": comp.get("bssids", []),
                "nodes": comp.get("nodes", []),
                "svg": svg,
            }
        )

    html = template.render(
        capture=capture,
        analysis=analysis,
        components=components_payload,
        generated_at=datetime.now(UTC).strftime("%Y-%m-%d %H:%M UTC"),
    )

    return HTML(string=html).write_pdf()


def report_filename(capture: Capture) -> str:
    base = capture.original_filename.rsplit(".", 1)[0]
    safe = "".join(c if c.isalnum() or c in "-_." else "_" for c in base)
    return f"meshhawk-{safe}-report.pdf"
