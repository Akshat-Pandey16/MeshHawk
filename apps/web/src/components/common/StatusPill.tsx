import { AlertCircle, CheckCircle2, Clock3, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { CaptureStatus } from "@/lib/types";

const MAP: Record<
  CaptureStatus,
  { label: string; icon: typeof Clock3; color: string; bg: string; pulse: boolean }
> = {
  pending: {
    label: "Queued",
    icon: Clock3,
    color: "text-warning",
    bg: "color-mix(in oklch, var(--warning) 16%, transparent)",
    pulse: true,
  },
  analyzing: {
    label: "Analyzing",
    icon: Loader2,
    color: "text-primary",
    bg: "color-mix(in oklch, var(--primary) 16%, transparent)",
    pulse: false,
  },
  ready: {
    label: "Ready",
    icon: CheckCircle2,
    color: "text-mesh",
    bg: "color-mix(in oklch, var(--mesh) 16%, transparent)",
    pulse: false,
  },
  failed: {
    label: "Failed",
    icon: AlertCircle,
    color: "text-destructive",
    bg: "color-mix(in oklch, var(--destructive) 16%, transparent)",
    pulse: false,
  },
};

export function StatusPill({ status }: { status: CaptureStatus }) {
  const s = MAP[status];
  const Icon = s.icon;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-wider",
        s.color,
      )}
      style={{ background: s.bg }}
    >
      <span className="relative grid size-3 place-items-center">
        {s.pulse && (
          <span
            className="absolute inset-0 animate-ping rounded-full opacity-70"
            style={{ background: "currentColor" }}
          />
        )}
        <Icon className={cn("size-3", status === "analyzing" && "animate-spin")} />
      </span>
      {s.label}
    </span>
  );
}
