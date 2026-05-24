import { motion } from "motion/react";
import { ArrowRight, Cpu, Network, Radio, ShieldCheck, Sparkles, Zap } from "lucide-react";
import { Link } from "react-router-dom";
import { PageShell } from "@/components/layout/PageShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAuthStore } from "@/stores/auth";

const FEATURES = [
  {
    icon: Network,
    title: "Topology reconstruction",
    body: "We extract QoS-data frames with scapy, build a directed MAC graph in networkx, partition by weakly-connected components, and score each one.",
  },
  {
    icon: Sparkles,
    title: "Mesh detection heuristic",
    body: "Every component is checked against a 70% degree threshold. When everyone talks to everyone, it's a mesh — and we light it green.",
  },
  {
    icon: Cpu,
    title: "Queued by ARQ",
    body: "Uploads return instantly. Analysis runs on a Redis-backed worker, with retries, observability, and a re-run button.",
  },
  {
    icon: ShieldCheck,
    title: "Local-only by design",
    body: "Postgres on your machine, JWT in your browser, no telemetry. The only outbound call is an OUI lookup, cached after the first hit.",
  },
];

export function HomePage() {
  const isAuthed = useAuthStore((s) => !!s.accessToken);
  const ctaTo = isAuthed ? "/captures" : "/login";
  const ctaLabel = isAuthed ? "Open dashboard" : "Try the demo";

  return (
    <PageShell containerClassName="!py-0">
      <section className="relative flex min-h-[calc(100vh-4rem)] flex-col items-center justify-center gap-10 px-2 py-16 text-center sm:py-24">
        <Badge variant="outline" className="gap-1.5 backdrop-blur">
          <Radio className="size-3 animate-pulse" />
          v2.0 · scapy + ARQ + Postgres
        </Badge>

        <motion.h1
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="max-w-4xl text-balance text-5xl font-bold leading-[1.05] tracking-tight sm:text-6xl md:text-7xl"
        >
          Unveiling the{" "}
          <span className="text-gradient">hidden networks</span>{" "}
          beneath your <span className="whitespace-nowrap">WiFi</span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="max-w-2xl text-balance text-base text-muted-foreground sm:text-lg"
        >
          MeshHawk reconstructs the topology of any 802.11 capture, scores every component
          for mesh-ness, and gives you a live, animated map of who's really talking to whom.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="flex flex-wrap items-center justify-center gap-3"
        >
          <Button asChild variant="gradient" size="xl" className="group">
            <Link to={ctaTo}>
              {ctaLabel}
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </Button>
          <Button asChild variant="outline" size="xl">
            <a href="http://localhost:8000/docs" target="_blank" rel="noreferrer">
              API docs
            </a>
          </Button>
        </motion.div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8, delay: 0.4 }}
          className="mt-12 flex flex-wrap items-center justify-center gap-4 text-xs text-muted-foreground"
        >
          {["scapy", "networkx", "FastAPI 0.118", "Postgres 18", "ARQ + Redis 8", "React 19", "Tailwind v4"].map(
            (chip) => (
              <span
                key={chip}
                className="rounded-full border border-border bg-background/40 px-3 py-1 backdrop-blur"
              >
                {chip}
              </span>
            ),
          )}
        </motion.div>
      </section>

      <section className="grid gap-4 px-2 pb-24 sm:grid-cols-2">
        {FEATURES.map((f, i) => (
          <motion.div
            key={f.title}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.5, delay: i * 0.05 }}
          >
            <Card className="h-full">
              <CardContent className="flex flex-col gap-3 p-6">
                <div className="flex size-10 items-center justify-center rounded-xl bg-primary/15 text-primary">
                  <f.icon className="size-5" />
                </div>
                <h3 className="text-lg font-semibold">{f.title}</h3>
                <p className="text-sm text-muted-foreground">{f.body}</p>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </section>

      <section className="flex flex-col items-center gap-6 px-2 pb-32 text-center">
        <div className="flex size-12 items-center justify-center rounded-2xl bg-secondary/15 text-secondary">
          <Zap className="size-6" />
        </div>
        <h2 className="max-w-2xl text-3xl font-bold tracking-tight sm:text-4xl">
          Drag in a <span className="text-gradient">.pcapng</span>. We'll do the rest.
        </h2>
        <p className="max-w-xl text-sm text-muted-foreground sm:text-base">
          The full pipeline runs locally on a single laptop. No cloud accounts, no API keys.
        </p>
        <Button asChild variant="gradient" size="lg">
          <Link to={ctaTo}>{ctaLabel}</Link>
        </Button>
      </section>
    </PageShell>
  );
}
