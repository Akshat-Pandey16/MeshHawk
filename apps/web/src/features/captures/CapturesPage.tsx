import { motion } from "motion/react";
import {
  ChevronRight,
  CloudUpload,
  FileWarning,
  Loader2,
  Plus,
  Radio,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { EmptyState } from "@/components/common/EmptyState";
import { SpotlightCard } from "@/components/common/SpotlightCard";
import { StatusPill } from "@/components/common/StatusPill";
import { PageHeader, PageShell } from "@/components/layout/PageShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  useCaptures,
  useCapabilities,
  useDeleteCapture,
  useRerunAnalysis,
} from "@/hooks/useCaptures";
import type { CaptureListItem } from "@/lib/types";
import { formatBytes, formatRelativeTime } from "@/lib/utils";

export function CapturesPage() {
  const captures = useCaptures();
  const capabilities = useCapabilities();
  const navigate = useNavigate();
  const rerun = useRerunAnalysis();
  const remove = useDeleteCapture();

  return (
    <PageShell>
      <PageHeader
        eyebrow="Library"
        title="Captures"
        description="Every pcap you've analyzed lives here. Click a row to inspect the topology, or queue a fresh one."
        actions={
          <>
            {capabilities.data?.live_capture && (
              <Button asChild variant="outline" size="lg">
                <Link to="/live">
                  <Radio className="size-4" />
                  Live scan
                </Link>
              </Button>
            )}
            <Button asChild variant="gradient" size="lg">
              <Link to="/captures/new">
                <Plus className="size-4" />
                New capture
              </Link>
            </Button>
          </>
        }
      />

      {captures.isLoading ? (
        <div className="grid gap-3">
          {[0, 1, 2].map((i) => (
            <Card key={i}>
              <CardContent className="h-20 bg-shimmer animate-shimmer rounded-2xl" />
            </Card>
          ))}
        </div>
      ) : captures.isError ? (
        <EmptyState
          icon={FileWarning}
          title="Couldn't load captures"
          description="The API isn't responding. Check that the backend is running and try again."
          accent="var(--destructive)"
          action={
            <Button variant="outline" onClick={() => captures.refetch()}>
              <RefreshCw className="size-4" />
              Retry
            </Button>
          }
        />
      ) : (captures.data ?? []).length === 0 ? (
        <EmptyState
          icon={CloudUpload}
          title="No captures yet"
          description="Drop a .pcap or .pcapng to get started. Analysis runs in the background and the row updates in real time."
          action={
            <Button asChild variant="gradient">
              <Link to="/captures/new">
                <Plus className="size-4" />
                Upload your first capture
              </Link>
            </Button>
          }
        />
      ) : (
        <TooltipProvider delayDuration={200}>
          <ul className="flex flex-col gap-2.5">
            {captures.data!.map((c, i) => (
              <CaptureRow
                key={c.id}
                capture={c}
                index={i}
                onOpen={() => navigate(`/captures/${c.id}`)}
                onRerun={() => rerun.mutate(c.id)}
                onDelete={() => remove.mutate(c.id)}
                rerunBusy={rerun.isPending && rerun.variables === c.id}
                deleteBusy={remove.isPending && remove.variables === c.id}
              />
            ))}
          </ul>
        </TooltipProvider>
      )}
    </PageShell>
  );
}

interface CaptureRowProps {
  capture: CaptureListItem;
  index: number;
  onOpen: () => void;
  onRerun: () => void;
  onDelete: () => void;
  rerunBusy: boolean;
  deleteBusy: boolean;
}

function CaptureRow({
  capture,
  index,
  onOpen,
  onRerun,
  onDelete,
  rerunBusy,
  deleteBusy,
}: CaptureRowProps) {
  const accent =
    capture.status === "ready"
      ? "var(--mesh)"
      : capture.status === "failed"
        ? "var(--destructive)"
        : capture.status === "analyzing"
          ? "var(--primary)"
          : "var(--warning)";

  return (
    <motion.li
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.04, duration: 0.3 }}
    >
      <SpotlightCard spotlightColor={accent}>
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-5 sm:p-5">
          <span
            aria-hidden
            className="hidden h-12 w-1 shrink-0 rounded-full sm:block"
            style={{ background: `linear-gradient(180deg, ${accent}, transparent)` }}
          />
          <button
            type="button"
            onClick={onOpen}
            className="flex flex-1 flex-col items-start gap-2 text-left"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-base font-semibold tracking-tight">
                {capture.original_filename}
              </span>
              <StatusPill status={capture.status} />
              <Badge variant="outline">{capture.source}</Badge>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <span className="tabular-nums">{formatBytes(capture.size_bytes)}</span>
              <Separator orientation="vertical" className="h-3" />
              <span>{formatRelativeTime(capture.created_at)}</span>
            </div>
          </button>

          <div className="flex items-center gap-1">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={onRerun}
                  disabled={rerunBusy || capture.status === "analyzing"}
                  aria-label="Re-run analysis"
                >
                  {rerunBusy ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <RefreshCw className="size-4" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent>Re-run analysis</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={onDelete}
                  disabled={deleteBusy}
                  className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                  aria-label="Delete capture"
                >
                  {deleteBusy ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Trash2 className="size-4" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent>Delete capture</TooltipContent>
            </Tooltip>
            <button
              type="button"
              onClick={onOpen}
              className="hidden rounded-md p-2 text-muted-foreground transition-colors hover:text-foreground sm:inline-flex"
              aria-label="Open"
            >
              <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
      </SpotlightCard>
    </motion.li>
  );
}
