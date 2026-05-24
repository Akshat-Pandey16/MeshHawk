import { CloudUpload, FileText, Loader2, X } from "lucide-react";
import { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import { useNavigate } from "react-router-dom";
import { PageHeader, PageShell } from "@/components/layout/PageShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useUploadCapture } from "@/hooks/useCaptures";
import { cn, formatBytes } from "@/lib/utils";

const PCAP_TYPES = {
  "application/vnd.tcpdump.pcap": [".pcap", ".pcapng", ".cap"],
  "application/octet-stream": [".pcap", ".pcapng", ".cap"],
};

export function UploadPage() {
  const [pcap, setPcap] = useState<File | null>(null);
  const [csv, setCsv] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const navigate = useNavigate();
  const upload = useUploadCapture(setProgress);

  const onSubmit = () => {
    if (!pcap) return;
    upload.mutate(
      { pcap, csv },
      {
        onSuccess: (capture) => navigate(`/captures/${capture.id}`),
      },
    );
  };

  return (
    <PageShell containerClassName="max-w-3xl">
      <PageHeader
        eyebrow="New capture"
        title="Upload a packet capture"
        description="A .pcap / .pcapng is required. Attach an airodump-ng .csv to enrich the analysis with power readings and ESSIDs."
      />

      <div className="grid gap-5">
        <Dropzone
          label="Packet capture (.pcap / .pcapng / .cap)"
          required
          file={pcap}
          accept={PCAP_TYPES}
          onSelect={setPcap}
          onClear={() => setPcap(null)}
        />

        <Dropzone
          label="airodump-ng CSV (optional)"
          file={csv}
          accept={{ "text/csv": [".csv"] }}
          onSelect={setCsv}
          onClear={() => setCsv(null)}
        />

        {upload.isPending && (
          <Card>
            <CardContent className="flex flex-col gap-3 p-5">
              <div className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2">
                  <Loader2 className="size-4 animate-spin text-primary" />
                  Uploading…
                </span>
                <span className="tabular-nums text-muted-foreground">{progress}%</span>
              </div>
              <Progress value={progress} />
            </CardContent>
          </Card>
        )}

        <div className="flex flex-col-reverse justify-end gap-2 sm:flex-row">
          <Button variant="ghost" onClick={() => navigate(-1)} disabled={upload.isPending}>
            Cancel
          </Button>
          <Button
            variant="gradient"
            size="lg"
            disabled={!pcap || upload.isPending}
            onClick={onSubmit}
          >
            {upload.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <CloudUpload className="size-4" />
            )}
            Upload &amp; analyze
          </Button>
        </div>
      </div>
    </PageShell>
  );
}

interface DropzoneProps {
  label: string;
  required?: boolean;
  file: File | null;
  accept: Record<string, string[]>;
  onSelect: (file: File) => void;
  onClear: () => void;
}

function Dropzone({ label, required, file, accept, onSelect, onClear }: DropzoneProps) {
  const onDrop = useCallback(
    (accepted: File[]) => {
      const f = accepted[0];
      if (f) onSelect(f);
    },
    [onSelect],
  );

  const { getRootProps, getInputProps, isDragActive, isDragReject } = useDropzone({
    onDrop,
    accept,
    multiple: false,
    maxSize: 200 * 1024 * 1024,
  });

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {label}
          {required && <span className="ml-1 text-destructive">*</span>}
        </span>
        {file && (
          <button
            type="button"
            onClick={onClear}
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            Clear
          </button>
        )}
      </div>

      <div
        {...getRootProps({
          className: cn(
            "group relative flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border bg-background/30 px-6 py-10 text-center transition-all cursor-pointer",
            "hover:border-primary/60 hover:bg-primary/5",
            isDragActive && "border-primary bg-primary/10",
            isDragReject && "border-destructive bg-destructive/5",
            file && "border-solid border-border bg-background/60 py-6",
          ),
        })}
      >
        <input {...getInputProps()} />
        {file ? (
          <div className="flex w-full items-center gap-3">
            <div className="grid size-10 place-items-center rounded-lg bg-primary/10 text-primary">
              <FileText className="size-5" />
            </div>
            <div className="flex flex-1 flex-col text-left">
              <span className="text-sm font-medium">{file.name}</span>
              <span className="text-xs text-muted-foreground">{formatBytes(file.size)}</span>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClear();
              }}
              className="rounded-full p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              aria-label="Remove file"
            >
              <X className="size-4" />
            </button>
          </div>
        ) : (
          <>
            <CloudUpload className="size-9 text-muted-foreground transition-colors group-hover:text-primary" />
            <span className="text-sm font-medium">
              {isDragActive ? "Drop the file" : "Drag a file here or click to browse"}
            </span>
            <span className="text-xs text-muted-foreground">
              Up to 200&nbsp;MB
            </span>
          </>
        )}
      </div>
    </div>
  );
}
