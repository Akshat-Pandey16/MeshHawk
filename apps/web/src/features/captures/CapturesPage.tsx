import { motion } from "motion/react";
import {
  Check,
  ChevronRight,
  CloudUpload,
  FileWarning,
  Loader2,
  Pencil,
  Plus,
  Radio,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { EmptyState } from "@/components/common/EmptyState";
import { SpotlightCard } from "@/components/common/SpotlightCard";
import { StatusPill } from "@/components/common/StatusPill";
import { PageHeader, PageShell } from "@/components/layout/PageShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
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
  useRenameCapture,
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
  const rename = useRenameCapture();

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
                onRename={(name) => rename.mutate({ id: c.id, name })}
                rerunBusy={rerun.isPending && rerun.variables === c.id}
                deleteBusy={remove.isPending && remove.variables === c.id}
                renameBusy={rename.isPending && rename.variables?.id === c.id}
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
  onRename: (name: string) => void;
  rerunBusy: boolean;
  deleteBusy: boolean;
  renameBusy: boolean;
}

function CaptureRow({
  capture,
  index,
  onOpen,
  onRerun,
  onDelete,
  onRename,
  rerunBusy,
  deleteBusy,
  renameBusy,
}: CaptureRowProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(capture.original_filename);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const accent =
    capture.status === "ready"
      ? "var(--mesh)"
      : capture.status === "failed"
        ? "var(--destructive)"
        : capture.status === "analyzing"
          ? "var(--primary)"
          : "var(--warning)";

  const startEditing = () => {
    setDraft(capture.original_filename);
    setEditing(true);
    requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });
  };

  const commit = () => {
    const trimmed = draft.trim();
    if (!trimmed || trimmed === capture.original_filename) {
      setEditing(false);
      return;
    }
    onRename(trimmed);
    setEditing(false);
  };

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

          <div className="flex flex-1 flex-col items-start gap-2 text-left">
            <div className="flex w-full flex-wrap items-center gap-2">
              {editing ? (
                <form
                  className="flex flex-1 min-w-0 items-center gap-1"
                  onSubmit={(e) => {
                    e.preventDefault();
                    commit();
                  }}
                >
                  <Input
                    ref={inputRef}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") setEditing(false);
                    }}
                    className="h-8 max-w-md text-sm"
                    aria-label="Capture name"
                  />
                  <Button
                    type="submit"
                    variant="ghost"
                    size="icon"
                    className="size-8 text-mesh hover:text-mesh"
                    disabled={renameBusy}
                    aria-label="Save name"
                  >
                    {renameBusy ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Check className="size-3.5" />
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-8"
                    onClick={() => setEditing(false)}
                    aria-label="Cancel rename"
                  >
                    <X className="size-3.5" />
                  </Button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={onOpen}
                  className="flex flex-1 items-center gap-2 text-left"
                >
                  <span className="text-base font-semibold tracking-tight">
                    {capture.original_filename}
                  </span>
                </button>
              )}
              {!editing && <StatusPill status={capture.status} />}
              {!editing && <Badge variant="outline">{capture.source}</Badge>}
            </div>
            <button
              type="button"
              onClick={onOpen}
              className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground"
            >
              <span className="tabular-nums">{formatBytes(capture.size_bytes)}</span>
              <Separator orientation="vertical" className="h-3" />
              <span>{formatRelativeTime(capture.created_at)}</span>
            </button>
          </div>

          <div className="flex items-center gap-1">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={startEditing}
                  disabled={editing}
                  aria-label="Rename capture"
                >
                  <Pencil className="size-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Rename</TooltipContent>
            </Tooltip>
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
