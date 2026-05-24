import { motion } from "motion/react";
import type { LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface StatCardProps {
  label: string;
  value: string | number;
  hint?: string;
  icon: LucideIcon;
  accent?: "primary" | "secondary" | "mesh" | "warning" | "destructive";
}

const ACCENT_BG: Record<NonNullable<StatCardProps["accent"]>, string> = {
  primary: "from-primary/20 to-transparent",
  secondary: "from-secondary/20 to-transparent",
  mesh: "from-mesh/20 to-transparent",
  warning: "from-warning/20 to-transparent",
  destructive: "from-destructive/20 to-transparent",
};

const ACCENT_TEXT: Record<NonNullable<StatCardProps["accent"]>, string> = {
  primary: "text-primary",
  secondary: "text-secondary",
  mesh: "text-mesh",
  warning: "text-warning",
  destructive: "text-destructive",
};

export function StatCard({ label, value, hint, icon: Icon, accent = "primary" }: StatCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
    >
      <Card className="relative overflow-hidden">
        <div className={cn("absolute inset-0 -z-10 bg-gradient-to-br opacity-70", ACCENT_BG[accent])} />
        <CardContent className="flex items-start justify-between gap-4 p-5">
          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {label}
            </span>
            <span className="text-2xl font-bold tracking-tight tabular-nums sm:text-3xl">
              {value}
            </span>
            {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
          </div>
          <div className={cn("grid size-10 place-items-center rounded-xl bg-background/60", ACCENT_TEXT[accent])}>
            <Icon className="size-5" />
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
