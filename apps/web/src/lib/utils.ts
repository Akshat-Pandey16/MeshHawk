import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let i = 0;
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024;
    i++;
  }
  return `${value.toFixed(value < 10 ? 2 : 1)} ${units[i]}`;
}

const RELATIVE_RANGES: { limit: number; divisor: number; unit: Intl.RelativeTimeFormatUnit }[] = [
  { limit: 60, divisor: 1, unit: "second" },
  { limit: 3600, divisor: 60, unit: "minute" },
  { limit: 86400, divisor: 3600, unit: "hour" },
  { limit: 604800, divisor: 86400, unit: "day" },
  { limit: 2592000, divisor: 604800, unit: "week" },
  { limit: 31536000, divisor: 2592000, unit: "month" },
];

export function formatRelativeTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  const diff = Math.round((date.getTime() - Date.now()) / 1000);
  const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  for (const range of RELATIVE_RANGES) {
    if (Math.abs(diff) < range.limit) {
      return rtf.format(Math.round(diff / range.divisor), range.unit);
    }
  }
  return rtf.format(Math.round(diff / 31536000), "year");
}

export function shortMac(mac: string): string {
  if (mac.length <= 8) return mac;
  return `${mac.slice(0, 5)}…${mac.slice(-5)}`;
}

export function macColor(mac: string): string {
  let hash = 0;
  for (let i = 0; i < mac.length; i++) hash = (hash * 31 + mac.charCodeAt(i)) >>> 0;
  const hue = hash % 360;
  return `oklch(0.78 0.18 ${hue})`;
}
