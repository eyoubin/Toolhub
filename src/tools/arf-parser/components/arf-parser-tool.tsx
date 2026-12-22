"use client";

import * as React from "react";
import {
  Download,
  Eraser,
  Globe,
  Inbox,
  MailCheck,
  Play,
  ShieldAlert,
  TriangleAlert,
} from "lucide-react";
import { toast } from "sonner";
import {
  arfToCsv,
  parseArf,
  type ArfParseResult,
  type ArfReport,
} from "../engine/arf";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { CopyButton } from "@/components/shared/copy-button";
import {
  DataTable,
  type DataTableColumn,
} from "@/components/shared/data-table";
import { FileTextLoader } from "@/components/tools/file-text-loader";
import { cn } from "cn";

interface FieldRow {
  label: string;
  value: string;
}

const FIELD_COLUMNS: DataTableColumn<FieldRow>[] = [
  {
    key: "field",
    header: "Field",
    className: "w-44 align-top text-muted-foreground",
    accessor: (row) => row.label,
  },
  {
    key: "value",
    header: "Value",
    accessor: (row) =>
      row.value ? (
        <span className="break-words font-mono">{row.value}</span>
      ) : (
        <span className="text-muted-foreground">Not present</span>
      ),
  },
];

function toFieldRows(report: ArfReport): FieldRow[] {
  return [
    { label: "Feedback-Type", value: report.feedbackType },
    { label: "User-Agent", value: report.userAgent },
    { label: "Original-Mail-From", value: report.originalMailFrom },
    { label: "Original-Rcpt-To", value: report.originalRcptTo.join(", ") },
    { label: "Arrival-Date", value: report.arrivalDate },
    { label: "Source-IP", value: report.sourceIp },
    { label: "Reported-Domain", value: report.reportedDomain },
    { label: "Authentication-Results", value: report.authenticationResults },
    { label: "Removal-Recipient", value: report.removalRecipient },
    { label: "Subject", value: report.originalMessage.Subject ?? "" },
    { label: "Message-ID", value: report.originalMessage["Message-ID"] ?? "" },
    { label: "From", value: report.originalMessage.From ?? "" },
    { label: "To", value: report.originalMessage.To ?? "" },
    { label: "Date", value: report.originalMessage.Date ?? "" },
  ];
}

export default function ArfParserTool() {
  const [input, setInput] = React.useState("");
  const [result, setResult] = React.useState<ArfParseResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  function parse() {
    try {
      setResult(parseArf(input));
      setError(null);
    } catch {
      setResult(null);
      setError("Could not parse this report. Check the input and try again.");
    }
  }

  function clear() {
    setInput("");
    setResult(null);
    setError(null);
  }

  function downloadCsv() {
    if (!result) return;
    const blob = new Blob([arfToCsv(result)], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "arf-report.csv";
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success("Downloaded arf-report.csv");
  }

  const json = result ? JSON.stringify(result.report, null, 2) : "";
  const fieldRows = result ? toFieldRows(result.report) : [];
  const stats = result
    ? [
        {
          label: "Feedback type",
          value: result.report.feedbackType || "Unknown",
          icon: ShieldAlert,
        },
        {
          label: "Source IP",
          value: result.report.sourceIp || "Unknown",
          icon: Globe,
        },
        {
          label: "Reported domain",
          value: result.report.reportedDomain || "Unknown",
          icon: Inbox,
        },
        {
          label: "Recipients",
          value: String(result.report.originalRcptTo.length),
          icon: MailCheck,
        },
      ]
    : [];

  return (
    <div className="space-y-4">
      <p className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        Parsed entirely in your browser. Your reports are never uploaded.
      </p>

      <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-card p-3">
        <FileTextLoader accept=".txt,.eml" onText={(text) => setInput(text)} />
        <Button
          variant="ghost"
          size="sm"
          onClick={clear}
          disabled={!input && !result}
        >
          <Eraser aria-hidden /> Clear
        </Button>
        <Button
          size="sm"
          className="ml-auto"
          onClick={parse}
          disabled={!input.trim()}
        >
          <Play aria-hidden /> Parse report
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="flex flex-col rounded-xl border bg-card">
          <div className="flex items-center justify-between border-b px-3 py-2">
            <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Input - ARF report source
            </h2>
          </div>
          <Textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Paste a multipart/report feedback loop message here..."
            className="h-[560px] resize-none rounded-b-xl border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
            spellCheck={false}
          />
        </section>

        <section className="flex flex-col rounded-xl border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
            <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Report - parsed fields
            </h2>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="sm"
                onClick={downloadCsv}
                disabled={!result}
              >
                <Download aria-hidden /> CSV
              </Button>
              <CopyButton text={json} label="Copy JSON" />
            </div>
          </div>

          <div className="h-[560px] overflow-auto p-3">
            {error ? (
              <p
                role="alert"
                className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
              >
                {error}
              </p>
            ) : !result ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-sm text-muted-foreground">
                <Inbox className="size-8 opacity-50" aria-hidden />
                <p>
                  Paste an ARF report and select Parse report to inspect its
                  fields.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <p
                  className={cn(
                    "rounded-lg border px-3 py-2 text-xs leading-relaxed",
                    result.isInconclusive
                      ? "border-destructive/40 bg-destructive/10 text-destructive"
                      : "border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300",
                  )}
                >
                  {result.message}
                </p>

                {result.isInconclusive ? (
                  <p
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
                  >
                    <TriangleAlert
                      className="mt-0.5 size-4 shrink-0"
                      aria-hidden
                    />
                    This report is inconclusive. No abuse verdict is being
                    claimed.
                  </p>
                ) : null}

                <div className="grid grid-cols-2 gap-3">
                  {stats.map((item) => {
                    const Icon = item.icon;
                    return (
                      <div
                        key={item.label}
                        className="rounded-lg border bg-muted/30 px-3 py-2"
                      >
                        <p className="flex items-center gap-1 text-[10px] uppercase tracking-wide text-muted-foreground">
                          <Icon className="size-3" aria-hidden />
                          {item.label}
                        </p>
                        <p
                          className="truncate font-mono text-sm"
                          title={item.value}
                        >
                          {item.value}
                        </p>
                      </div>
                    );
                  })}
                </div>

                {result.report.warnings.length > 0 ? (
                  <div
                    className={cn(
                      "rounded-lg border px-3 py-2 text-xs",
                      result.isInconclusive
                        ? "border-destructive/40 bg-destructive/10 text-destructive"
                        : "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300",
                    )}
                  >
                    <p className="flex items-center gap-1.5 font-medium">
                      <ShieldAlert className="size-3.5" aria-hidden />
                      {result.isInconclusive
                        ? "Inconclusive parse warnings"
                        : "Warnings"}
                    </p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-5">
                      {result.report.warnings.map((warning, index) => (
                        <li key={index}>{warning}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                <DataTable
                  columns={FIELD_COLUMNS}
                  rows={fieldRows}
                  caption="Parsed ARF report fields"
                  emptyMessage="No fields parsed."
                />
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}