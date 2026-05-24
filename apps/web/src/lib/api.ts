import axios, { type AxiosError, type InternalAxiosRequestConfig } from "axios";
import { useAuthStore } from "@/stores/auth";
import type {
  Analysis,
  ApiError,
  Capabilities,
  Capture,
  CaptureListItem,
  HealthResponse,
  TokenPair,
  User,
} from "@/lib/types";

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000";

export const apiClient = axios.create({
  baseURL: `${BASE_URL}/api/v1`,
  withCredentials: false,
});

apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let refreshInFlight: Promise<string | null> | null = null;

async function attemptRefresh(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = (async () => {
    const refresh_token = useAuthStore.getState().refreshToken;
    if (!refresh_token) return null;
    try {
      const { data } = await axios.post<TokenPair>(`${BASE_URL}/api/v1/auth/refresh`, {
        refresh_token,
      });
      useAuthStore.getState().setTokens(data);
      return data.access_token;
    } catch {
      useAuthStore.getState().logout();
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

apiClient.interceptors.response.use(
  (r) => r,
  async (error: AxiosError<ApiError>) => {
    const original = error.config as
      | (InternalAxiosRequestConfig & { _retry?: boolean })
      | undefined;
    if (error.response?.status === 401 && original && !original._retry) {
      original._retry = true;
      const token = await attemptRefresh();
      if (token) {
        original.headers.Authorization = `Bearer ${token}`;
        return apiClient(original);
      }
    }
    return Promise.reject(error);
  },
);

export function readApiError(err: unknown, fallback = "Something went wrong."): string {
  if (axios.isAxiosError<ApiError>(err)) {
    return err.response?.data?.error?.message ?? err.message ?? fallback;
  }
  return err instanceof Error ? err.message : fallback;
}

export const authApi = {
  signup: async (payload: { email: string; password: string; display_name?: string }) =>
    (await apiClient.post<User>("/auth/signup", payload)).data,
  login: async (payload: { email: string; password: string }) =>
    (await apiClient.post<TokenPair>("/auth/login", payload)).data,
  me: async () => (await apiClient.get<User>("/auth/me")).data,
};

export const capturesApi = {
  list: async () => (await apiClient.get<CaptureListItem[]>("/captures")).data,
  get: async (id: string) => (await apiClient.get<Capture>(`/captures/${id}`)).data,
  upload: async (pcap: File, csv: File | null, onProgress?: (p: number) => void) => {
    const form = new FormData();
    form.append("pcap", pcap);
    if (csv) form.append("csv", csv);
    return (
      await apiClient.post<Capture>("/captures", form, {
        onUploadProgress: (e) => {
          if (e.total && onProgress) onProgress(Math.round((e.loaded / e.total) * 100));
        },
      })
    ).data;
  },
  rename: async (id: string, name: string) =>
    (await apiClient.patch<Capture>(`/captures/${id}`, { original_filename: name })).data,
  remove: async (id: string) => {
    await apiClient.delete(`/captures/${id}`);
  },
  downloadPcapUrl: (id: string) => `${apiClient.defaults.baseURL}/captures/${id}/file`,
  downloadCsvUrl: (id: string) => `${apiClient.defaults.baseURL}/captures/${id}/csv`,
};

export const analysesApi = {
  getByCapture: async (captureId: string) =>
    (await apiClient.get<Analysis>(`/analyses/by-capture/${captureId}`)).data,
  rerun: async (captureId: string) => {
    await apiClient.post(`/analyses/by-capture/${captureId}/rerun`);
  },
  downloadPdf: async (captureId: string): Promise<{ blob: Blob; filename: string }> => {
    const response = await apiClient.get<Blob>(`/analyses/by-capture/${captureId}/report.pdf`, {
      responseType: "blob",
    });
    const disposition = response.headers["content-disposition"] ?? "";
    const match = /filename="?([^";]+)"?/i.exec(disposition);
    const filename = match?.[1] ?? `meshhawk-report-${captureId}.pdf`;
    return { blob: response.data, filename };
  },
};

export function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const liveApi = {
  capabilities: async () =>
    (await apiClient.get<Capabilities>("/live/capabilities")).data,
  start: async (payload: {
    interface: string;
    duration_seconds: number;
    name?: string | null;
  }) => (await apiClient.post<Capture>("/live/captures", payload)).data,
  enableMonitor: async (iface: string) =>
    (
      await apiClient.post<{ interface: string; capabilities: Capabilities }>(
        "/live/monitor-mode/enable",
        { interface: iface },
      )
    ).data,
  disableMonitor: async (iface: string) =>
    (
      await apiClient.post<{ interface: string; capabilities: Capabilities }>(
        "/live/monitor-mode/disable",
        { interface: iface },
      )
    ).data,
};

export const systemApi = {
  health: async () => (await apiClient.get<HealthResponse>("/system/health")).data,
};
