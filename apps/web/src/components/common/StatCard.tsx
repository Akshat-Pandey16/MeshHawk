import type { LucideIcon } from "lucide-react";
import { motion } from "motion/react";
import { Counter } from "@/components/common/Counter";
import { SpotlightCard } from "@/components/common/SpotlightCard";
import { cn } from "@/lib/utils";

interface StatCardProps {
  label: string;
  value: string | number;
  hint?: string;
  icon: LucideIcon;
  accent?: "primary" | "secondary" | "mesh" | "warning" | "destructive";
}

const ACCENT: Record<NonNullable<StatCardProps["accent"]>, { color: string; var: string }> = {
  primary: { color: "text-primary", var: "var(--primary)" },
  secondary: { color: "text-secondary", var: "var(--secondary)" },
  mesh: { color: "text-mesh", var: "var(--mesh)" },
  warning: { color: "text-warning", var: "var(--warning)" },
  destructive: { color: "text-destructive", var: "var(--destructive)" },
};

export function StatCard({ label, value, hint, icon: Icon, accent = "primary" }: StatCardProps) {
  const a = ACCENT[accent];
  const numeric = typeof value === "number" ? value : Number.parseFloat(value.replace(/,/g, ""));
  const isNumeric = Number.isFinite(numeric);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
    >
      <SpotlightCard spotlightColor={a.var} className="h-full">
        <div className="flex flex-1 items-start justify-between gap-4 p-5">
          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {label}
            </span>
            <span className="text-2xl font-bold tracking-tight tabular-nums sm:text-3xl">
              {isNumeric ? <Counter value={numeric} /> : value}
            </span>
            {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
          </div>
          <div
            className={cn("grid size-10 place-items-center rounded-xl", a.color)}
            style={{ background: `color-mix(in oklch, ${a.var} 14%, transparent)` }}
          >
            <Icon className="size-5" />
          </div>
        </div>
        <div
          aria-hidden
          className="mt-auto h-0.5 w-full"
          style={{
            background: `linear-gradient(90deg, color-mix(in oklch, ${a.var} 55%, transparent), transparent)`,
          }}
        />
      </SpotlightCard>
    </motion.div>
  );
}
