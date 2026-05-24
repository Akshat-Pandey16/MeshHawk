import { motion } from "motion/react";
import {
  ArrowRight,
  Eye,
  Network,
  Radio,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  Zap,
} from "lucide-react";
import { Link } from "react-router-dom";
import { SpotlightCard } from "@/components/common/SpotlightCard";
import { MeshCanvas } from "@/components/layout/MeshCanvas";
import { PageShell } from "@/components/layout/PageShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/stores/auth";

const FEATURES = [
  {
    icon: Network,
    title: "Real network topology",
    body: "Drop in a packet capture and see the WiFi as it actually is — every device, every link, every cluster — laid out the moment the analysis finishes.",
    accent: "var(--aurora-1)",
  },
  {
    icon: Sparkles,
    title: "Automatic mesh detection",
    body: "MeshHawk scores every connected group of devices for mesh-ness, and lights the meshes up so you can spot them at a glance.",
    accent: "var(--mesh)",
  },
  {
    icon: Eye,
    title: "Per-device details",
    body: "Click any component to see its devices, vendors, density, diameter, and the BSSIDs it belongs to — printable as a report.",
    accent: "var(--aurora-2)",
  },
  {
    icon: Radio,
    title: "Upload or live capture",
    body: "Drop in a .pcap, .pcapng, or .cap from anywhere. With a WiFi card in monitor mode you can sniff straight from the browser.",
    accent: "var(--warning)",
  },
  {
    icon: ShieldCheck,
    title: "Stays on your machine",
    body: "Captures, analyses, and credentials never leave your laptop. There's no signup with a third party and no telemetry.",
    accent: "var(--secondary)",
  },
  {
    icon: Zap,
    title: "Fast feedback",
    body: "Uploads return instantly and analysis runs in the background. The page refreshes itself when results are ready.",
    accent: "var(--aurora-3)",
  },
];

export function HomePage() {
  const isAuthed = useAuthStore((s) => !!s.accessToken);
  const ctaTo = isAuthed ? "/captures" : "/login";
  const ctaLabel = isAuthed ? "Open dashboard" : "Get started";

  return (
    <PageShell containerClassName="!max-w-none !px-0 !py-0">
      <section className="relative isolate overflow-hidden">
        <MeshCanvas className="absolute inset-0 -z-10 size-full opacity-50" />

        <div className="mx-auto flex max-w-7xl flex-col items-center gap-8 px-4 pb-24 pt-20 text-center sm:px-6 sm:pb-32 sm:pt-28">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <Badge variant="outline" className="gap-1.5 border-border-strong backdrop-blur">
              <span className="relative flex size-2">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-mesh opacity-75" />
                <span className="relative inline-flex size-2 rounded-full bg-mesh" />
              </span>
              Mesh-network intelligence
            </Badge>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.05 }}
            className="max-w-5xl text-balance text-[clamp(2.5rem,7vw,5.5rem)] font-bold leading-[1.02] tracking-[-0.025em]"
          >
            See the{" "}
            <span className="text-gradient">hidden mesh</span>
            <br />
            beneath your WiFi.
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.15 }}
            className="max-w-2xl text-balance text-base text-muted-foreground sm:text-lg"
          >
            Drop in any 802.11 packet capture. MeshHawk reconstructs the network topology, finds
            the meshes, and shows you a live map of who's really talking to whom.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.25 }}
            className="mt-2 flex flex-wrap items-center justify-center gap-3"
          >
            <Button asChild variant="gradient" size="xl" className="group">
              <Link to={ctaTo}>
                {ctaLabel}
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="xl">
              <Link to="/captures/new">
                <UploadCloud className="size-4" />
                Upload a capture
              </Link>
            </Button>
          </motion.div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-24 sm:px-6">
        <div className="mb-10 flex flex-col items-center gap-3 text-center">
          <Badge variant="outline" className="gap-1.5">
            <Sparkles className="size-3 text-primary" />
            What it does
          </Badge>
          <h2 className="text-balance text-3xl font-bold tracking-tight sm:text-4xl md:text-5xl">
            Everything you need to <span className="text-gradient">find the mesh</span>.
          </h2>
          <p className="max-w-2xl text-balance text-sm text-muted-foreground sm:text-base">
            Upload, analyze, and visualize the structure of any WiFi capture in seconds.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, i) => (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.45, delay: i * 0.04 }}
            >
              <SpotlightCard spotlightColor={f.accent} className="h-full">
                <div className="flex flex-col gap-3 p-6">
                  <div
                    className="flex size-10 items-center justify-center rounded-xl"
                    style={{
                      background: `color-mix(in oklch, ${f.accent} 18%, transparent)`,
                      color: f.accent,
                    }}
                  >
                    <f.icon className="size-5" />
                  </div>
                  <h3 className="text-lg font-semibold tracking-tight">{f.title}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">{f.body}</p>
                </div>
              </SpotlightCard>
            </motion.div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 pb-32 sm:px-6">
        <div className="relative isolate overflow-hidden rounded-3xl border border-border-strong bg-card px-6 py-14 text-center shadow-[0_30px_80px_-20px_color-mix(in_oklch,black_40%,transparent)] sm:px-12">
          <div
            aria-hidden
            className="absolute inset-0 -z-10 opacity-70"
            style={{
              background:
                "radial-gradient(circle at 30% 0%, color-mix(in oklch, var(--aurora-1) 30%, transparent), transparent 60%), radial-gradient(circle at 70% 100%, color-mix(in oklch, var(--aurora-2) 30%, transparent), transparent 60%)",
            }}
          />
          <div className="mb-4 inline-flex size-12 items-center justify-center rounded-2xl bg-secondary/15 text-secondary">
            <Zap className="size-6" />
          </div>
          <h2 className="text-balance text-3xl font-bold tracking-tight sm:text-4xl">
            Drag in a <span className="text-gradient">.pcapng</span>. We'll do the rest.
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-balance text-sm text-muted-foreground sm:text-base">
            Most captures finish in under a second. The result lives in your library and you can
            re-run, download, or share it as a printable report.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Button asChild variant="gradient" size="lg">
              <Link to={ctaTo}>
                {ctaLabel}
                <ArrowRight className="size-4" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link to="/captures/new">Upload a capture</Link>
            </Button>
          </div>
        </div>
      </section>
    </PageShell>
  );
}
