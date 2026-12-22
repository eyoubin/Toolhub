import { cn } from "cn";

export interface Breakdown {
  latin: number;
  cyrillic: number;
  other: number;
}

const COLORS = {
  latin: "bg-blue-500",
  cyrillic: "bg-amber-500",
  other: "bg-muted-foreground/40",
} as const;

export function ScriptBreakdownBar({
  breakdown,
  className,
}: {
  breakdown: Breakdown;
  className?: string;
}) {
  const total = breakdown.latin + breakdown.cyrillic + breakdown.other;
  const pct = (n: number) => (total === 0 ? 0 : (n / total) * 100);
  const rows = [
    { key: "latin" as const, label: "Latin", value: breakdown.latin },
    { key: "cyrillic" as const, label: "Cyrillic", value: breakdown.cyrillic },
    { key: "other" as const, label: "Other", value: breakdown.other },
  ];

  return (
    <div className={cn("space-y-2", className)}>
      <div
        className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted"
        role="img"
        aria-label={`Script breakdown: Latin ${pct(breakdown.latin).toFixed(0)}%, Cyrillic ${pct(breakdown.cyrillic).toFixed(0)}%, Other ${pct(breakdown.other).toFixed(0)}%`}
      >
        {rows.map((row) => (
          <div
            key={row.key}
            className={COLORS[row.key]}
            style={{ width: `${pct(row.value)}%` }}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {rows.map((row) => (
          <span key={row.key} className="inline-flex items-center gap-1.5">
            <span className={cn("size-2 rounded-full", COLORS[row.key])} aria-hidden />
            {row.label} {pct(row.value).toFixed(0)}%
          </span>
        ))}
      </div>
    </div>
  );
}
