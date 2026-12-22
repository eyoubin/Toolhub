"use client";

import * as React from "react";
import {
  Download,
  Eraser,
  FileCode2,
  ShieldCheck,
  Table2,
  TriangleAlert,
} from "lucide-react";
import { toast } from "sonner";
import {
  extractTables,
  formatTable,
  MAX_CELLS,
  MAX_COLUMNS,
  MAX_HTML_BYTES,
  MAX_ROWS,
  type ExtractTablesResult,
  type TableFormat,
} from "../engine";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { FileTextLoader } from "@/components/tools/file-text-loader";
import { cn } from "cn";

const FORMAT_INFO: Record<
  TableFormat,
  { label: string; extension: string; mime: string }
> = {
  csv: { label: "CSV", extension: "csv", mime: "text/csv" },
  markdown: { label: "Markdown", extension: "md", mime: "text/markdown" },
  json: { label: "JSON", extension: "json", mime: "application/json" },
};

const FORMATS: readonly TableFormat[] = ["csv", "markdown", "json"];

function formatHint(format: TableFormat, firstRowIsHeader: boolean): string {
  if (format === "csv") {
    return "RFC 4180 CSV with CRLF line endings; the first row stays the first line either way.";
  }
  if (format === "markdown") {
    return firstRowIsHeader
      ? "The first row becomes the Markdown header row."
      : "Generated Column 1..N headers; every row is kept as data.";
  }
  return firstRowIsHeader
    ? "Pretty-printed array of objects keyed by the first row."
    : "Pretty-printed array of string arrays; every row is kept as data.";
}

