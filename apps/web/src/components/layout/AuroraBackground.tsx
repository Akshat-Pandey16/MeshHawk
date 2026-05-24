import { motion } from "motion/react";

export function AuroraBackground() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-background"
    >
      <div className="absolute inset-0 bg-grid bg-grid-fade opacity-40" />
      <motion.div
        className="absolute -top-40 -left-40 size-[55vw] max-w-[900px] rounded-full"
        style={{
          background:
            "radial-gradient(closest-side, color-mix(in oklch, var(--aurora-1) 38%, transparent), transparent 70%)",
          filter: "blur(80px)",
        }}
        animate={{ x: [0, 40, -20, 0], y: [0, 30, -10, 0] }}
        transition={{ duration: 20, repeat: Number.POSITIVE_INFINITY, ease: "easeInOut" }}
      />
      <motion.div
        className="absolute -bottom-48 -right-40 size-[50vw] max-w-[850px] rounded-full"
        style={{
          background:
            "radial-gradient(closest-side, color-mix(in oklch, var(--aurora-2) 38%, transparent), transparent 70%)",
          filter: "blur(90px)",
        }}
        animate={{ x: [0, -30, 20, 0], y: [0, -20, 10, 0] }}
        transition={{ duration: 22, repeat: Number.POSITIVE_INFINITY, ease: "easeInOut" }}
      />
      <motion.div
        className="absolute top-1/3 left-1/2 size-[36vw] max-w-[600px] -translate-x-1/2 rounded-full"
        style={{
          background:
            "radial-gradient(closest-side, color-mix(in oklch, var(--aurora-3) 22%, transparent), transparent 70%)",
          filter: "blur(100px)",
        }}
        animate={{ scale: [1, 1.08, 1], opacity: [0.5, 0.7, 0.5] }}
        transition={{ duration: 14, repeat: Number.POSITIVE_INFINITY, ease: "easeInOut" }}
      />
    </div>
  );
}
