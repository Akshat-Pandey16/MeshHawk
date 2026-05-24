import { motion } from "motion/react";
import { AlertTriangle, Loader2, Radio, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { EmptyState } from "@/components/common/EmptyState";
import { PageHeader, PageShell } from "@/components/layout/PageShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCapabilities, useStartLiveCapture } from "@/hooks/useCaptures";

export function LiveScanPage() {
  const capabilities = useCapabilities();
  const start = useStartLiveCapture();
  const navigate = useNavigate();
  const [iface, setIface] = useState<string>("");
  const [duration, setDuration] = useState<number>(30);

  useEffect(() => {
    if (!iface && capabilities.data?.monitor_interfaces[0]) {
      setIface(capabilities.data.monitor_interfaces[0]);
    }
  }, [capabilities.data, iface]);

  return (
    <PageShell containerClassName="max-w-3xl">
      <PageHeader
        eyebrow="Live"
        title="Live monitor-mode scan"
        description="Start a packet capture on a local interface that's already in 802.11 monitor mode. We hand off to scapy and queue analysis as soon as the sniff completes."
        actions={
          <Button
            variant="ghost"
            size="sm"
            onClick={() => capabilities.refetch()}
            disabled={capabilities.isFetching}
          >
            <RefreshCw className={capabilities.isFetching ? "size-4 animate-spin" : "size-4"} />
            Re-check
          </Button>
        }
      />

      {capabilities.isLoading ? (
        <Card className="animate-pulse">
          <CardContent className="h-40 bg-shimmer animate-shimmer" />
        </Card>
      ) : capabilities.data?.live_capture ? (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
          <Card className="border-glow">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Radio className="size-4 text-primary" />
                Ready
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
              <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="iface">Monitor interface</Label>
                  <select
                    id="iface"
                    value={iface}
                    onChange={(e) => setIface(e.target.value)}
                    className="flex h-11 w-full rounded-md border border-border bg-input/40 px-3 text-sm focus-visible:bg-input/70 focus-visible:ring-[3px] focus-visible:ring-ring/40"
                  >
                    {capabilities.data.monitor_interfaces.map((i) => (
                      <option key={i} value={i}>
                        {i}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="dur">Duration (s)</Label>
                  <Input
                    id="dur"
                    type="number"
                    min={1}
                    max={300}
                    value={duration}
                    onChange={(e) => setDuration(Number.parseInt(e.target.value, 10) || 30)}
                  />
                </div>
              </div>

              <Button
                variant="gradient"
                size="lg"
                disabled={!iface || start.isPending}
                onClick={() =>
                  start.mutate(
                    { interface: iface, duration_seconds: duration },
                    {
                      onSuccess: (capture) => navigate(`/captures/${capture.id}`),
                    },
                  )
                }
              >
                {start.isPending ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Capturing for {duration}s…
                  </>
                ) : (
                  <>
                    <Radio className="size-4" />
                    Start scan
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        </motion.div>
      ) : (
        <EmptyState
          icon={AlertTriangle}
          title="Live capture not available on this host"
          description={
            capabilities.data?.reason ??
            "Bring an interface up in monitor mode (e.g. `sudo airmon-ng start wlan0`), then run the API as root and re-check."
          }
          action={
            <Button variant="outline" onClick={() => capabilities.refetch()}>
              <RefreshCw className="size-4" />
              Re-check
            </Button>
          }
        />
      )}
    </PageShell>
  );
}