export default function HtmlTableExtractorTool() {
  const [input, setInput] = React.useState("");
  const [result, setResult] = React.useState<ExtractTablesResult | null>(null);
  const [tablePosition, setTablePosition] = React.useState(0);
  const [format, setFormat] = React.useState<TableFormat>("csv");
  const [firstRowIsHeader, setFirstRowIsHeader] = React.useState(true);

  const tables = result && result.status === "success" ? result.tables : [];
  const selectedTable = tables[tablePosition] ?? tables[0] ?? null;

  const output = React.useMemo(() => {
    if (!selectedTable) return "";
    return formatTable(selectedTable, format, { firstRowIsHeader });
  }, [selectedTable, format, firstRowIsHeader]);

  const formatInfo = FORMAT_INFO[format];

  function updateInput(value: string) {
    setInput(value);
    setResult(null);
    setTablePosition(0);
  }

  function extract() {
    const next = extractTables(input);
    setResult(next);
    setTablePosition(0);
  }

  function clearAll() {
    setInput("");
    setResult(null);
    setTablePosition(0);
  }

  function download() {
    if (!selectedTable || !output) return;
    const filename = "table-" + selectedTable.index + "." + formatInfo.extension;
    const blob = new Blob([output], {
      type: formatInfo.mime + ";charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success("Saved " + filename);
  }

  const warningItems =
    result && result.status === "success"
      ? [...result.warnings, ...(selectedTable?.warnings ?? [])]
      : [];

  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          Runs in your browser; HTML is parsed as an inert document and is
          never rendered, scripts never run, and no network requests are made.
          Limits: {MAX_HTML_BYTES / (1024 * 1024)} MB HTML,{" "}
          {MAX_ROWS.toLocaleString("en-US")} rows and {MAX_COLUMNS} columns per
          table, {MAX_CELLS.toLocaleString("en-US")} total cells. Larger tables
          are truncated with explicit warnings.
        </span>
      </p>

      <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-card p-3">
        <FileTextLoader
          label="Open file"
          accept=".html,.htm"
          maxBytes={MAX_HTML_BYTES}
          onText={(text) => updateInput(text)}
        />
        <Button type="button" size="sm" onClick={extract} disabled={input.length === 0}>
          <Table2 aria-hidden />
          Extract tables
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={clearAll}
          disabled={!input && !result}
        >
          <Eraser aria-hidden />
          Clear
        </Button>
        <span className="ml-auto text-[11px] text-muted-foreground">
          .html or .htm up to 2 MB; reads locally in your browser
        </span>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="flex flex-col rounded-xl border bg-card">
          <div className="border-b px-3 py-2">
            <Label
              htmlFor="hte-input"
              className="text-xs font-medium uppercase tracking-wide text-muted-foreground"
            >
              Input - HTML document
            </Label>
          </div>
          <Textarea
            id="hte-input"
            value={input}
            onChange={(event) => updateInput(event.target.value)}
            placeholder="Paste an HTML document containing one or more <table> elements..."
            className="h-[480px] resize-y rounded-t-none rounded-b-xl border-0 font-mono text-xs shadow-none focus-visible:ring-2 dark:bg-transparent"
            spellCheck={false}
            aria-describedby="hte-limits"
          />
        </section>

        <section className="flex flex-col rounded-xl border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
            <h2 className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              <FileCode2 className="size-3.5" aria-hidden />
              Output - {formatInfo.label}
            </h2>
            <div className="flex flex-wrap gap-1">
              <CopyButton text={output} label={"Copy " + formatInfo.label} />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={download}
                disabled={!output}
                aria-label={"Download " + formatInfo.extension}
              >
                <Download aria-hidden />
                Download
              </Button>
            </div>
          </div>

          {!result ? (
            <div className="flex h-[480px] flex-col items-center justify-center gap-2 p-6 text-center text-sm text-muted-foreground">
              <Table2 className="size-8 opacity-50" aria-hidden />
              <p>
                Paste an HTML document or open a local .html file, then choose
                Extract tables.
              </p>
            </div>
          ) : result.status === "empty-input" ? (
            <div className="flex h-[480px] flex-col items-center justify-center gap-2 p-6 text-center text-sm text-muted-foreground">
              <Table2 className="size-8 opacity-50" aria-hidden />
              <p role="status">{result.message}</p>
            </div>
          ) : result.status === "too-large" ? (
            <div className="p-4">
              <p
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs leading-relaxed text-destructive"
              >
                <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span>{result.message}</span>
              </p>
            </div>
          ) : result.status === "no-tables" ? (
            <div className="flex h-[480px] flex-col items-center justify-center gap-2 p-6 text-center text-sm text-muted-foreground">
              <TriangleAlert className="size-8 opacity-50" aria-hidden />
              <p role="status">{result.message}</p>
            </div>
          ) : (
            <div className="flex h-[480px] flex-col">
              <div className="flex flex-wrap items-end gap-x-4 gap-y-2 border-b px-3 py-3">
                <div className="space-y-1.5">
                  <Label
                    htmlFor="hte-table"
                    className="text-[11px] text-muted-foreground"
                  >
                    Table
                  </Label>
                  <Select
                    value={String(tablePosition)}
                    onValueChange={(value) => setTablePosition(Number(value))}
                    disabled={tables.length < 2}
                  >
                    <SelectTrigger id="hte-table" size="sm" className="min-w-52">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {tables.map((table, index) => (
                        <SelectItem key={table.index} value={String(index)}>
                          Table {table.index} of {tables.length} - {table.keptRows}{" "}
                          x {table.keptColumns}
                          {table.truncatedRows || table.truncatedColumns
                            ? " (truncated)"
                            : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="hte-format"
                    className="text-[11px] text-muted-foreground"
                  >
                    Format
                  </Label>
                  <Select
                    value={format}
                    onValueChange={(value) => setFormat(value as TableFormat)}
                  >
                    <SelectTrigger id="hte-format" size="sm" className="min-w-32">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {FORMATS.map((item) => (
                        <SelectItem key={item} value={item}>
                          {FORMAT_INFO[item].label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center gap-2 pb-1.5">
                  <Switch
                    id="hte-header"
                    checked={firstRowIsHeader}
                    onCheckedChange={setFirstRowIsHeader}
                  />
                  <Label htmlFor="hte-header" className="text-xs">
                    First row is header
                  </Label>
                </div>
              </div>

              {selectedTable ? (
                <div className="flex flex-wrap items-center gap-2 border-b px-3 py-2 text-[11px] text-muted-foreground">
                  <span className="font-medium text-foreground">
                    Table {selectedTable.index} of {tables.length}
                  </span>
                  <span>
                    {selectedTable.keptRows} rows x {selectedTable.keptColumns}{" "}
                    columns
                  </span>
                  {selectedTable.truncatedRows ? (
                    <Badge variant="destructive">
                      Rows truncated: kept {selectedTable.keptRows} of{" "}
                      {selectedTable.rowCount}
                    </Badge>
                  ) : null}
                  {selectedTable.truncatedColumns ? (
                    <Badge variant="destructive">
                      Columns truncated: kept {selectedTable.keptColumns} of{" "}
                      {selectedTable.columnCount}
                    </Badge>
                  ) : null}
                  <span className="ml-auto">{formatHint(format, firstRowIsHeader)}</span>
                </div>
              ) : null}

              {warningItems.length > 0 ? (
                <div
                  className="border-b bg-amber-500/10 px-3 py-2 text-[11px] leading-relaxed text-amber-800 dark:text-amber-300"
                  role="status"
                >
                  <p className="flex items-center gap-1 font-medium">
                    <TriangleAlert className="size-3.5" aria-hidden />
                    Warnings ({warningItems.length})
                  </p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-5">
                    {warningItems.map((warning, index) => (
                      <li key={warning + "-" + index}>{warning}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <pre
                aria-label={
                  "Formatted " + formatInfo.label + " output for Table " +
                  (selectedTable?.index ?? 1)
                }
                className={cn(
                  "min-h-0 flex-1 overflow-auto p-3 font-mono text-xs leading-relaxed whitespace-pre",
                )}
              >
                {output}
              </pre>
            </div>
          )}
        </section>
      </div>

      <p
        id="hte-limits"
        className="text-[11px] leading-relaxed text-muted-foreground"
      >
        Only structural table markup is read. Cells are normalized text from the
        parsed document; nested tables are listed once as top-level tables, and
        colspan/rowspan values are expanded into a rectangular grid with empty
        continuation cells. This tool never requests URLs and does not sanitize HTML for
        display.
      </p>
    </div>
  );
}