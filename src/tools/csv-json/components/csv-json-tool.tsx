"use client";

import * as React from "react";
import { ArrowLeftRight, Download, Eraser, FileJson, Table2 } from "lucide-react";
import { toast } from "sonner";
import { parseTable } from "../engine/convert";
import { type Delimiter, type Table } from "../engine/parse";
import { jsonToTable, tableToDelimited, tableToJson, type JsonShape } from "../engine/serialize";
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
import { CopyButton } from "@/components/shared/copy-button";
import { FileTextLoader } from "@/components/tools/file-text-loader";
import { cn } from "cn";

type Direction = "csv-to-json" | "json-to-csv";
type DelimiterChoice = "auto" | Delimiter;

const DELIMITERS: { id: DelimiterChoice; label: string }[] = [
  { id: "auto", label: "Auto-detect" },
  { id: ",", label: "Comma ( , )" },
  { id: ";", label: "Semicolon ( ; )" },
  { id: "\t", label: "Tab" },
  { id: "|", label: "Pipe ( | )" },
];

const SAMPLE = `name,email,city
"Anika, Dutch",anika@example.com,Amsterdam
Jan,jan@example.nl,"Den Haag"`;

interface Converted {
  output: string;
  table: Table;
  duplicates: string[];
}

export default function CsvJsonTool() {
  const [direction, setDirection] = React.useState<Direction>("csv-to-json");
  const [input, setInput] = React.useState("");
  const [delimiter, setDelimiter] = React.useState<DelimiterChoice>("auto");
  const [hasHeader, setHasHeader] = React.useState(true);
  const [shape, setShape] = React.useState<JsonShape>("objects");
  const [pretty, setPretty] = React.useState(true);

  const result = React.useMemo<{ data: Converted | null; error: string | null }>(() => {
    if (!input.trim()) return { data: null, error: null };
    try {
      if (direction === "csv-to-json") {
        const { table, duplicates } = parseTable(input, {
          delimiter: delimiter === "auto" ? undefined : delimiter,
          header: hasHeader,
        });
        const output = tableToJson(table, { shape, pretty });
        return { data: { output, table, duplicates }, error: null };
      }
      const table = jsonToTable(input);
      const outDelimiter: Delimiter = delimiter === "auto" ? "," : delimiter;
      const output = tableToDelimited(table, outDelimiter);
      return { data: { output: output, table, duplicates: [] }, error: null };
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Could not convert this input.";
      return { data: null, error: message };
    }
  }, [input, direction, delimiter, hasHeader, shape, pretty]);

  const output = result.data?.output ?? "";
  const outputExtension = direction === "csv-to-json" ? "json" : "csv";
  const outputMime = direction === "csv-to-json" ? "application/json" : "text/csv";

  function download() {
    if (!output) return;
    const blob = new Blob([output], { type: `${outputMime};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `converted.${outputExtension}`;
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success(`Downloaded converted.${outputExtension}`);
  }

  function swap() {
    if (!output) return;
    setInput(output);
    setDirection(direction === "csv-to-json" ? "json-to-csv" : "csv-to-json");
  }

  const inputLabel = direction === "csv-to-json" ? "Input · CSV / TSV / delimited text" : "Input · JSON array";
  const outputLabel = direction === "csv-to-json" ? "Output · JSON" : "Output · CSV";
  const table = result.data?.table ?? null;

  return (
    <div className="space-y-4">
      <p className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        Converted entirely in your browser. Your data is never uploaded.
      </p>

      <div className="flex flex-wrap items-end gap-x-5 gap-y-3 rounded-lg border bg-card p-3">
        <div className="space-y-1.5">
          <Label htmlFor="cj-direction" className="text-xs text-muted-foreground">Direction</Label>
          <Select value={direction} onValueChange={(value) => setDirection(value as Direction)}>
            <SelectTrigger id="cj-direction" size="sm" className="min-w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="csv-to-json">CSV → JSON</SelectItem>
              <SelectItem value="json-to-csv">JSON → CSV</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="cj-delimiter" className="text-xs text-muted-foreground">Delimiter</Label>
          <Select value={delimiter} onValueChange={(value) => setDelimiter(value as DelimiterChoice)}>
            <SelectTrigger id="cj-delimiter" size="sm" className="min-w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DELIMITERS.map((item) => (
                <SelectItem key={item.id} value={item.id}>{item.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {direction === "csv-to-json" ? (
          <>
            <div className="flex items-center gap-2 pb-1.5">
              <Switch id="cj-header" checked={hasHeader} onCheckedChange={setHasHeader} />
              <Label htmlFor="cj-header" className="text-xs">First row is header</Label>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cj-shape" className="text-xs text-muted-foreground">Shape</Label>
              <Select value={shape} onValueChange={(value) => setShape(value as JsonShape)}>
                <SelectTrigger id="cj-shape" size="sm" className="min-w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="objects">Array of objects</SelectItem>
                  <SelectItem value="arrays">Array of arrays</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-2 pb-1.5">
              <Switch id="cj-pretty" checked={pretty} onCheckedChange={setPretty} />
              <Label htmlFor="cj-pretty" className="text-xs">Pretty print</Label>
            </div>
          </>
        ) : null}

        <div className="ml-auto flex gap-2 pb-0.5">
          <FileTextLoader
            accept={direction === "csv-to-json" ? ".csv,.tsv,.txt" : ".json"}
            onText={(text) => setInput(text)}
          />
          <Button variant="ghost" size="sm" onClick={() => setInput(SAMPLE)}>Load sample</Button>
          <Button variant="ghost" size="icon-sm" onClick={() => setInput("")} disabled={!input} aria-label="Clear input">
            <Eraser aria-hidden />
          </Button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="flex flex-col rounded-xl border bg-card">
          <div className="flex items-center justify-between border-b px-3 py-2">
            <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{inputLabel}</span>
          </div>
          <Textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={direction === "csv-to-json" ? "Paste CSV or TSV here…" : "Paste a JSON array here…"}
            className="h-[420px] resize-none rounded-b-xl border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
            spellCheck={false}
          />
        </div>

        <div className="flex flex-col rounded-xl border bg-card">
          <div className="flex items-center justify-between border-b px-3 py-2">
            <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{outputLabel}</span>
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="sm" onClick={swap} disabled={!output}>
                <ArrowLeftRight aria-hidden /> Swap
              </Button>
              <Button variant="outline" size="sm" onClick={download} disabled={!output}>
                <Download aria-hidden /> Download
              </Button>
              <CopyButton text={output} />
            </div>
          </div>
          <Textarea
            readOnly
            value={output}
            placeholder="The converted output appears here…"
            className={cn(
              "h-[420px] resize-none rounded-b-xl border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent",
              result.error && "text-destructive",
            )}
            spellCheck={false}
          />
        </div>
      </div>

      {result.error ? (
        <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {result.error}
        </p>
      ) : null}

      {table ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: "Rows", value: table.rows.length, icon: Table2 },
            { label: "Columns", value: table.header.length, icon: Table2 },
            { label: "Ragged rows", value: table.raggedRows, icon: FileJson },
            { label: "Duplicate headers", value: result.data?.duplicates.length ?? 0, icon: FileJson },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="rounded-lg border bg-muted/30 px-3 py-2">
                <p className="flex items-center gap-1 text-[10px] uppercase tracking-wide text-muted-foreground">
                  <Icon className="size-3" aria-hidden />
                  {item.label}
                </p>
                <p className="font-mono text-sm">{item.value}</p>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
