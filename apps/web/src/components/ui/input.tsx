import type * as React from "react";
import { cn } from "@/lib/utils";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "flex h-11 w-full rounded-lg border border-border-strong bg-surface px-3.5 py-1 text-sm",
        "shadow-[0_1px_0_0_color-mix(in_oklch,var(--foreground)_4%,transparent)_inset]",
        "placeholder:text-muted-foreground/70",
        "transition-[color,box-shadow,background,border-color] duration-150",
        "hover:border-foreground/25",
        "focus-visible:border-primary focus-visible:bg-surface focus-visible:ring-[3px] focus-visible:ring-ring/45",
        "disabled:cursor-not-allowed disabled:opacity-50",
        "file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground",
        "aria-invalid:border-destructive aria-invalid:ring-destructive/30",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
