"use client";

import * as React from "react";
import { Braces, Eraser, FileJson, Info } from "lucide-react";
import {
  inferTypeScript,
  type DeclarationStyle,
  type NullableStyle,
} from "../engine";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { CopyButton } from "@/components/shared/copy-button";
import { DownloadButton } from "@/components/shared/download-button";
import { FileTextLoader } from "@/components/tools/file-text-loader";

const SAMPLE = JSON.stringify(
  {
    id: 1,
    name: "Ada",
    active: true,
    profile: {
      city: "Paris",
      nickname: null,
    },
    roles: ["admin", "editor"],
    projects: [
      { name: "ToolHub", stars: 12 },
      { name: "Reference", archived: true },
    ],
  },
  null,
  2,
);

const STYLES: readonly { value: DeclarationStyle; label: string }[] = [
  { value: "interface", label: "Interfaces" },
  { value: "type", label: "Type aliases" },
];

const NULLABLE_STYLES: readonly { value: NullableStyle; label: string }[] = [
  { value: "union", label: "T | null" },
  { value: "optional", label: "Optional property" },
];

export default function JsonToTypescriptTool() {
  const [input, setInput] = React.useState("");
  const [rootName, setRootName] = React.useState("Root");
  const [style, setStyle] = React.useState<DeclarationStyle>("interface");
  const [exportNames, setExportNames] = React.useState(true);
  const [nullableStyle, setNullableStyle] = React.useState<NullableStyle>("union");

  const result = React.useMemo(
    () =>
      input.trim() === ""
        ? null
        : inferTypeScript(input, {
            rootName,
            style,
            exportNames,
            nullableStyle,
          }),
    [input, rootName, style, exportNames, nullableStyle],
  );

  const output = result?.ok ? result.code : "";
  const lineCount = output ? output.split("\n").length : 0;
  const typeCount = result?.ok ? result.stats.typeCount : 0;
  const unionCount = result?.ok ? result.stats.unionCount : 0;

  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        <Braces className="mt-0.5 size-4 shrink-0" aria-hidden />
        JSON parsing, shape merging, and declaration generation run locally in this browser.
        The sample is not uploaded.
      </p>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)]">
        <section className="overflow-hidden rounded-2xl border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
            <Label htmlFor="json-ts-input" className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              JSON sample
            </Label>
            <div className="flex items-center gap-1">
              <FileTextLoader accept=".json,.txt" onText={setInput} />
              <Button type="button" variant="ghost" size="sm" onClick={() => setInput(SAMPLE)}>
                Load sample
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setInput("")}
                disabled={!input}
                aria-label="Clear JSON sample"
              >
                <Eraser aria-hidden />
              </Button>
            </div>
          </div>
          <Textarea
            id="json-ts-input"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Paste a representative JSON object or array..."
            className="min-h-[420px] resize-y rounded-none border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
            spellCheck={false}
          />
        </section>

        <section className="flex flex-col overflow-hidden rounded-2xl border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
            <Label htmlFor="json-ts-output" className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              TypeScript output
            </Label>
            <div className="flex items-center gap-2">
              <CopyButton text={output} label="Copy TypeScript" />
              <DownloadButton text={output} filename="inferred-types.ts" label="Download .ts" />
            </div>
          </div>
          <Textarea
            id="json-ts-output"
            readOnly
            value={output}
            placeholder="Inferred declarations appear here as you edit the JSON sample."
            className="min-h-[420px] resize-y rounded-none border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
            spellCheck={false}
            aria-label="TypeScript declarations"
          />
        </section>
      </div>

      <section className="rounded-2xl border bg-card p-4">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div className="space-y-1.5">
            <Label htmlFor="json-ts-root" className="text-xs text-muted-foreground">
              Root declaration name
            </Label>
            <Input
              id="json-ts-root"
              value={rootName}
              onChange={(event) => setRootName(event.target.value)}
              placeholder="Root"
              className="h-9 font-mono text-xs"
              spellCheck={false}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="json-ts-style" className="text-xs text-muted-foreground">
              Declaration style
            </Label>
            <Select value={style} onValueChange={(value) => setStyle(value as DeclarationStyle)}>
              <SelectTrigger id="json-ts-style" className="h-9 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STYLES.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="json-ts-nullable" className="text-xs text-muted-foreground">
              Null handling
            </Label>
            <Select
              value={nullableStyle}
              onValueChange={(value) => setNullableStyle(value as NullableStyle)}
            >
              <SelectTrigger id="json-ts-nullable" className="h-9 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {NULLABLE_STYLES.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-2 pt-1 md:pt-5">
            <Switch
              id="json-ts-export"
              checked={exportNames}
              onCheckedChange={setExportNames}
            />
            <Label htmlFor="json-ts-export" className="text-xs">
              Export declarations
            </Label>
            <span className="font-mono text-[11px] text-muted-foreground">
              {exportNames ? "On" : "Off"}
            </span>
          </div>
        </div>
      </section>

      {result === null ? (
        <p className="rounded-2xl border bg-card px-4 py-3 text-xs text-muted-foreground">
          Paste a JSON sample to infer declarations. Array objects are merged, missing keys become
          optional, and explicit nulls become nullable unions by default.
        </p>
      ) : result.ok ? (
        <section className="grid gap-3 md:grid-cols-3">
          <div className="rounded-2xl border bg-card px-4 py-3">
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Declarations</p>
            <p className="mt-1 font-mono text-2xl font-semibold">{typeCount}</p>
          </div>
          <div className="rounded-2xl border bg-card px-4 py-3">
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Union nodes</p>
            <p className="mt-1 font-mono text-2xl font-semibold">{unionCount}</p>
          </div>
          <div className="rounded-2xl border bg-card px-4 py-3">
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Output lines</p>
            <p className="mt-1 font-mono text-2xl font-semibold">{lineCount}</p>
          </div>
          {result.warnings.length > 0 ? (
            <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 md:col-span-3">
              <p className="flex items-center gap-2 text-xs font-medium text-amber-800 dark:text-amber-300">
                <Info className="size-4" aria-hidden />
                Inference notes
              </p>
              <ul className="mt-2 space-y-1 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
                {result.warnings.map((warning, index) => (
                  <li key={index}>{warning}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      ) : (
        <section role="alert" className="rounded-2xl border border-destructive/40 bg-destructive/10 px-4 py-3">
          <p className="flex items-center gap-2 text-xs font-medium text-destructive">
            <FileJson className="size-4" aria-hidden />
            JSON could not be parsed
          </p>
          <p className="mt-2 font-mono text-xs leading-relaxed text-destructive">
            Line {result.line ?? 1}, column {result.column ?? 1}: {result.error}
          </p>
        </section>
      )}

      <p className="text-xs leading-relaxed text-muted-foreground">
        The generated declarations describe the supplied sample only. They are a starting point,
        not proof of a production response schema; compile and refine them against real payloads.
      </p>
    </div>
  );
}
