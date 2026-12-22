"use client";

import * as React from "react";
import {
  CalendarClock,
  Download,
  Eraser,
  FileJson,
  Rows3,
  ScrollText,
  Table2,
} from "lucide-react";
import { toast } from "sonner";
import {
  MAX_TABLE_ROWS,
  capRows,
  computeLogStats,
  parseLogLines,
  rowsToCsv,
  type LogFormat,
  type LogRow,
} from "../engine/parse";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { CopyButton } from "@/components/shared/copy-button";
import {
  DataTable,
  type DataTableColumn,
} from "@/components/shared/data-table";
import { FileTextLoader } from "@/components/tools/file-text-loader";

type FormatOption = "auto" | "json" | "combined" | "syslog";

const FORMAT_OPTIONS: { id: FormatOption; label: string }[] = [
  { id: "auto", label: "Auto-detect per line" },
  { id: "json", label: "JSON logs" },
  { id: "combined", label: "nginx / Apache combined" },
  { id: "syslog", label: "Syslog" },
];

const FORMAT_ORDER: readonly LogFormat[] = [
  "json",
  "combined",
  "syslog",
  "generic",
];
const LEVEL_ORDER = ["debug", "info", "warn", "error", "fatal"] as const;
const STATUS_ORDER = ["2xx", "3xx", "4xx", "5xx"] as const;

const SAMPLE = [
  '{"level":"info","msg":"Server listening on port 3000","time":"2026-03-01T09:15:00Z"}',
  '{"level":"error","msg":"Database connection failed","time":"2026-03-01T09:15:03Z"}',
  '127.0.0.1 - - [10/Oct/2000:13:55:36 -0700] "GET /apache_pb.gif HTTP/1.0" 200 2326 "http://www.example.com/start.html" "Mozilla/4.08 [en] (Win98; I ;Nav)"',
  "Oct 11 22:14:15 myhost sshd[12345]: Failed password for root from 10.0.0.1 port 22 ssh2",
  "WARN disk usage above 80 percent",
].join("\n");

function nonzeroCounts<T extends string>(
  counts: Record<T, number>,
  order: readonly T[],
): string {
  const parts = order
    .filter((key) => counts[key] > 0)
    .map((key) => `${key}: ${counts[key]}`);
  return parts.length > 0 ? parts.join(", ") : "none";
}

