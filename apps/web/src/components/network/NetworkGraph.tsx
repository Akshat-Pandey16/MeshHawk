import {
  Background,
  BackgroundVariant,
  Controls,
  type Edge,
  type Node,
  Position,
  ReactFlow,
  ReactFlowProvider,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useEffect, useMemo, useState } from "react";
import { cn, macColor, shortMac } from "@/lib/utils";
import { bestLabel, type MacEntry } from "@/lib/types";

interface NetworkGraphProps {
  nodes: MacEntry[];
  edges: [string, string][];
  highlightMesh?: boolean;
  className?: string;
}

function layout(macs: string[]): Record<string, { x: number; y: number }> {
  const result: Record<string, { x: number; y: number }> = {};
  const n = macs.length;
  if (n === 0) return result;
  if (n === 1) {
    result[macs[0]] = { x: 0, y: 0 };
    return result;
  }
  const radius = Math.max(180, Math.min(380, 60 + n * 26));
  for (let i = 0; i < n; i++) {
    const angle = (2 * Math.PI * i) / n - Math.PI / 2;
    result[macs[i]] = {
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
    };
  }
  return result;
}

function NetworkGraphInner({ nodes, edges, highlightMesh, className }: NetworkGraphProps) {
  const [resolvedTheme, setResolvedTheme] = useState<"light" | "dark">(() =>
    document.documentElement.classList.contains("dark") ? "dark" : "light",
  );

  useEffect(() => {
    const observer = new MutationObserver(() => {
      setResolvedTheme(document.documentElement.classList.contains("dark") ? "dark" : "light");
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  const rfNodes: Node[] = useMemo(() => {
    const positions = layout(nodes.map((n) => n.mac));
    return nodes.map((n) => {
      const label = bestLabel(n);
      const displayLabel = label === n.mac ? shortMac(n.mac) : label;
      return {
        id: n.mac,
        type: "default",
        position: positions[n.mac] ?? { x: 0, y: 0 },
        sourcePosition: Position.Right,
        targetPosition: Position.Left,
        data: { label: displayLabel },
        style: {
          background: macColor(n.mac),
          color: "#0b0d12",
          borderRadius: 999,
          padding: "6px 12px",
          fontSize: 11,
          fontWeight: 600,
          border: "2px solid rgba(255,255,255,0.25)",
          boxShadow: `0 0 24px -2px ${macColor(n.mac)}`,
        },
      };
    });
  }, [nodes]);

  const rfEdges: Edge[] = useMemo(
    () =>
      edges.map(([s, t], i) => ({
        id: `e${i}-${s}-${t}`,
        source: s,
        target: t,
        animated: highlightMesh,
        style: {
          stroke: `color-mix(in oklch, ${macColor(s)} 60%, transparent)`,
          strokeWidth: 1.5,
        },
      })),
    [edges, highlightMesh],
  );

  return (
    <div className={cn("relative size-full overflow-hidden rounded-2xl glass", className)}>
      <ReactFlow
        nodes={rfNodes}
        edges={rfEdges}
        nodesDraggable
        nodesConnectable={false}
        elementsSelectable
        fitView
        fitViewOptions={{ padding: 0.3 }}
        proOptions={{ hideAttribution: true }}
        colorMode={resolvedTheme}
      >
        <Background variant={BackgroundVariant.Dots} gap={24} size={1.2} />
        <Controls
          showInteractive={false}
          className="!bg-card !border-border !text-foreground"
        />
      </ReactFlow>
      {nodes.length === 0 && (
        <div className="absolute inset-0 grid place-items-center text-sm text-muted-foreground">
          No nodes captured.
        </div>
      )}
    </div>
  );
}

export function NetworkGraph(props: NetworkGraphProps) {
  return (
    <ReactFlowProvider>
      <NetworkGraphInner {...props} />
    </ReactFlowProvider>
  );
}
