"use client";

import * as React from "react";
import {
  CalendarClock,
  Download,
  Eraser,
  FileSpreadsheet,
  ListChecks,
  Rows3,
  ScissorsLineDashed,
  Table2,
} from "lucide-react";
import { toast } from "sonner";
import { checkFileSize, MAX_DATA_ROWS } from "../engine/caps";
import { convertGrid, type OutputFormat } from "../engine/convert";
import { loadWorkbook, type WorkbookHandle } from "../engine/read";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CopyButton } from "@/components/shared/copy-button";
import { DataTableInteractive } from "@/components/shared/data-table-interactive";

const PREVIEW_ROWS = 8;

const ACCEPT = ".xlsx,.xls,.xlsm,.ods";

interface Conversion {
  output: string;
  format: OutputFormat;
  rowCount: number;
  columnCount: number;
  truncated: boolean;
  preview: string[][];
  header: string[];
  duplicates: string[];
}

export default function SpreadsheetConverterTool() {
  const [file, setFile] = React.useState<File | null>(null);
  const [workbook, setWorkbook] = React.useState<WorkbookHandle | null>(null);
  const [sheet, setSheet] = React.useState<string>("");
  const [format, setFormat] = React.useState<OutputFormat>("csv");
  const [hasHeader, setHasHeader] = React.useState(true);
  const [busy, setBusy] = React.useState(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    async function run() {
      if (!file) {
        setLoadError(null);
        setWorkbook(null);
        setSheet("");
        setBusy(false);
        return;
      }
      const sizeError = checkFileSize(file.size);
      if (sizeError) {
        setLoadError(sizeError);
        setWorkbook(null);
        setSheet("");
        setBusy(false);
        return;
      }
      setBusy(true);
      try {
        const handle = await loadWorkbook(await file.arrayBuffer());
        if (cancelled) return;
        if (handle.sheetNames.length === 0) {
          setLoadError("This workbook contains no sheets.");
          setWorkbook(null);
          setSheet("");
          return;
        }
        setLoadError(null);
        setWorkbook(handle);
        setSheet(handle.sheetNames[0] ?? "");
      } catch (caught) {
        if (!cancelled) {
          setWorkbook(null);
          setSheet("");
          setLoadError(
            caught instanceof Error
              ? `Could not read this workbook: ${caught.message}`
              : "Could not read this workbook.",
          );
        }
      } finally {
        if (!cancelled) setBusy(false);
      }
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, [file]);

  const result = React.useMemo<{ data: Conversion | null; error: string | null }>(() => {
    if (!workbook || !sheet) return { data: null, error: null };
    try {
      const converted = convertGrid(workbook.sheetGrid(sheet), { format, hasHeader });
      if (!converted.ok) return { data: null, error: converted.error };
      return {
        data: {
          output: converted.output,
          format,
          rowCount: converted.rowCount,
          columnCount: converted.columnCount,
          truncated: converted.truncated,
          preview: (converted.table?.rows ?? []).slice(0, PREVIEW_ROWS),
          header: converted.table?.header ?? [],
          duplicates: converted.duplicates,
        },
        error: null,
      };
    } catch (caught) {
      return {
        data: null,
        error:
          caught instanceof Error
            ? `Could not convert this sheet: ${caught.message}`
            : "Could not convert this sheet.",
      };
    }
  }, [workbook, sheet, format, hasHeader]);

  const conversion = result.data;
  const error = loadError ?? result.error;

  function download() {
    if (!conversion) return;
    const extension = conversion.format === "csv" ? "csv" : "json";
    const mime = conversion.format === "csv" ? "text/csv" : "application/json";
    const blob = new Blob([conversion.output], { type: `${mime};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${sheet || "sheet"}.${extension}`;
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success(`Downloaded ${sheet || "sheet"}.${extension}`);
  }

  const outputLabel = format === "csv" ? "Output · CSV" : "Output · JSON";
  const hasResult = conversion !== null && !busy;

  return (
    <div className="space-y-4">
      <p className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        This tool reads the workbook locally in your browser — the file is never uploaded. Parsing and conversion run entirely on your device.
      </p>

      <div className="flex flex-wrap items-end gap-x-5 gap-y-3 rounded-lg border bg-card p-3">
        <div className="space-y-1.5">
          <Label htmlFor="sc-file" className="text-xs text-muted-foreground">Workbook file</Label>
          <Input
            id="sc-file"
            type="file"
            accept={ACCEPT}
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            className="min-w-56 cursor-pointer"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="sc-sheet" className="text-xs text-muted-foreground">Sheet</Label>
          <Select
            value={sheet}
            onValueChange={setSheet}
            disabled={!workbook || workbook.sheetNames.length < 2}
          >
            <SelectTrigger id="sc-sheet" size="sm" className="min-w-40">
              <SelectValue placeholder={workbook ? "Pick a sheet" : "No workbook"} />
            </SelectTrigger>
            <SelectContent>
              {(workbook?.sheetNames ?? []).map((name) => (
                <SelectItem key={name} value={name}>{name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="sc-format" className="text-xs text-muted-foreground">Format</Label>
          <Select value={format} onValueChange={(value) => setFormat(value as OutputFormat)}>
            <SelectTrigger id="sc-format" size="sm" className="min-w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="csv">CSV (comma)</SelectItem>
              <SelectItem value="json">JSON</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-2 pb-1.5">
          <Switch id="sc-header" checked={hasHeader} onCheckedChange={setHasHeader} />
          <Label htmlFor="sc-header" className="text-xs">First row is header</Label>
        </div>

        <div className="ml-auto flex items-center gap-2 pb-0.5">
          {file ? (
            <span className="font-mono text-[11px] text-muted-foreground">
              {file.name} · {(file.size / 1024).toLocaleString("en-US", { maximumFractionDigits: 1 })} KB
            </span>
          ) : null}
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => setFile(null)}
            disabled={!file}
            aria-label="Clear workbook"
          >
            <Eraser aria-hidden />
          </Button>
        </div>
      </div>

      {file && !error ? (
        <p className="font-mono text-[11px] text-muted-foreground">
          Dates serialize as ISO YYYY-MM-DD (THH:MM:SS when the cell carries a time); merged cells leave the unmerged area empty; every JSON value is a string.
        </p>
      ) : null}

      {error ? (
        <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {error}
        </p>
      ) : null}

      {!file && !error ? (
        <p className="rounded-lg border bg-card px-3 py-8 text-center text-xs text-muted-foreground">
          Pick an .xlsx, .xls, .xlsm, or .ods workbook (up to 10 MB) to list its sheets.
        </p>
      ) : null}

      {busy && !conversion ? (
        <p role="status" className="rounded-lg border bg-card px-3 py-8 text-center text-xs text-muted-foreground">
          Reading workbook…
        </p>
      ) : null}

      {hasResult && conversion ? (
        <>
          {conversion.truncated ? (
            <p role="status" className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
              Output truncated to the first {MAX_DATA_ROWS.toLocaleString("en-US")} data rows of this sheet; the download contains only those rows.
            </p>
          ) : null}

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: "Data rows", value: conversion.rowCount.toLocaleString("en-US"), icon: Rows3 },
              { label: "Columns", value: conversion.columnCount, icon: Table2 },
              { label: "Duplicate headers", value: conversion.duplicates, icon: ListChecks },
              { label: "Preview rows", value: Math.min(conversion.preview.length, PREVIEW_ROWS), icon: FileSpreadsheet },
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

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="flex flex-col rounded-xl border bg-card">
              <div className="flex items-center justify-between border-b px-3 py-2">
                <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Preview · first {PREVIEW_ROWS} data rows
                </span>
                <span className="flex items-center gap-1 font-mono text-[10px] text-muted-foreground">
                  <ScissorsLineDashed className="size-3" aria-hidden />
                  {sheet || "—"}
                </span>
              </div>
              <DataTableInteractive
                wrapperClassName="max-h-80"
                className="font-mono"
                caption={`Preview of the first ${PREVIEW_ROWS} data rows of ${sheet || "this sheet"}`}
                emptyMessage="No data rows in this sheet."
                rows={conversion.preview}
                columns={conversion.header.map((name, index) => ({
                  key: `${name}-${index}`,
                  header: name,
                  accessor: (row: string[]) => row[index] ?? "",
                  className: "max-w-64 truncate",
                }))}
              />
            </div>

            <div className="flex flex-col rounded-xl border bg-card">
              <div className="flex items-center justify-between border-b px-3 py-2">
                <span className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  <CalendarClock className="size-3" aria-hidden />
                  {outputLabel}
                </span>
                <div className="flex items-center gap-1">
                  <Button variant="outline" size="sm" onClick={download} disabled={!conversion.output}>
                    <Download aria-hidden /> Download
                  </Button>
                  <CopyButton text={conversion.output} />
                </div>
              </div>
              <pre className="h-[420px] overflow-auto rounded-b-xl p-3 font-mono text-xs whitespace-pre">{conversion.output}</pre>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
