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

export function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  const diff = Math.round((date.getTime() - Date.now()) / 1000);
  const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  const ranges: [number, Intl.RelativeTimeFormatUnit][] = [
    [60, "second"],
    [3600, "minute"],
    [86400, "hour"],
    [604800, "day"],
    [2592000, "week"],
    [31536000, "month"],
  ];
  for (const [limit, unit] of ranges) {
    if (Math.abs(diff) < limit) {
      const divisor = limit === 60 ? 1 : ranges[ranges.indexOf([limit, unit]) - 1][0];
      return rtf.format(Math.round(diff / divisor), unit);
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
