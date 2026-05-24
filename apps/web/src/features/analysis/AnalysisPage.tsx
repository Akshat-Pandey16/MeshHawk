import { motion } from "motion/react";
import {
  ArrowLeft,
  Download,
  FileText,
  Loader2,
  Network,
  RefreshCw,
  Sparkles,
  Waypoints,
  Zap,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { EmptyState } from "@/components/common/EmptyState";
import { StatCard } from "@/components/common/StatCard";
import { StatusPill } from "@/components/common/StatusPill";
import { PageHeader, PageShell } from "@/components/layout/PageShell";
import { ComponentCard } from "@/components/network/ComponentCard";
import { NetworkGraph } from "@/components/network/NetworkGraph";
import { PowerChart } from "@/components/viz/PowerChart";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  useAnalysis,
  useCapture,
  useDownloadReport,
  useRerunAnalysis,
} from "@/hooks/useCaptures";
import { cn, formatBytes, formatRelativeTime, shortMac } from "@/lib/utils";

export function AnalysisPage() {
  const { captureId = "" } = useParams();
  const capture = useCapture(captureId);
  const analysisReady = capture.data?.status === "ready";
  const analysis = useAnalysis(captureId, analysisReady);
  const rerun = useRerunAnalysis();
  const downloadReport = useDownloadReport();
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  useEffect(() => {
    if (analysis.data && selectedIndex === null && analysis.data.result.components[0]) {
      setSelectedIndex(analysis.data.result.components[0].index);
    }
  }, [analysis.data, selectedIndex]);

  const selectedComponent = useMemo(
    () => analysis.data?.result.components.find((c) => c.index === selectedIndex),
    [analysis.data, selectedIndex],
  );

  if (capture.isLoading) {
    return (
      <PageShell>
        <div className="flex h-64 items-center justify-center text-muted-foreground">
          <Loader2 className="mr-2 size-4 animate-spin" /> Loading capture…
        </div>
      </PageShell>
    );
  }

  if (capture.isError || !capture.data) {
    return (
      <PageShell>
        <EmptyState
          icon={FileText}
          title="Capture not found"
          description="It may have been deleted or you don't have access to it."
          action={
            <Button asChild variant="outline">
              <Link to="/captures">
                <ArrowLeft className="size-4" />
                Back to captures
              </Link>
            </Button>
          }
        />
      </PageShell>
    );
  }

  const cap = capture.data;

  return (
    <PageShell>
      <PageHeader
        eyebrow={
          <span className="flex items-center gap-2">
            <Link to="/captures" className="flex items-center gap-1 hover:text-primary">
              <ArrowLeft className="size-3" /> Captures
            </Link>
          </span>
        }
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span>{cap.original_filename}</span>
            <StatusPill status={cap.status} />
          </span>
        }
        description={`${formatBytes(cap.size_bytes)} · ${cap.source} · ${formatRelativeTime(cap.created_at)}`}
        actions={
          <>
            <Button
              variant="outline"
              size="lg"
              onClick={() => rerun.mutate(cap.id)}
              disabled={rerun.isPending || cap.status === "analyzing"}
            >
              {rerun.isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <RefreshCw className="size-4" />
              )}
              Re-run
            </Button>
            <Button
              variant="gradient"
              size="lg"
              disabled={!analysisReady || downloadReport.isPending}
              onClick={() => downloadReport.mutate(cap.id)}
            >
              {downloadReport.isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Download className="size-4" />
              )}
              {downloadReport.isPending ? "Generating…" : "Download report"}
            </Button>
          </>
        }
      />

      {cap.status === "failed" && (
        <Card className="border-destructive/40 bg-destructive/5">
          <CardContent className="flex flex-col gap-2 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-destructive">Analysis failed</p>
              <p className="text-xs text-muted-foreground">{cap.error_message ?? "Unknown error."}</p>
            </div>
            <Button variant="destructive" size="sm" onClick={() => rerun.mutate(cap.id)}>
              <RefreshCw className="size-4" />
              Try again
            </Button>
          </CardContent>
        </Card>
      )}

      {!analysisReady && cap.status !== "failed" && (
        <Card className="mt-2">
          <CardContent className="flex flex-col items-center gap-3 px-6 py-12 text-center">
            <Loader2 className="size-7 animate-spin text-primary" />
            <h3 className="text-lg font-semibold">Analyzing your capture</h3>
            <p className="max-w-md text-sm text-muted-foreground">
              The worker picks up the job from Redis, parses every QoS frame, builds the topology graph,
              and stores the result. This page refreshes automatically.
            </p>
          </CardContent>
        </Card>
      )}

      {analysisReady && analysis.data && analysis.data.node_count === 0 && (
        <Card className="border-l-4" style={{ borderLeftColor: "var(--warning)" }}>
          <CardContent className="flex flex-col gap-2 p-5 text-sm sm:flex-row sm:items-start sm:gap-4">
            <div
              className="grid size-10 shrink-0 place-items-center rounded-lg"
              style={{
                background: "color-mix(in oklch, var(--warning) 14%, transparent)",
                color: "var(--warning)",
              }}
            >
              <Sparkles className="size-5" />
            </div>
            <div className="flex flex-1 flex-col gap-1">
              <h3 className="text-sm font-semibold">No data frames captured</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                The capture parsed cleanly but contained no 802.11 QoS-data frames to graph.
                Common causes: the scan window was too short, the AP/clients were idle, or your
                card was sniffing a different channel than the active network. Try a longer
                duration, set the channel with{" "}
                <code className="rounded bg-muted px-1 text-xs">iw dev {"<iface>"} set channel N</code>,
                or upload a denser capture.
              </p>
            </div>
            {cap.source === "live" && (
              <Button asChild variant="outline" size="sm">
                <Link to="/live">Run another scan</Link>
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {analysisReady && analysis.data && (
        <div className="mt-2 flex flex-col gap-6">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Packets"
              value={analysis.data.packet_count.toLocaleString()}
              icon={FileText}
              accent="primary"
            />
            <StatCard
              label="Unique MACs"
              value={analysis.data.node_count}
              icon={Network}
              accent="secondary"
              hint={`${analysis.data.edge_count} directed edges`}
            />
            <StatCard
              label="Components"
              value={analysis.data.component_count}
              icon={Waypoints}
              accent="warning"
            />
            <StatCard
              label="Meshes"
              value={analysis.data.mesh_component_count}
              icon={Sparkles}
              accent="mesh"
              hint={`${analysis.data.analysis_ms} ms to analyze`}
            />
          </div>

          <Tabs defaultValue="graph" className="flex flex-col gap-3">
            <TabsList className="self-start">
              <TabsTrigger value="graph">
                <Network className="mr-1.5 size-3.5" /> Graph
              </TabsTrigger>
              <TabsTrigger value="power">
                <Zap className="mr-1.5 size-3.5" /> Power
              </TabsTrigger>
            </TabsList>

            <TabsContent value="graph" className="grid gap-4 lg:grid-cols-[320px_1fr]">
              <div className="flex max-h-[640px] flex-col gap-2">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                  Components ({analysis.data.result.components.length})
                </h2>
                <ScrollArea className="h-[600px] pr-2">
                  <div className="flex flex-col gap-2">
                    {analysis.data.result.components.map((c) => (
                      <ComponentCard
                        key={c.index}
                        component={c}
                        active={c.index === selectedIndex}
                        onSelect={() => setSelectedIndex(c.index)}
                      />
                    ))}
                  </div>
                </ScrollArea>
              </div>

              <div className="flex flex-col gap-3">
                <Card className="overflow-hidden p-0">
                  <CardContent className="h-[480px] p-0 lg:h-[560px]">
                    <NetworkGraph
                      nodes={selectedComponent?.nodes ?? analysis.data.result.nodes}
                      edges={selectedComponent?.edges ?? analysis.data.result.edges}
                      highlightMesh={selectedComponent?.is_mesh ?? false}
                      className="size-full"
                    />
                  </CardContent>
                </Card>

                {selectedComponent && (
                  <motion.div
                    key={selectedComponent.index}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                  >
                    <Card>
                      <CardHeader className="flex flex-row items-center justify-between pb-3">
                        <CardTitle className="flex items-center gap-2 text-base">
                          Component {selectedComponent.index}
                          {selectedComponent.is_mesh && (
                            <Badge variant="mesh">
                              <Sparkles className="mr-1 size-3" />
                              Mesh
                            </Badge>
                          )}
                        </CardTitle>
                        <div className="text-xs text-muted-foreground">
                          density {selectedComponent.density.toFixed(3)} · diameter{" "}
                          {selectedComponent.diameter ?? "—"}
                        </div>
                      </CardHeader>
                      <CardContent>
                        <ScrollArea className="max-h-44">
                          <div className="flex flex-wrap gap-2">
                            {selectedComponent.nodes.map((n) => (
                              <div
                                key={n.mac}
                                className={cn(
                                  "flex items-center gap-2 rounded-full border border-border/60 bg-background/40 px-3 py-1 text-xs",
                                )}
                              >
                                <span className="font-mono text-[11px] text-muted-foreground">
                                  {shortMac(n.mac)}
                                </span>
                                {n.vendor && (
                                  <span className="text-foreground/90">{n.vendor}</span>
                                )}
                              </div>
                            ))}
                          </div>
                        </ScrollArea>
                      </CardContent>
                    </Card>
                  </motion.div>
                )}
              </div>
            </TabsContent>

            <TabsContent value="power">
              <PowerChart data={analysis.data.result.csv_first_section} />
            </TabsContent>
          </Tabs>
        </div>
      )}
    </PageShell>
  );
}
