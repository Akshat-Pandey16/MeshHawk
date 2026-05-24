import { motion } from "motion/react";
import {
  AlertTriangle,
  Info,
  Loader2,
  Power,
  Radio,
  RefreshCw,
  ShieldAlert,
  UploadCloud,
  WifiOff,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { PageHeader, PageShell } from "@/components/layout/PageShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCapabilities, useStartLiveCapture } from "@/hooks/useCaptures";
import { cn } from "@/lib/utils";

export function LiveScanPage() {
  const capabilities = useCapabilities();
  const start = useStartLiveCapture();
  const navigate = useNavigate();
  const [iface, setIface] = useState<string>("");
  const [durationPreset, setDurationPreset] = useState<number | "custom">(30);
  const [customDuration, setCustomDuration] = useState<string>("60");
  const [name, setName] = useState<string>("");

  const parsedDuration = (() => {
    if (durationPreset !== "custom") return durationPreset;
    const n = Number.parseInt(customDuration, 10);
    return Number.isFinite(n) ? n : Number.NaN;
  })();
  const durationValid = Number.isFinite(parsedDuration) && parsedDuration >= 1 && parsedDuration <= 300;

  useEffect(() => {
    if (!iface && capabilities.data?.monitor_interfaces[0]) {
      setIface(capabilities.data.monitor_interfaces[0]);
    }
  }, [capabilities.data, iface]);

  const wireless = capabilities.data?.wireless_interfaces ?? [];

  return (
    <PageShell containerClassName="max-w-3xl">
      <PageHeader
        eyebrow="Live"
        title="Live monitor-mode scan"
        description="Sniff packets directly from a local wireless interface that's in 802.11 monitor mode. Analysis is queued as soon as the sniff completes."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => capabilities.refetch()}
            disabled={capabilities.isFetching}
          >
            <RefreshCw className={capabilities.isFetching ? "size-4 animate-spin" : "size-4"} />
            Re-check
          </Button>
        }
      />

      <Callout
        icon={WifiOff}
        tone="warning"
        title="Live capture disconnects you from WiFi"
        body="Putting your wireless card into monitor mode detaches it from any network it's connected to. If this is your only WiFi adapter, you'll lose internet — including video calls and remote shells — for the duration of the scan. For demos and presentations, use a saved capture upload instead."
        action={
          <Button asChild variant="gradient" size="sm">
            <Link to="/captures/new">
              <UploadCloud className="size-4" />
              Upload a capture
            </Link>
          </Button>
        }
      />

      <div className="mt-6">
        {capabilities.isLoading ? (
          <Card>
            <CardContent className="h-40 bg-shimmer animate-shimmer rounded-2xl" />
          </Card>
        ) : capabilities.data?.live_capture ? (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col gap-5"
          >
            <Card className="border-glow">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Radio className="size-4 text-primary" />
                  Ready to sniff
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-5">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="iface">Monitor interface</Label>
                  <select
                    id="iface"
                    value={iface}
                    onChange={(e) => setIface(e.target.value)}
                    className="flex h-11 w-full rounded-lg border border-border-strong bg-surface px-3 text-sm focus-visible:bg-surface focus-visible:ring-[3px] focus-visible:ring-ring/40"
                  >
                    {capabilities.data.monitor_interfaces.map((i) => (
                      <option key={i} value={i}>
                        {i}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-2">
                  <Label>Duration</Label>
                  <div className="flex flex-wrap items-center gap-2">
                    {[15, 30, 45].map((s) => {
                      const active = durationPreset === s;
                      return (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setDurationPreset(s)}
                          className={cn(
                            "rounded-lg border px-4 py-2 text-sm font-medium transition-colors",
                            active
                              ? "border-primary bg-primary/15 text-primary"
                              : "border-border-strong bg-surface text-muted-foreground hover:text-foreground hover:border-foreground/30",
                          )}
                        >
                          {s}s
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => setDurationPreset("custom")}
                      className={cn(
                        "rounded-lg border px-4 py-2 text-sm font-medium transition-colors",
                        durationPreset === "custom"
                          ? "border-primary bg-primary/15 text-primary"
                          : "border-border-strong bg-surface text-muted-foreground hover:text-foreground hover:border-foreground/30",
                      )}
                    >
                      Custom
                    </button>
                    {durationPreset === "custom" && (
                      <div className="ml-1 flex items-center gap-1.5">
                        <Input
                          id="dur"
                          type="number"
                          inputMode="numeric"
                          min={1}
                          max={300}
                          value={customDuration}
                          onChange={(e) => setCustomDuration(e.target.value)}
                          className="h-10 w-24"
                          aria-invalid={!durationValid}
                        />
                        <span className="text-xs text-muted-foreground">seconds (1–300)</span>
                      </div>
                    )}
                  </div>
                  {!durationValid && (
                    <p className="text-xs text-destructive">
                      Enter a number between 1 and 300.
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="name">
                    Name <span className="ml-1 text-muted-foreground normal-case tracking-normal">(optional)</span>
                  </Label>
                  <Input
                    id="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. coffee-shop-1 — auto-named with a timestamp if blank"
                    maxLength={255}
                  />
                </div>

                <Button
                  variant="gradient"
                  size="lg"
                  disabled={!iface || !durationValid || start.isPending}
                  onClick={() =>
                    start.mutate(
                      {
                        interface: iface,
                        duration_seconds: parsedDuration as number,
                        name: name.trim() || null,
                      },
                      {
                        onSuccess: (capture) => navigate(`/captures/${capture.id}`),
                      },
                    )
                  }
                >
                  {start.isPending ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Capturing for {parsedDuration}s…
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

            <StopMonitorCard iface={iface || capabilities.data.monitor_interfaces[0]} />
          </motion.div>
        ) : (
          <div className="flex flex-col gap-5">
            <UnavailableCard
              reason={capabilities.data?.reason}
              wireless={wireless}
              needsRoot={capabilities.data?.needs_root ?? false}
            />
            {wireless.length > 0 && <StopMonitorCard iface={wireless[0]} variant="muted" />}
          </div>
        )}
      </div>
    </PageShell>
  );
}

interface CalloutProps {
  icon: typeof WifiOff;
  tone: "warning" | "info" | "danger";
  title: string;
  body: string;
  action?: React.ReactNode;
}

function Callout({ icon: Icon, tone, title, body, action }: CalloutProps) {
  const palette = {
    warning: { color: "var(--warning)" },
    info: { color: "var(--primary)" },
    danger: { color: "var(--destructive)" },
  }[tone];
  return (
    <Card
      className="border-l-4"
      style={{ borderLeftColor: palette.color }}
    >
      <CardContent className="flex flex-col gap-3 p-5 text-foreground sm:flex-row sm:items-start sm:gap-4">
        <div
          className="grid size-10 shrink-0 place-items-center rounded-lg"
          style={{
            background: `color-mix(in oklch, ${palette.color} 14%, transparent)`,
            color: palette.color,
          }}
        >
          <Icon className="size-5" />
        </div>
        <div className="flex flex-1 flex-col gap-1">
          <h3 className="text-sm font-semibold">{title}</h3>
          <p className="text-sm leading-relaxed text-muted-foreground">{body}</p>
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </CardContent>
    </Card>
  );
}

interface UnavailableCardProps {
  reason: string | null | undefined;
  wireless: string[];
  needsRoot: boolean;
}

function UnavailableCard({ reason, wireless, needsRoot }: UnavailableCardProps) {
  const exampleIface = wireless[0] ?? "wlan0";
  return (
    <Card>
      <CardContent className="flex flex-col gap-5 p-6">
        <div className="flex items-start gap-3">
          <div
            className="grid size-10 shrink-0 place-items-center rounded-lg"
            style={{
              background: "color-mix(in oklch, var(--warning) 14%, transparent)",
              color: "var(--warning)",
            }}
          >
            <AlertTriangle className="size-5" />
          </div>
          <div className="flex flex-col gap-1">
            <h3 className="text-base font-semibold">Live capture is not available here</h3>
            <p className="text-sm text-muted-foreground">
              {reason ?? "No monitor-mode interface was found on this machine."}
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2 rounded-xl border border-border bg-background/40 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <Info className="size-3.5" />
              Detected wireless interfaces
            </div>
            {wireless.length > 0 ? (
              <ul className="flex flex-col gap-1 text-sm font-mono">
                {wireless.map((w) => (
                  <li key={w} className="flex items-center gap-2">
                    <span className="size-1.5 rounded-full bg-muted-foreground" />
                    {w}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-muted-foreground">
                None found. A USB WiFi adapter that supports monitor mode would be needed.
              </p>
            )}
          </div>
          <div className="flex flex-col gap-2 rounded-xl border border-border bg-background/40 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <ShieldAlert className="size-3.5" />
              Requirements
            </div>
            <ul className="flex flex-col gap-1 text-xs text-muted-foreground">
              <li>• A wireless interface that supports monitor mode</li>
              <li>• `airmon-ng` or `iw` to enable monitor mode</li>
              <li>{needsRoot ? "• The API must run as root (sudo)" : "• Running as root ✓"}</li>
            </ul>
          </div>
        </div>

        {wireless.length > 0 && (
          <CommandBlock
            title={`Enable monitor mode (example for ${exampleIface})`}
            code={`sudo airmon-ng check kill
sudo airmon-ng start ${exampleIface}

# then restart the API as root:
sudo -E uv run uvicorn meshhawk.main:app --reload`}
          />
        )}

        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="gradient">
            <Link to="/captures/new">
              <UploadCloud className="size-4" />
              Upload a capture instead
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function StopMonitorCard({ iface, variant }: { iface: string; variant?: "muted" }) {
  const monIface = iface.endsWith("mon") ? iface : `${iface}mon`;
  const originalIface = iface.endsWith("mon") ? iface.slice(0, -3) : iface;
  const headingTone = variant === "muted" ? "text-muted-foreground" : "text-primary";
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className={`flex items-center gap-2 text-base ${headingTone}`}>
          <Power className="size-4" />
          Done sniffing? Restore your WiFi
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <p className="text-sm text-muted-foreground">
          When you're finished, stop monitor mode so your wireless card can reconnect to networks
          normally. Run these as root:
        </p>
        <CommandBlock
          title="Stop monitor mode"
          code={`sudo airmon-ng stop ${monIface}
sudo systemctl restart NetworkManager

# or, without airmon-ng:
sudo ip link set ${monIface} down
sudo iw dev ${monIface} del
sudo iw phy phy0 interface add ${originalIface} type managed
sudo ip link set ${originalIface} up
sudo systemctl restart NetworkManager`}
        />
      </CardContent>
    </Card>
  );
}

function CommandBlock({ title, code }: { title: string; code: string }) {
  return (
    <div className="rounded-xl border border-border bg-background/40 p-4 font-mono text-xs">
      <div className="mb-2 text-[10px] uppercase tracking-wider text-muted-foreground">
        {title}
      </div>
      <pre className="overflow-x-auto whitespace-pre text-foreground">{code}</pre>
    </div>
  );
}
