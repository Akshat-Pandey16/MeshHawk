import { motion } from "motion/react";
import { ChevronRight, Network, Sparkles, Waypoints } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { ComponentResult } from "@/lib/types";

interface ComponentCardProps {
  component: ComponentResult;
  active: boolean;
  onSelect: () => void;
}

export function ComponentCard({ component, active, onSelect }: ComponentCardProps) {
  return (
    <motion.button
      layout
      type="button"
      onClick={onSelect}
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.98 }}
      className="w-full text-left"
    >
      <Card
        className={cn(
          "transition-all",
          active && "border-glow ring-1 ring-primary/40",
          component.is_mesh && "bg-mesh/5",
        )}
      >
        <CardHeader className="flex flex-row items-start justify-between gap-3 pb-3">
          <div className="flex flex-col gap-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Component {component.index}
            </span>
            <h4 className="text-base font-semibold leading-tight">
              {component.node_count} nodes · {component.edge_count} edges
            </h4>
          </div>
          <div className="flex flex-col items-end gap-1">
            {component.is_mesh ? (
              <Badge variant="mesh" className="gap-1">
                <Sparkles className="size-3" />
                Mesh
              </Badge>
            ) : (
              <Badge variant="outline">Star/Ad-hoc</Badge>
            )}
            <ChevronRight className="size-4 text-muted-foreground" />
          </div>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-2 pt-0 sm:grid-cols-3">
          <Metric icon={Network} label="Density" value={component.density.toFixed(3)} />
          <Metric
            icon={Waypoints}
            label="Diameter"
            value={component.diameter?.toString() ?? "—"}
          />
          <Metric
            icon={Sparkles}
            label="BSSIDs"
            value={component.bssids.length.toString()}
          />
        </CardContent>
      </Card>
    </motion.button>
  );
}

function Metric({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Network;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-border/60 bg-background/40 px-2.5 py-1.5">
      <Icon className="size-3.5 text-muted-foreground" />
      <div className="flex flex-col leading-tight">
        <span className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</span>
        <span className="text-sm font-semibold tabular-nums">{value}</span>
      </div>
    </div>
  );
}
