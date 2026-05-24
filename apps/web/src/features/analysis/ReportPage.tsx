import { ArrowLeft, Printer, Sparkles } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { PageHeader, PageShell } from "@/components/layout/PageShell";
import { NetworkGraph } from "@/components/network/NetworkGraph";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { useAnalysis, useCapture } from "@/hooks/useCaptures";
import { formatRelativeTime, shortMac } from "@/lib/utils";

export function ReportPage() {
  const { captureId = "" } = useParams();
  const capture = useCapture(captureId);
  const analysis = useAnalysis(captureId, capture.data?.status === "ready");

  return (
    <PageShell>
      <PageHeader
        eyebrow="Report"
        title="MeshHawk analysis report"
        description={capture.data ? `${capture.data.original_filename} · ${formatRelativeTime(capture.data.created_at)}` : undefined}
        actions={
          <>
            <Button asChild variant="ghost">
              <Link to={`/captures/${captureId}`}>
                <ArrowLeft className="size-4" />
                Back
              </Link>
            </Button>
            <Button variant="gradient" onClick={() => window.print()}>
              <Printer className="size-4" />
              Print / Save PDF
            </Button>
          </>
        }
      />

      {analysis.data && (
        <article className="flex flex-col gap-6 print:gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Summary</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-y-3 text-sm sm:grid-cols-4">
              <Stat label="Packets" value={analysis.data.packet_count.toLocaleString()} />
              <Stat label="Unique MACs" value={analysis.data.node_count.toString()} />
              <Stat label="Components" value={analysis.data.component_count.toString()} />
              <Stat
                label="Meshes detected"
                value={analysis.data.mesh_component_count.toString()}
                emphasis
              />
            </CardContent>
          </Card>

          <Card className="print:break-inside-avoid">
            <CardHeader>
              <CardTitle>Full topology</CardTitle>
            </CardHeader>
            <CardContent className="h-[420px] p-0">
              <NetworkGraph
                nodes={analysis.data.result.nodes}
                edges={analysis.data.result.edges}
                className="size-full"
              />
            </CardContent>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            {analysis.data.result.components.map((c) => (
              <Card key={c.index} className="print:break-inside-avoid">
                <CardHeader className="flex flex-row items-center justify-between pb-3">
                  <CardTitle className="text-base">Component {c.index}</CardTitle>
                  {c.is_mesh && (
                    <Badge variant="mesh">
                      <Sparkles className="mr-1 size-3" />
                      Mesh
                    </Badge>
                  )}
                </CardHeader>
                <CardContent className="flex flex-col gap-3 text-sm">
                  <div className="grid grid-cols-2 gap-y-1.5 text-xs">
                    <Stat label="Nodes" value={c.node_count.toString()} />
                    <Stat label="Edges" value={c.edge_count.toString()} />
                    <Stat label="Density" value={c.density.toFixed(3)} />
                    <Stat label="Diameter" value={c.diameter?.toString() ?? "—"} />
                  </div>
                  <Separator />
                  <div className="flex flex-wrap gap-1.5">
                    {c.nodes.map((n) => (
                      <span
                        key={n.mac}
                        className="rounded-full border border-border bg-background/40 px-2 py-0.5 text-[11px]"
                      >
                        <span className="font-mono text-muted-foreground">{shortMac(n.mac)}</span>
                        {n.vendor && <span className="ml-1">{n.vendor}</span>}
                      </span>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </article>
      )}
    </PageShell>
  );
}

function Stat({ label, value, emphasis }: { label: string; value: string; emphasis?: boolean }) {
  return (
    <div className="flex flex-col">
      <span className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</span>
      <span className={`text-base font-semibold tabular-nums ${emphasis ? "text-mesh" : ""}`}>
        {value}
      </span>
    </div>
  );
}
