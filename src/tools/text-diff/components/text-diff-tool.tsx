"use client";

import * as React from "react";
import {
  ArrowLeftRight,
  GitCompareArrows,
  Info,
  Minus,
  Plus,
  Rows3,
} from "lucide-react";
import { diffText, type DiffMode } from "../engine/diff";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FileTextLoader } from "@/components/tools/file-text-loader";
import { cn } from "cn";

const MODES: { id: DiffMode; label: string }[] = [
  { id: "lines", label: "Lines" },
  { id: "words", label: "Words" },
  { id: "chars", label: "Characters" },
];

export default function TextDiffTool() {
  const [left, setLeft] = React.useState("");
  const [right, setRight] = React.useState("");
  const [mode, setMode] = React.useState<DiffMode>("lines");
  const [ignoreCase, setIgnoreCase] = React.useState(false);
  const [ignoreWhitespace, setIgnoreWhitespace] = React.useState(false);
  const result = React.useMemo(() => {
    if (!left && !right) return null;
    try {
      return {
        data: diffText(left, right, { mode, ignoreCase, ignoreWhitespace }),
        error: null as string | null,
      };
    } catch (err) {
      return {
        data: null,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }, [left, right, mode, ignoreCase, ignoreWhitespace]);

  const announce = result?.data
    ? `${result.data.added} additions, ${result.data.removed} removals, ${result.data.unchanged} unchanged`
    : "";

  function swap() {
    const previousLeft = left;
    setLeft(right);
    setRight(previousLeft);
  }

  return (
    <div className="space-y-4">
      <div aria-live="polite" className="sr-only">{announce}</div>

      <p className="flex items-start gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
        Both texts are compared in your browser and never uploaded. Compare two
        spin versions, proofread an edit, or check a translated creative&apos;s
        structure — line, word or character granularity.
      </p>

      {/* Controls */}
      <div className="flex flex-wrap items-end gap-x-5 gap-y-3 rounded-lg border bg-card p-3">
        <div className="space-y-1.5">
          <Label htmlFor="diff-mode" className="text-xs text-muted-foreground">
            Granularity
          </Label>
          <Select value={mode} onValueChange={(value) => setMode(value as DiffMode)}>
            <SelectTrigger id="diff-mode" size="sm" className="min-w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MODES.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-2 pb-1.5">
          <Switch id="diff-case" checked={ignoreCase} onCheckedChange={setIgnoreCase} />
          <Label htmlFor="diff-case" className="text-xs">Ignore case</Label>
        </div>
        <div className="flex items-center gap-2 pb-1.5">
          <Switch id="diff-ws" checked={ignoreWhitespace} onCheckedChange={setIgnoreWhitespace} />
          <Label htmlFor="diff-ws" className="text-xs">Ignore whitespace</Label>
        </div>

        <Button variant="outline" size="sm" onClick={swap} disabled={!left && !right}>
          <ArrowLeftRight aria-hidden /> Swap
        </Button>

        {result?.data ? (
          <div className="ml-auto flex flex-wrap items-center gap-3 pb-1.5 font-mono text-xs">
            <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
              <Plus className="size-3" aria-hidden /> {result.data.added}
            </span>
            <span className="flex items-center gap-1 text-destructive">
              <Minus className="size-3" aria-hidden /> {result.data.removed}
            </span>
            <span className="flex items-center gap-1 text-muted-foreground">
              <Rows3 className="size-3" aria-hidden /> {result.data.unchanged}
            </span>
          </div>
        ) : null}
      </div>

      {/* Inputs */}
      <div className="grid gap-3 lg:grid-cols-2">
        <div className="rounded-xl border bg-card">
          <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
            <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
              Original
            </span>
            <FileTextLoader
              label="Open left file"
              accept=".txt,.md,.csv"
              onText={(text) => setLeft(text)}
            />
          </div>
          <Textarea
            value={left}
            onChange={(event) => setLeft(event.target.value)}
            placeholder="Paste the first version…"
            className="h-40 resize-y rounded-b-xl border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
            spellCheck={false}
          />
        </div>
        <div className="rounded-xl border bg-card">
          <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
            <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
              Changed
            </span>
            <FileTextLoader
              label="Open right file"
              accept=".txt,.md,.csv"
              onText={(text) => setRight(text)}
            />
          </div>
          <Textarea
            value={right}
            onChange={(event) => setRight(event.target.value)}
            placeholder="Paste the second version…"
            className="h-40 resize-y rounded-b-xl border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
            spellCheck={false}
          />
        </div>
      </div>

      {result?.error ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {result.error}
        </p>
      ) : null}

      {/* Line diff */}
      {result?.data && mode === "lines" && result.data.rows.length > 0 ? (
        <div className="overflow-hidden rounded-xl border">
          <div className="flex items-center gap-2 border-b bg-muted/40 px-4 py-2 text-xs font-medium text-muted-foreground">
            <GitCompareArrows className="size-3.5" aria-hidden />
            Side-by-side diff — {result.data.rows.length} rows
          </div>
          <div className="max-h-[560px] overflow-auto">
            <table className="w-full border-collapse text-xs">
              <tbody>
                {result.data.rows.map((row, index) => (
                  <tr key={`row-${index}`} className="border-b last:border-0">
                    <td
                      className={cn(
                        "w-10 select-none border-r px-2 py-1 text-right font-mono text-[10px] text-muted-foreground",
                        row.type === "removed" && "bg-destructive/10",
                      )}
                    >
                      {row.leftLine ?? ""}
                    </td>
                    <td
                      className={cn(
                        "w-1/2 px-3 py-1 font-mono whitespace-pre-wrap break-words",
                        row.type === "removed" && "bg-destructive/10 text-destructive",
                        row.type === "added" && "bg-muted/30",
                      )}
                    >
                      {row.type === "added" ? "" : (row.left ?? "")}
                    </td>
                    <td
                      className={cn(
                        "w-10 select-none border-r border-l px-2 py-1 text-right font-mono text-[10px] text-muted-foreground",
                        row.type === "added" && "bg-emerald-500/10",
                      )}
                    >
                      {row.rightLine ?? ""}
                    </td>
                    <td
                      className={cn(
                        "w-1/2 px-3 py-1 font-mono whitespace-pre-wrap break-words",
                        row.type === "added" && "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
                        row.type === "removed" && "bg-muted/30",
                      )}
                    >
                      {row.type === "removed" ? "" : (row.right ?? "")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {/* Inline diff */}
      {result?.data && mode !== "lines" && result.data.inline.length > 0 ? (
        <div className="rounded-xl border bg-card">
          <div className="flex items-center gap-2 border-b px-4 py-2 text-xs font-medium text-muted-foreground">
            <GitCompareArrows className="size-3.5" aria-hidden />
            Inline diff — {mode === "words" ? "word" : "character"} granularity
          </div>
          <p className="max-h-[480px] overflow-auto px-4 py-3 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words">
            {result.data.inline.map((segment, index) => (
              <span
                key={index}
                className={cn(
                  segment.type === "added" &&
                    "rounded bg-emerald-500/20 text-emerald-700 dark:text-emerald-300",
                  segment.type === "removed" &&
                    "rounded bg-destructive/20 text-destructive line-through",
                )}
              >
                {segment.value}
              </span>
            ))}
          </p>
        </div>
      ) : null}
    </div>
  );
}
