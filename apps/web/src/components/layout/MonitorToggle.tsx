import { Loader2, Power, Radio, RefreshCw, Wifi } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  useCapabilities,
  useDisableMonitor,
  useEnableMonitor,
} from "@/hooks/useCaptures";
import { useAuthStore } from "@/stores/auth";
import { cn } from "@/lib/utils";

export function MonitorToggle() {
  const isAuthed = useAuthStore((s) => !!s.accessToken);
  const capabilities = useCapabilities();
  const enable = useEnableMonitor();
  const disable = useDisableMonitor();
  const [open, setOpen] = useState(false);

  if (!isAuthed || !capabilities.data) return null;

  const { monitor_interfaces: monitors, wireless_interfaces: wireless, needs_root: needsRoot } =
    capabilities.data;
  const anyWireless = monitors.length + wireless.length > 0;
  if (!anyWireless) return null;

  const active = monitors.length > 0;
  const busy = enable.isPending || disable.isPending;

  const trigger = (
    <Button
      variant="ghost"
      size="sm"
      className={cn(
        "gap-2 px-2.5",
        active && "text-mesh hover:text-mesh",
      )}
      aria-label={active ? "Monitor mode active" : "Monitor mode off"}
    >
      <span className="relative grid size-2 place-items-center">
        {active && (
          <span className="absolute inset-0 animate-ping rounded-full bg-mesh opacity-70" />
        )}
        <span
          className={cn(
            "relative size-2 rounded-full",
            active ? "bg-mesh" : "bg-muted-foreground/60",
          )}
        />
      </span>
      <span className="hidden text-xs font-medium sm:inline">
        {active ? `Monitor · ${monitors[0]}` : "Monitor: off"}
      </span>
    </Button>
  );

  return (
    <TooltipProvider delayDuration={200}>
      <DropdownMenu open={open} onOpenChange={setOpen}>
        <Tooltip>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
          </TooltipTrigger>
          <TooltipContent side="bottom">
            {active ? "Monitor mode is on" : "Switch a WiFi interface into monitor mode"}
          </TooltipContent>
        </Tooltip>

        <DropdownMenuContent align="end" className="w-72 p-2">
          <DropdownMenuLabel className="px-1 pb-1">Monitor mode</DropdownMenuLabel>
          <p className="px-1 pb-2 text-[11px] normal-case tracking-normal text-muted-foreground">
            {needsRoot
              ? "API isn't running as root, so toggling will fail. Run with sudo."
              : "Enabling monitor mode disconnects that interface from WiFi for the duration."}
          </p>
          <DropdownMenuSeparator />

          {monitors.length > 0 && (
            <div className="flex flex-col gap-1 py-1">
              <span className="px-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                Currently monitoring
              </span>
              {monitors.map((m) => (
                <Row
                  key={m}
                  icon={<Radio className="size-4 text-mesh" />}
                  iface={m}
                  hint="monitor"
                  action={
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      onClick={() => disable.mutate(m)}
                    >
                      {disable.isPending && disable.variables === m ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <Power className="size-3.5" />
                      )}
                      Stop
                    </Button>
                  }
                />
              ))}
            </div>
          )}

          {wireless.length > 0 && (
            <div className="flex flex-col gap-1 py-1">
              <span className="px-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                Available wireless
              </span>
              {wireless.map((w) => (
                <Row
                  key={w}
                  icon={<Wifi className="size-4 text-muted-foreground" />}
                  iface={w}
                  hint="managed"
                  action={
                    <Button
                      variant="gradient"
                      size="sm"
                      disabled={busy || needsRoot}
                      onClick={() => enable.mutate(w)}
                    >
                      {enable.isPending && enable.variables === w ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <Radio className="size-3.5" />
                      )}
                      Start
                    </Button>
                  }
                />
              ))}
            </div>
          )}

          <DropdownMenuSeparator />
          <button
            type="button"
            onClick={() => capabilities.refetch()}
            disabled={capabilities.isFetching}
            className="flex w-full items-center gap-2 rounded-md px-1.5 py-1.5 text-xs text-muted-foreground hover:bg-accent hover:text-accent-foreground"
          >
            <RefreshCw
              className={cn("size-3.5", capabilities.isFetching && "animate-spin")}
            />
            Re-check interfaces
          </button>
        </DropdownMenuContent>
      </DropdownMenu>
    </TooltipProvider>
  );
}

function Row({
  icon,
  iface,
  hint,
  action,
}: {
  icon: React.ReactNode;
  iface: string;
  hint: string;
  action: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-border bg-background/40 px-2.5 py-2">
      <div className="flex min-w-0 items-center gap-2">
        {icon}
        <div className="flex min-w-0 flex-col leading-tight">
          <span className="truncate font-mono text-sm text-foreground">{iface}</span>
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
            {hint}
          </span>
        </div>
      </div>
      {action}
    </div>
  );
}
