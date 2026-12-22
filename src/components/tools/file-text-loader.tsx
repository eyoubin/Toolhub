"use client";

import * as React from "react";
import { FolderOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "cn";

export const DEFAULT_MAX_BYTES = 10 * 1024 * 1024;

export type FileCheck =
  | { ok: true; empty: boolean }
  | { ok: false; error: string };

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return String(bytes) + " B";
  if (bytes < 1024 * 1024) {
    return (bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0) + " KB";
  }
  return (bytes / (1024 * 1024)).toFixed(bytes < 10 * 1024 * 1024 ? 1 : 0) + " MB";
}

export function checkTextFile(
  file: { name: string; size: number },
  maxBytes: number,
): FileCheck {
  if (file.size > maxBytes) {
    return {
      ok: false,
      error:
        file.name +
        " is " +
        formatBytes(file.size) +
        " — larger than the " +
        formatBytes(maxBytes) +
        " limit. Nothing was read.",
    };
  }
  return { ok: true, empty: file.size === 0 };
}

type Status =
  | { kind: "loaded"; message: string }
  | { kind: "note"; message: string }
  | { kind: "error"; message: string };

export interface FileTextLoaderProps {
  label?: string;
  accept: string;
  onText: (text: string, fileName: string) => void;
  maxBytes?: number;
  disabled?: boolean;
  className?: string;
}

export function FileTextLoader({
  label = "Open file",
  accept,
  onText,
  maxBytes = DEFAULT_MAX_BYTES,
  disabled = false,
  className,
}: FileTextLoaderProps) {
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const [status, setStatus] = React.useState<Status | null>(null);
  const [busy, setBusy] = React.useState(false);
  const fileInputId = React.useId();

  async function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0] ?? null;
    input.value = "";

    if (!file) return;

    const check = checkTextFile(file, maxBytes);
    if (!check.ok) {
      setStatus({ kind: "error", message: check.error });
      return;
    }

    setBusy(true);
    try {
      const text = await file.text();
      onText(text, file.name);
      if (text.length === 0) {
        setStatus({
          kind: "note",
          message: file.name + " is empty — loaded, but there is nothing to show.",
        });
      } else {
        setStatus({
          kind: "loaded",
          message: "Loaded " + file.name + " (" + formatBytes(file.size) + ")",
        });
      }
    } catch {
      setStatus({
        kind: "error",
        message:
          "Could not read " +
          file.name +
          ". The file may be locked or unreadable — try again or paste the text.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className={cn("inline-flex items-center gap-2 align-middle", className)}>
      <input
        ref={inputRef}
        id={fileInputId}
        type="file"
        accept={accept}
        onChange={handleChange}
        className="hidden"
        tabIndex={-1}
        aria-hidden="true"
      />
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={disabled || busy}
        onClick={() => inputRef.current?.click()}
        title="Reads a local file into this box — nothing leaves your device"
      >
        <FolderOpen aria-hidden />
        {busy ? "Reading…" : label}
      </Button>
      {status ? (
        <span
          className={cn(
            "text-[11px] leading-tight",
            status.kind === "error" && "text-destructive",
            status.kind === "note" && "text-amber-600 dark:text-amber-400",
            status.kind === "loaded" && "text-muted-foreground",
          )}
        >
          {status.message}
        </span>
      ) : null}
    </span>
  );
}
