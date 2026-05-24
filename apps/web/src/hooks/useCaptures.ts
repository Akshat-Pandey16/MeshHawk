import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  analysesApi,
  capturesApi,
  liveApi,
  readApiError,
  systemApi,
  triggerBlobDownload,
} from "@/lib/api";

const QK = {
  captures: ["captures"] as const,
  capture: (id: string) => ["captures", id] as const,
  analysis: (id: string) => ["analyses", id] as const,
  capabilities: ["live", "capabilities"] as const,
  health: ["system", "health"] as const,
};

export function useCaptures() {
  return useQuery({
    queryKey: QK.captures,
    queryFn: capturesApi.list,
    refetchInterval: (q) => {
      const data = q.state.data ?? [];
      return data.some((c) => c.status === "pending" || c.status === "analyzing") ? 1500 : 30_000;
    },
  });
}

export function useCapture(id: string | undefined) {
  return useQuery({
    queryKey: QK.capture(id ?? "none"),
    enabled: !!id,
    queryFn: () => capturesApi.get(id!),
    refetchInterval: (q) => {
      const s = q.state.data?.status;
      return s === "pending" || s === "analyzing" ? 1200 : false;
    },
  });
}

export function useAnalysis(captureId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: QK.analysis(captureId ?? "none"),
    enabled: !!captureId && enabled,
    queryFn: () => analysesApi.getByCapture(captureId!),
    staleTime: 60_000,
  });
}

export function useUploadCapture(onProgress?: (p: number) => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ pcap, csv }: { pcap: File; csv: File | null }) =>
      capturesApi.upload(pcap, csv, onProgress),
    onSuccess: async (capture) => {
      await qc.invalidateQueries({ queryKey: QK.captures });
      toast.success(`Uploaded ${capture.original_filename}. Analysis queued.`);
    },
    onError: (e) => toast.error(readApiError(e, "Upload failed.")),
  });
}

export function useDeleteCapture() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => capturesApi.remove(id),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: QK.captures });
      toast.success("Capture deleted.");
    },
    onError: (e) => toast.error(readApiError(e, "Delete failed.")),
  });
}

export function useRenameCapture() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) =>
      capturesApi.rename(id, name),
    onSuccess: async (capture) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: QK.captures }),
        qc.invalidateQueries({ queryKey: QK.capture(capture.id) }),
      ]);
      toast.success("Renamed.");
    },
    onError: (e) => toast.error(readApiError(e, "Rename failed.")),
  });
}

export function useDownloadReport() {
  return useMutation({
    mutationFn: async (captureId: string) => {
      const { blob, filename } = await analysesApi.downloadPdf(captureId);
      triggerBlobDownload(blob, filename);
    },
    onError: (e) => toast.error(readApiError(e, "Could not generate the report.")),
  });
}

export function useRerunAnalysis() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => analysesApi.rerun(id),
    onSuccess: async (_, id) => {
      await qc.invalidateQueries({ queryKey: QK.capture(id) });
      await qc.invalidateQueries({ queryKey: QK.captures });
      toast.success("Re-analysis queued.");
    },
    onError: (e) => toast.error(readApiError(e, "Could not queue re-run.")),
  });
}

export function useCapabilities() {
  return useQuery({
    queryKey: QK.capabilities,
    queryFn: liveApi.capabilities,
    staleTime: 30 * 1000,
    refetchInterval: 30 * 1000,
  });
}

export function useEnableMonitor() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (iface: string) => liveApi.enableMonitor(iface),
    onSuccess: async (data) => {
      qc.setQueryData(QK.capabilities, data.capabilities);
      toast.success(`Monitor mode enabled on ${data.interface}.`);
    },
    onError: (e) => toast.error(readApiError(e, "Could not enable monitor mode.")),
  });
}

export function useDisableMonitor() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (iface: string) => liveApi.disableMonitor(iface),
    onSuccess: async (data) => {
      qc.setQueryData(QK.capabilities, data.capabilities);
      toast.success(`Monitor mode disabled on ${data.interface}.`);
    },
    onError: (e) => toast.error(readApiError(e, "Could not disable monitor mode.")),
  });
}

export function useStartLiveCapture() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: liveApi.start,
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: QK.captures });
      toast.success("Live capture complete. Analysis queued.");
    },
    onError: (e) => toast.error(readApiError(e, "Live capture failed.")),
  });
}

export function useHealth() {
  return useQuery({
    queryKey: QK.health,
    queryFn: systemApi.health,
    refetchInterval: 30_000,
  });
}
