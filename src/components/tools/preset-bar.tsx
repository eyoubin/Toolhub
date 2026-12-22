"use client";

import * as React from "react";
import { Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "cn";
import { useLocalPresets } from "./use-local-presets";

export interface PresetBarProps {
  toolSlug: string;
  onCapture: () => unknown;
  onApply: (data: unknown) => void;
  storageLabel?: string;
  storageDetail?: string;
  className?: string;
}

export function PresetBar({
  toolSlug,
  onCapture,
  onApply,
  storageLabel = "in this browser only",
  storageDetail,
  className,
}: PresetBarProps) {
  const { presets, save, apply, remove, clearAll, lastError, notice, unavailable } =
    useLocalPresets(toolSlug);
  const [naming, setNaming] = React.useState(false);
  const [name, setName] = React.useState("");
  const [confirmingClear, setConfirmingClear] = React.useState(false);
  const inputId = React.useId();

  function handleSave() {
    const ok = save(name, onCapture());
    if (ok) {
      setName("");
      setNaming(false);
    }
  }

  function handleApply(id: string) {
    const data = apply(id);
    if (data !== undefined) onApply(data);
  }

  if (unavailable) {
    return (
      <div className={cn("rounded-lg border bg-muted/30 px-3 py-2 text-xs text-muted-foreground", className)}>
        Presets are unavailable in this browser.
      </div>
    );
  }

  return (
    <div className={cn("space-y-1.5 rounded-lg border bg-card px-3 py-2", className)}>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[10px] uppercase tracking-wide text-muted-foreground">Presets</span>

        {presets.map((preset) => (
          <span
            key={preset.id}
            className="inline-flex items-center gap-1 rounded-full border bg-background pl-2.5 pr-1 py-0.5 text-[11px]"
          >
            <button
              type="button"
              onClick={() => handleApply(preset.id)}
              title="Apply this preset"
              className="text-muted-foreground transition-colors hover:text-foreground"
            >
              {preset.name}
            </button>
            <button
              type="button"
              onClick={() => remove(preset.id)}
              title="Delete this preset"
              aria-label={`Delete preset ${preset.name}`}
              className="rounded-full p-0.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <X className="size-3" aria-hidden />
            </button>
          </span>
        ))}

        {naming ? (
          <span className="inline-flex items-center gap-1.5">
            <Input
              id={inputId}
              value={name}
              onChange={(event) => setName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") handleSave();
                if (event.key === "Escape") {
                  setNaming(false);
                  setName("");
                }
              }}
              placeholder={`Preset ${presets.length + 1}`}
              maxLength={60}
              autoFocus
              className="h-7 w-40 text-xs"
            />
            <Button type="button" size="sm" className="h-7" onClick={handleSave}>
              Save
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7"
              onClick={() => {
                setNaming(false);
                setName("");
              }}
            >
              Cancel
            </Button>
          </span>
        ) : (
          <Button type="button" variant="outline" size="sm" className="h-7" onClick={() => setNaming(true)}>
            <Plus aria-hidden /> Save current
          </Button>
        )}

        {presets.length > 0 ? (
          confirmingClear ? (
            <span className="inline-flex items-center gap-1.5 text-xs">
              Clear all {presets.length}?
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7"
                onClick={() => {
                  clearAll();
                  setConfirmingClear(false);
                }}
              >
                Yes
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7"
                onClick={() => setConfirmingClear(false)}
              >
                No
              </Button>
            </span>
          ) : (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 text-destructive hover:text-destructive"
              onClick={() => setConfirmingClear(true)}
            >
              <Trash2 aria-hidden /> Clear stored presets
            </Button>
          )
        ) : null}
      </div>

      {lastError ? <p role="alert" className="text-xs text-destructive">{lastError}</p> : null}
      {notice ? <p className="text-xs text-amber-600 dark:text-amber-400">{notice}</p> : null}

      <p className="text-[11px] leading-tight text-muted-foreground">
        Presets are stored {storageLabel} — nothing is transmitted.
        {storageDetail ? ` ${storageDetail}` : ""}
      </p>
    </div>
  );
}
