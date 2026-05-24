export type CaptureSource = "upload" | "live";
export type CaptureStatus = "pending" | "analyzing" | "ready" | "failed";

export interface User {
  id: string;
  email: string;
  display_name: string | null;
  is_active: boolean;
  is_superuser: boolean;
  created_at: string;
}

export interface TokenPair {
  access_token: string;
  refresh_token: string;
  token_type: string;
}

export interface CaptureListItem {
  id: string;
  original_filename: string;
  size_bytes: number;
  source: CaptureSource;
  status: CaptureStatus;
  created_at: string;
}

export interface Capture extends CaptureListItem {
  error_message: string | null;
  has_csv: boolean;
}

export interface MacEntry {
  mac: string;
  vendor: string | null;
  essid: string | null;
}

export function bestLabel(entry: MacEntry): string {
  return entry.essid?.trim() || entry.vendor?.trim() || entry.mac;
}

export interface ComponentResult {
  index: number;
  node_count: number;
  edge_count: number;
  density: number;
  diameter: number | null;
  is_mesh: boolean;
  bssids: string[];
  nodes: MacEntry[];
  edges: [string, string][];
}

export interface GraphResult {
  nodes: MacEntry[];
  edges: [string, string][];
  components: ComponentResult[];
  csv_first_section: Record<string, string>[];
  csv_second_section: Record<string, string>[];
}

export interface Analysis {
  id: string;
  capture_id: string;
  packet_count: number;
  node_count: number;
  edge_count: number;
  component_count: number;
  mesh_component_count: number;
  analysis_ms: number;
  created_at: string;
  result: GraphResult;
}

export interface Capabilities {
  live_capture: boolean;
  monitor_interfaces: string[];
  wireless_interfaces: string[];
  needs_root: boolean;
  reason: string | null;
}

export interface HealthResponse {
  status: string;
  version: string;
  database: boolean;
}

export interface ApiError {
  error: { code: string; message: string; detail?: unknown };
}
