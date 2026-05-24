import { AlertCircle, CheckCircle2, Clock3, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { CaptureStatus } from "@/lib/types";

const STATUS_MAP: Record<
  CaptureStatus,
  { variant: "default" | "mesh" | "warning" | "destructive"; label: string; icon: typeof Clock3 }
> = {
  pending: { variant: "warning", label: "Queued", icon: Clock3 },
  analyzing: { variant: "default", label: "Analyzing", icon: Loader2 },
  ready: { variant: "mesh", label: "Ready", icon: CheckCircle2 },
  failed: { variant: "destructive", label: "Failed", icon: AlertCircle },
};

export function StatusPill({ status }: { status: CaptureStatus }) {
  const { variant, label, icon: Icon } = STATUS_MAP[status];
  return (
    <Badge variant={variant} className="gap-1.5">
      <Icon className={`size-3 ${status === "analyzing" ? "animate-spin" : ""}`} />
      {label}
    </Badge>
  );
}
