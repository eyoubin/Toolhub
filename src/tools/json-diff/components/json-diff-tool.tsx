"use client";

import * as React from "react";
import { ArrowLeftRight, GitCompareArrows, Info } from "lucide-react";
import {
  MAX_CHANGES,
  MAX_DEPTH,
  MAX_INPUT_BYTES,
  diffJson,
  stringifyJsonValue,
  type DiffChange,
  type DiffChangeKind,
  type JsonDiffResult,
  type JsonValue,
} from "../engine/diff";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CopyButton } from "@/components/shared/copy-button";
import { DownloadButton } from "@/components/shared/download-button";
import { FileTextLoader, formatBytes } from "@/components/tools/file-text-loader";
import { cn } from "cn";

const KIND_LABELS: Record<DiffChangeKind, string> = {
  added: "Added",
  removed: "Removed",
  changed: "Changed",
  "type-changed": "Type changed",
};

const KIND_BADGE_CLASS: Record<DiffChangeKind, string> = {
  added:
    "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  removed: "border-destructive/40 bg-destructive/10 text-destructive",
  changed:
    "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  "type-changed":
    "border-violet-500/40 bg-violet-500/10 text-violet-700 dark:text-violet-300",
};

const MAX_PREVIEW_CHARS = 200;

type SuccessResult = Extract<JsonDiffResult, { status: "success" }>;

function sideLabel(side: "left" | "right"): string {
  return side === "left" ? "Original" : "Modified";
}

function previewValue(value: JsonValue): string {
  const text = stringifyJsonValue(value);
  if (text.length <= MAX_PREVIEW_CHARS) return text;
  return text.slice(0, MAX_PREVIEW_CHARS - 3) + "...";
}

function valueToneClass(change: DiffChange, side: "before" | "after"): string {
  if (change.kind === "added") {
    return side === "after"
      ? "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
      : "";
  }
  if (change.kind === "removed") {
    return side === "before" ? "bg-destructive/10 text-destructive" : "";
  }
  return side === "before"
    ? "bg-destructive/10 text-destructive"
    : "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300";
}

function buildReport(result: SuccessResult): string {
  return JSON.stringify(
    {
      equal: result.equal,
      counts: result.counts,
      truncated: result.truncated,
      warnings: result.warnings,
      changes: result.changes,
    },
    null,
    2,
  );
}

function ChangeRow({ change }: { change: DiffChange }) {
  return (
    <li className="space-y-1.5 px-3 py-2.5 sm:px-4">
      <div className="flex flex-wrap items-center gap-2">
        <code className="min-w-0 break-all font-mono text-xs font-medium">
          {change.path}
        </code>
        <Badge variant="outline" className={KIND_BADGE_CLASS[change.kind]}>
          {KIND_LABELS[change.kind]}
        </Badge>
      </div>
      <div className="flex flex-col gap-1.5 text-[11px] sm:flex-row sm:flex-wrap sm:items-start sm:gap-3">
        {change.before !== undefined ? (
          <div className="flex min-w-0 max-w-full items-baseline gap-1.5">
            <span className="shrink-0 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
              Before
            </span>
            <code
              className={cn(
                "min-w-0 break-all rounded px-1.5 py-0.5 font-mono",
                valueToneClass(change, "before"),
              )}
            >
              {previewValue(change.before)}
            </code>
          </div>
        ) : null}
        {change.after !== undefined ? (
          <div className="flex min-w-0 max-w-full items-baseline gap-1.5">
            <span className="shrink-0 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
              After
            </span>
            <code
              className={cn(
                "min-w-0 break-all rounded px-1.5 py-0.5 font-mono",
                valueToneClass(change, "after"),
              )}
            >
              {previewValue(change.after)}
            </code>
          </div>
        ) : null}
      </div>
    </li>
  );
}

