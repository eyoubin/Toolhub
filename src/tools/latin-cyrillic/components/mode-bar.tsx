"use client";

import { cn } from "cn";

export type ToolMode =
  | "convert"
  | "twins"
  | "analyze"
  | "normalize"
  | "generate";

export const MODES: { id: ToolMode; label: string }[] = [
  { id: "convert", label: "Full Transliteration" },
  { id: "twins", label: "Visual Twins Only" },
  { id: "analyze", label: "Analyze & Detect" },
  { id: "normalize", label: "Normalize / Clean" },
  { id: "generate", label: "Robustness Test" },
];

export function ModeBar({
  value,
  onChange,
}: {
  value: ToolMode;
  onChange: (mode: ToolMode) => void;
}) {
  return (
    <div
      role="tablist"
      aria-label="Conversion mode"
      className="flex flex-wrap gap-1 rounded-lg border bg-muted/40 p-1"
    >
      {MODES.map((mode) => {
        const active = mode.id === value;
        return (
          <button
            key={mode.id}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(mode.id)}
            className={cn(
              "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
              active
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {mode.label}
          </button>
        );
      })}
    </div>
  );
}
