import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface PowerChartProps {
  data: Record<string, string>[];
}

function parsePower(value: string | undefined): number | null {
  if (!value) return null;
  const n = Number.parseInt(value.trim(), 10);
  return Number.isFinite(n) ? n : null;
}

function shortBssid(b: string): string {
  return b.length > 11 ? `${b.slice(-8)}` : b;
}

export function PowerChart({ data }: PowerChartProps) {
  const rows = data
    .map((row) => ({
      bssid: shortBssid(row.BSSID ?? row.bssid ?? ""),
      essid: row.ESSID ?? row.essid ?? "",
      power: parsePower(row.Power ?? row.power),
    }))
    .filter((r): r is { bssid: string; essid: string; power: number } => r.power !== null)
    .sort((a, b) => b.power - a.power)
    .slice(0, 12);

  if (rows.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Power per BSSID</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          No power readings available. Attach an airodump CSV to populate this chart.
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Power per BSSID (dBm)</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} margin={{ top: 8, right: 16, bottom: 8, left: -16 }}>
              <defs>
                <linearGradient id="powerGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--aurora-1)" stopOpacity={0.95} />
                  <stop offset="100%" stopColor="var(--aurora-2)" stopOpacity={0.6} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="var(--border)" strokeDasharray="2 4" />
              <XAxis
                dataKey="bssid"
                tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                interval={0}
                angle={-22}
                textAnchor="end"
                height={50}
              />
              <YAxis tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} />
              <Tooltip
                cursor={{ fill: "color-mix(in oklch, var(--primary) 8%, transparent)" }}
                contentStyle={{
                  background: "var(--popover)",
                  border: "1px solid var(--border)",
                  borderRadius: 10,
                  color: "var(--foreground)",
                  fontSize: 12,
                }}
              />
              <Bar dataKey="power" radius={[6, 6, 0, 0]} fill="url(#powerGrad)" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