export default function JsonDiffTool() {
  const [left, setLeft] = React.useState("");
  const [right, setRight] = React.useState("");
  const [result, setResult] = React.useState<JsonDiffResult | null>(null);

  function updateLeft(text: string) {
    setLeft(text);
    setResult(null);
  }

  function updateRight(text: string) {
    setRight(text);
    setResult(null);
  }

  function compare() {
    setResult(diffJson(left, right));
  }

  function swap() {
    const nextLeft = right;
    const nextRight = left;
    setLeft(nextLeft);
    setRight(nextRight);
    setResult((current) =>
      current === null ? null : diffJson(nextLeft, nextRight),
    );
  }

  let announce = "";
  if (result?.status === "success") {
    if (result.equal) {
      announce = "Documents are identical.";
    } else {
      announce =
        result.counts.added +
        " added, " +
        result.counts.removed +
        " removed, " +
        result.counts.changed +
        " changed, " +
        result.counts.typeChanged +
        " type changed" +
        (result.truncated ? ", results truncated" : "") +
        ".";
    }
  } else if (result?.status === "parse-error") {
    announce =
      sideLabel(result.side) +
      " JSON parse error at line " +
      result.line +
      ", column " +
      result.column +
      ".";
  } else if (result?.status === "empty-input") {
    announce = sideLabel(result.side) + " is empty.";
  } else if (result?.status === "too-large") {
    announce = sideLabel(result.side) + " exceeds the input size limit.";
  }

  const reportText =
    result?.status === "success" ? buildReport(result) : "";

  return (
    <div className="space-y-4">
      <div aria-live="polite" className="sr-only">
        {announce}
      </div>

      <p className="flex items-start gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
        JSON parsing and structural comparison run in your browser. Neither
        document leaves your device.
      </p>

      <p className="text-[11px] text-muted-foreground">
        Limits: {MAX_INPUT_BYTES / (1024 * 1024)} MB per input, up to{" "}
        {MAX_CHANGES.toLocaleString("en-US")} changes, nesting depth{" "}
        {MAX_DEPTH}. Object key order is ignored; array order matters.
      </p>

      <div className="grid gap-3 lg:grid-cols-2">
        <div className="min-w-0 rounded-xl border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
            <Label
              htmlFor="json-diff-left"
              className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground"
            >
              Original
            </Label>
            <FileTextLoader
              label="Open .json"
              accept=".json,application/json"
              maxBytes={MAX_INPUT_BYTES}
              onText={updateLeft}
              className="max-w-full"
            />
          </div>
          <Textarea
            id="json-diff-left"
            value={left}
            onChange={(event) => updateLeft(event.target.value)}
            placeholder={'Paste original JSON, e.g. {"a": 1}'}
            className="h-44 min-h-40 resize-y rounded-b-xl border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
            spellCheck={false}
          />
        </div>

        <div className="min-w-0 rounded-xl border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
            <Label
              htmlFor="json-diff-right"
              className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground"
            >
              Modified
            </Label>
            <FileTextLoader
              label="Open .json"
              accept=".json,application/json"
              maxBytes={MAX_INPUT_BYTES}
              onText={updateRight}
              className="max-w-full"
            />
          </div>
          <Textarea
            id="json-diff-right"
            value={right}
            onChange={(event) => updateRight(event.target.value)}
            placeholder={'Paste modified JSON, e.g. {"a": 2}'}
            className="h-44 min-h-40 resize-y rounded-b-xl border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
            spellCheck={false}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-card p-3">
        <Button type="button" size="sm" onClick={compare}>
          <GitCompareArrows aria-hidden /> Compare
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={swap}
          disabled={!left && !right}
        >
          <ArrowLeftRight aria-hidden /> Swap
        </Button>
        <span className="text-[11px] text-muted-foreground sm:ml-auto">
          Both documents stay in page memory.
        </span>
      </div>

      {result === null ? (
        <p className="rounded-lg border border-dashed px-3 py-2 text-xs text-muted-foreground">
          Paste JSON in both boxes, then select Compare. Results list each
          changed path with before and after values.
        </p>
      ) : null}

      {result?.status === "parse-error" ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {sideLabel(result.side)} has invalid JSON. Line {result.line}, column{" "}
          {result.column}: {result.message}
        </p>
      ) : null}

      {result?.status === "empty-input" ? (
        <p
          role="status"
          className="rounded-lg border bg-muted/30 p-3 text-sm text-muted-foreground"
        >
          {sideLabel(result.side)} is empty. Add JSON to both boxes to compare.
        </p>
      ) : null}

      {result?.status === "too-large" ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {sideLabel(result.side)} is {formatBytes(result.byteLength)}, which
          exceeds the {formatBytes(result.maxBytes)} limit. Nothing was
          compared.
        </p>
      ) : null}

      {result?.status === "success" ? (
        <div className="space-y-3">
          <div className="space-y-2 rounded-xl border bg-card p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium">Summary</span>
              {result.equal ? (
                <Badge
                  variant="outline"
                  className="border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                >
                  Identical
                </Badge>
              ) : (
                <>
                  <Badge
                    variant="outline"
                    className={KIND_BADGE_CLASS.added}
                  >
                    Added: {result.counts.added}
                  </Badge>
                  <Badge
                    variant="outline"
                    className={KIND_BADGE_CLASS.removed}
                  >
                    Removed: {result.counts.removed}
                  </Badge>
                  <Badge
                    variant="outline"
                    className={KIND_BADGE_CLASS.changed}
                  >
                    Changed: {result.counts.changed}
                  </Badge>
                  <Badge
                    variant="outline"
                    className={KIND_BADGE_CLASS["type-changed"]}
                  >
                    Type changed: {result.counts.typeChanged}
                  </Badge>
                </>
              )}
              {result.truncated ? (
                <Badge
                  variant="outline"
                  className="border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                >
                  Truncated
                </Badge>
              ) : null}
              <div className="flex flex-wrap gap-2 sm:ml-auto">
                <CopyButton text={reportText} label="Copy report JSON" />
                <DownloadButton
                  text={reportText}
                  filename="json-diff-report.json"
                  label="Download .json"
                />
              </div>
            </div>

            {result.equal ? (
              <p className="text-xs text-muted-foreground">
                Both documents are structurally identical. There are no changes
                to list.
              </p>
            ) : null}

            {result.warnings.length > 0 ? (
              <ul
                role="status"
                className="space-y-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300"
              >
                {result.warnings.map((warning, index) => (
                  <li key={index}>{warning}</li>
                ))}
              </ul>
            ) : null}
          </div>

          {result.changes.length > 0 ? (
            <div className="overflow-hidden rounded-xl border">
              <div className="flex flex-wrap items-center gap-2 border-b bg-muted/40 px-4 py-2 text-xs font-medium text-muted-foreground">
                <GitCompareArrows className="size-3.5" aria-hidden />
                Changes:{" "}
                {result.changes.length.toLocaleString("en-US")}
                {result.truncated ? " (truncated)" : ""}
              </div>
              <ul className="max-h-[640px] divide-y overflow-auto">
                {result.changes.map((change, index) => (
                  <ChangeRow
                    key={change.path + ":" + change.kind + ":" + index}
                    change={change}
                  />
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}