export default function LogLineParserTool() {
  const [input, setInput] = React.useState("");
  const [format, setFormat] = React.useState<FormatOption>("auto");

  const rows = React.useMemo(
    () => parseLogLines(input, { format }),
    [input, format],
  );
  const stats = React.useMemo(() => computeLogStats(rows), [rows]);
  const capped = React.useMemo(() => capRows(rows, MAX_TABLE_ROWS), [rows]);

  const hasStatus = rows.some((row) => row.status !== undefined);
  const hasPath = rows.some((row) => row.path !== undefined);

  const formatSummary = nonzeroCounts(stats.formats, FORMAT_ORDER);
  const levelSummary = nonzeroCounts(stats.levels, LEVEL_ORDER);
  const statusSummary = nonzeroCounts(stats.statusClasses, STATUS_ORDER);

  const columns = React.useMemo<DataTableColumn<LogRow>[]>(() => {
    const result: DataTableColumn<LogRow>[] = [
      {
        key: "format",
        header: "Format",
        accessor: (row) => row.format,
        className: "whitespace-nowrap",
      },
      {
        key: "level",
        header: "Level",
        accessor: (row) => row.level ?? "-",
        className: "whitespace-nowrap",
      },
      {
        key: "timestamp",
        header: "Timestamp",
        accessor: (row) => row.timestamp ?? "-",
        className: "whitespace-nowrap font-mono",
      },
    ];

    if (hasStatus) {
      result.push({
        key: "status",
        header: "Status",
        numeric: true,
        accessor: (row) => row.status ?? "",
      });
    }
    if (hasPath) {
      result.push({
        key: "path",
        header: "Path",
        accessor: (row) => row.path ?? "",
        className: "max-w-56 truncate font-mono",
      });
    }

    result.push({
      key: "message",
      header: "Message",
      accessor: (row) => row.message,
      className: "min-w-64 max-w-96 truncate",
    });

    return result;
  }, [hasStatus, hasPath]);

  const summary = React.useMemo(() => {
    const lines = [
      "Log Line Parser summary",
      `Rows: ${stats.total}`,
      `Formats: ${formatSummary}`,
      `Levels: ${levelSummary}`,
      `Status classes: ${statusSummary}`,
      stats.timeRange
        ? `Time range: ${stats.timeRange.start} to ${stats.timeRange.end}`
        : "Time range: no parseable ISO/CLF timestamps",
      capped.truncated
        ? `Table shows the first ${capped.limit} of ${capped.total} rows; CSV includes all rows.`
        : `Table shows all ${capped.total} rows.`,
    ];
    return lines.join("\n");
  }, [stats, formatSummary, levelSummary, statusSummary, capped]);

  const rowNote = capped.truncated
    ? `Showing ${capped.rows.length.toLocaleString("en-US")} of ${capped.total.toLocaleString("en-US")} rows (table cap ${capped.limit.toLocaleString("en-US")}). CSV includes all rows.`
    : `${capped.total.toLocaleString("en-US")} ${capped.total === 1 ? "row" : "rows"} parsed.`;

  function downloadCsv() {
    if (rows.length === 0) return;
    const csv = rowsToCsv(rows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "log-lines.csv";
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success("Downloaded log-lines.csv");
  }

  const tiles = [
    {
      label: "Parsed rows",
      value: stats.total.toLocaleString("en-US"),
      icon: Rows3,
    },
    { label: "Formats", value: formatSummary, icon: FileJson },
    { label: "Levels", value: levelSummary, icon: ScrollText },
    { label: "HTTP status", value: statusSummary, icon: Table2 },
  ];

  return (
    <div className="space-y-4">
      <p className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        Parsed entirely in your browser. Log text stays in page memory and is never
        uploaded.
      </p>

      <div className="flex flex-wrap items-end gap-x-5 gap-y-3 rounded-lg border bg-card p-3">
        <div className="space-y-1.5">
          <Label htmlFor="llp-format" className="text-xs text-muted-foreground">
            Format detection
          </Label>
          <Select
            value={format}
            onValueChange={(value) => setFormat(value as FormatOption)}
          >
            <SelectTrigger id="llp-format" size="sm" className="min-w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {FORMAT_OPTIONS.map((option) => (
                <SelectItem key={option.id} value={option.id}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-2 pb-0.5">
          <FileTextLoader
            accept=".log,.txt,.json"
            onText={(text) => setInput(text)}
          />
          <Button variant="ghost" size="sm" onClick={() => setInput(SAMPLE)}>
            Load sample
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => setInput("")}
            disabled={!input}
            aria-label="Clear input"
          >
            <Eraser aria-hidden />
          </Button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="flex flex-col rounded-xl border bg-card">
          <div className="flex items-center justify-between border-b px-3 py-2">
            <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Input - log lines
            </span>
          </div>
          <Textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Paste JSON, nginx, Apache, or syslog lines here..."
            className="h-[420px] resize-none rounded-b-xl border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
            spellCheck={false}
          />
        </div>

        <div className="flex flex-col gap-3 rounded-xl border bg-card p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Summary
            </span>
            <CopyButton text={summary} label="Copy summary" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            {tiles.map((tile) => {
              const Icon = tile.icon;
              return (
                <div
                  key={tile.label}
                  className="rounded-lg border bg-muted/30 px-3 py-2"
                >
                  <p className="flex items-center gap-1 text-[10px] uppercase tracking-wide text-muted-foreground">
                    <Icon className="size-3" aria-hidden />
                    {tile.label}
                  </p>
                  <p className="break-words font-mono text-xs">{tile.value}</p>
                </div>
              );
            })}
          </div>

          <div className="rounded-lg border bg-muted/30 px-3 py-2">
            <p className="flex items-center gap-1 text-[10px] uppercase tracking-wide text-muted-foreground">
              <CalendarClock className="size-3" aria-hidden />
              Time range
            </p>
            <p className="break-words font-mono text-xs">
              {stats.timeRange
                ? `${stats.timeRange.start} to ${stats.timeRange.end}`
                : "No parseable ISO/CLF timestamps"}
            </p>
          </div>

          <p className="text-[11px] leading-relaxed text-muted-foreground">
            Detection runs per line. Unmatched lines are kept as generic rows with
            their raw text. Time ranges use ISO and CLF timestamps only.
          </p>
        </div>
      </div>

      <div className="flex flex-col rounded-xl border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
          <div>
            <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Parsed rows
            </span>
            <p className="text-[11px] text-muted-foreground">{rowNote}</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={downloadCsv}
            disabled={rows.length === 0}
          >
            <Download aria-hidden /> Download CSV
          </Button>
        </div>
        <DataTable
          columns={columns}
          rows={capped.rows}
          caption="Parsed log lines"
          emptyMessage="Paste log lines or open a file to see parsed rows."
          wrapperClassName="max-h-[480px]"
          className="font-mono"
        />
      </div>
    </div>
  );
}
