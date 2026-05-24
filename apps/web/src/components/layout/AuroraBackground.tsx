import { motion } from "motion/react";

export function AuroraBackground() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      <div className="absolute inset-0 bg-grid bg-grid-fade opacity-60" />
      <motion.div
        className="absolute -top-32 -left-32 size-[60vw] max-w-[900px] rounded-full"
        style={{
          background:
            "radial-gradient(closest-side, color-mix(in oklch, var(--aurora-1) 55%, transparent), transparent 70%)",
          filter: "blur(60px)",
        }}
        animate={{ x: [0, 40, -20, 0], y: [0, 30, -10, 0] }}
        transition={{ duration: 18, repeat: Number.POSITIVE_INFINITY, ease: "easeInOut" }}
      />
      <motion.div
        className="absolute -bottom-40 -right-32 size-[55vw] max-w-[850px] rounded-full"
        style={{
          background:
            "radial-gradient(closest-side, color-mix(in oklch, var(--aurora-2) 55%, transparent), transparent 70%)",
          filter: "blur(70px)",
        }}
        animate={{ x: [0, -30, 20, 0], y: [0, -20, 10, 0] }}
        transition={{ duration: 20, repeat: Number.POSITIVE_INFINITY, ease: "easeInOut" }}
      />
      <motion.div
        className="absolute top-1/3 left-1/2 size-[40vw] max-w-[600px] -translate-x-1/2 rounded-full opacity-50"
        style={{
          background:
            "radial-gradient(closest-side, color-mix(in oklch, var(--aurora-3) 35%, transparent), transparent 70%)",
          filter: "blur(80px)",
        }}
        animate={{ scale: [1, 1.1, 1], opacity: [0.4, 0.55, 0.4] }}
        transition={{ duration: 12, repeat: Number.POSITIVE_INFINITY, ease: "easeInOut" }}
      />
    </div>
  );
}
