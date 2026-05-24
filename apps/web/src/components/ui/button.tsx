import { Slot } from "@radix-ui/react-slot";
import { type VariantProps, cva } from "class-variance-authority";
import type * as React from "react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  [
    "relative inline-flex items-center justify-center gap-2 whitespace-nowrap select-none",
    "rounded-lg text-sm font-medium",
    "transition-[transform,box-shadow,background,color,border-color] duration-150",
    "active:scale-[0.98]",
    "disabled:pointer-events-none disabled:opacity-50",
    "[&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 [&_svg]:shrink-0",
    "outline-none focus-visible:ring-[3px] focus-visible:ring-ring/55",
  ].join(" "),
  {
    variants: {
      variant: {
        default: [
          "bg-primary text-primary-foreground border border-transparent",
          "shadow-[0_1px_0_0_color-mix(in_oklch,white_18%,transparent)_inset,0_2px_8px_-2px_color-mix(in_oklch,var(--primary)_55%,transparent)]",
          "hover:bg-primary hover:brightness-110",
          "hover:shadow-[0_1px_0_0_color-mix(in_oklch,white_22%,transparent)_inset,0_8px_24px_-6px_color-mix(in_oklch,var(--primary)_70%,transparent)]",
          "hover:-translate-y-[1px]",
        ].join(" "),
        gradient: [
          "text-white border-0",
          "bg-[linear-gradient(110deg,var(--aurora-1)_0%,var(--aurora-2)_100%)]",
          "shadow-[inset_0_1px_0_0_rgba(255,255,255,0.25),0_4px_18px_-4px_color-mix(in_oklch,var(--aurora-2)_55%,transparent)]",
          "hover:brightness-110 hover:-translate-y-[1px]",
          "hover:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.35),0_12px_32px_-8px_color-mix(in_oklch,var(--aurora-2)_70%,transparent)]",
        ].join(" "),
        destructive: [
          "bg-destructive text-destructive-foreground border border-transparent",
          "shadow-[0_1px_0_0_color-mix(in_oklch,white_15%,transparent)_inset,0_2px_8px_-2px_color-mix(in_oklch,var(--destructive)_55%,transparent)]",
          "hover:brightness-110 hover:-translate-y-[1px]",
        ].join(" "),
        outline: [
          "bg-surface text-foreground border border-border-strong",
          "shadow-[0_1px_0_0_color-mix(in_oklch,white_8%,transparent)_inset]",
          "hover:bg-accent hover:text-accent-foreground hover:border-accent-foreground/30",
        ].join(" "),
        secondary: [
          "bg-secondary text-secondary-foreground border border-transparent",
          "shadow-[0_1px_0_0_color-mix(in_oklch,white_15%,transparent)_inset,0_2px_8px_-2px_color-mix(in_oklch,var(--secondary)_55%,transparent)]",
          "hover:brightness-110 hover:-translate-y-[1px]",
        ].join(" "),
        ghost: [
          "bg-transparent text-foreground border border-transparent",
          "hover:bg-accent hover:text-accent-foreground",
        ].join(" "),
        link: "text-primary underline-offset-4 hover:underline border-0 active:scale-100",
      },
      size: {
        default: "h-10 px-4 has-[>svg]:px-3.5",
        sm: "h-8 rounded-md px-3 text-xs",
        lg: "h-11 px-5 text-sm has-[>svg]:px-4",
        xl: "h-13 px-7 text-base font-semibold has-[>svg]:px-6",
        icon: "size-10",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean };

function Button({ className, variant, size, asChild = false, ...props }: ButtonProps) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
