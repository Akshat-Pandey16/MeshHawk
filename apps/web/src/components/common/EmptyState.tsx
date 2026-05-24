import { motion } from "motion/react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
  accent?: string;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
  accent = "var(--primary)",
}: EmptyStateProps) {
  return (
    <Card className={cn("relative overflow-hidden border-dashed border-border-strong", className)}>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{
          background: `radial-gradient(circle at 50% 0%, color-mix(in oklch, ${accent} 14%, transparent), transparent 60%)`,
        }}
      />
      <CardContent className="relative flex flex-col items-center gap-5 px-6 py-16 text-center">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="relative grid size-16 place-items-center"
        >
          <span
            className="absolute inset-0 animate-ping rounded-2xl opacity-40"
            style={{ background: `color-mix(in oklch, ${accent} 25%, transparent)` }}
          />
          <span
            className="absolute inset-0 rounded-2xl"
            style={{ background: `color-mix(in oklch, ${accent} 14%, transparent)` }}
          />
          <Icon className="relative size-6" style={{ color: accent }} />
        </motion.div>
        <div className="flex flex-col gap-1.5">
          <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
          {description && (
            <p className="max-w-md text-sm leading-relaxed text-muted-foreground">{description}</p>
          )}
        </div>
        {action}
      </CardContent>
    </Card>
  );
}
