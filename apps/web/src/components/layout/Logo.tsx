import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div className="relative grid place-items-center">
        <svg viewBox="0 0 32 32" className="size-7" aria-hidden>
          <defs>
            <linearGradient id="lg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="var(--aurora-1)" />
              <stop offset="100%" stopColor="var(--aurora-2)" />
            </linearGradient>
          </defs>
          <g
            stroke="url(#lg)"
            strokeWidth={1.4}
            strokeLinecap="round"
            fill="none"
          >
            <circle cx="16" cy="16" r="2.2" fill="url(#lg)" stroke="none" />
            <circle cx="6" cy="8" r="1.8" fill="url(#lg)" stroke="none" />
            <circle cx="26" cy="9" r="1.8" fill="url(#lg)" stroke="none" />
            <circle cx="8" cy="24" r="1.8" fill="url(#lg)" stroke="none" />
            <circle cx="24" cy="24" r="1.8" fill="url(#lg)" stroke="none" />
            <line x1="16" y1="16" x2="6" y2="8" />
            <line x1="16" y1="16" x2="26" y2="9" />
            <line x1="16" y1="16" x2="8" y2="24" />
            <line x1="16" y1="16" x2="24" y2="24" />
            <line x1="6" y1="8" x2="26" y2="9" />
            <line x1="8" y1="24" x2="24" y2="24" />
          </g>
        </svg>
        <span className="absolute inset-0 -z-10 rounded-full bg-primary/30 blur-md" />
      </div>
      <span className="text-base font-semibold tracking-wide text-gradient">
        MeshHawk
      </span>
    </div>
  );
}
