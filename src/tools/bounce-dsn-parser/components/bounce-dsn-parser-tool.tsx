"use client";

import * as React from "react";
import {
  Download,
  Eraser,
  Inbox,
  Info,
  Mail,
  Play,
  ShieldAlert,
  TriangleAlert,
} from "lucide-react";
import { toast } from "sonner";
import {
  MAX_INPUT_BYTES,
  parseDsn,
  type DsnOutcome,
  type DsnRecipient,
  type DsnReport,
  type DsnReportResult,
  type DsnSeverity,
} from "../engine";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { CopyButton } from "@/components/shared/copy-button";
import {
  FileTextLoader,
  formatBytes,
} from "@/components/tools/file-text-loader";
import { cn } from "cn";

const OUTCOME_LABEL: Record<DsnOutcome, string> = {
  failed: "Failed",
  delayed: "Delayed",
  delivered: "Delivered",
  unknown: "Unknown",
};

const SEVERITY_LABEL: Record<DsnSeverity, string> = {
  permanent: "Permanent",
  transient: "Transient",
  success: "Success",
  unknown: "Unknown",
};

const OUTCOME_CLASS: Record<DsnOutcome, string> = {
  failed: "border-transparent bg-destructive/10 text-destructive",
  delayed: "border-transparent bg-amber-500/15 text-amber-800 dark:text-amber-300",
  delivered:
    "border-transparent bg-emerald-500/15 text-emerald-800 dark:text-emerald-300",
  unknown: "border-border text-muted-foreground",
};

const SEVERITY_CLASS: Record<DsnSeverity, string> = {
  permanent: "border-transparent bg-destructive/10 text-destructive",
  transient: "border-transparent bg-amber-500/15 text-amber-800 dark:text-amber-300",
  success:
    "border-transparent bg-emerald-500/15 text-emerald-800 dark:text-emerald-300",
  unknown: "border-border text-muted-foreground",
};

function actionClass(action: string): string {
  const value = action.toLowerCase();
  if (value === "failed") {
    return "border-transparent bg-destructive/10 text-destructive";
  }
  if (value === "delayed") {
    return "border-transparent bg-amber-500/15 text-amber-800 dark:text-amber-300";
  }
  if (value === "delivered" || value === "relayed" || value === "expanded") {
    return "border-transparent bg-emerald-500/15 text-emerald-800 dark:text-emerald-300";
  }
  return "border-border text-foreground";
}

function SummaryTile({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: React.ReactNode;
  mono?: boolean;
}) {
  return (
    <div className="min-w-0 rounded-lg border bg-muted/30 px-3 py-2">
      <dt className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </dt>
      <dd
        className={cn(
          "mt-0.5 break-words text-xs text-foreground",
          mono && "font-mono",
        )}
      >
        {value}
      </dd>
    </div>
  );
}

function RecipientField({
  label,
  mono = false,
  children,
}: {
  label: string;
  mono?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </dt>
      <dd
        className={cn(
          "mt-0.5 break-words text-xs text-foreground",
          mono && "font-mono",
        )}
      >
        {children}
      </dd>
    </div>
  );
}

function RecipientCard({
  recipient,
  index,
}: {
  recipient: DsnRecipient;
  index: number;
}) {
  return (
    <article
      className="rounded-lg border bg-muted/20 p-3"
      aria-label={`Recipient ${index + 1}: ${recipient.recipient}`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="break-all font-mono text-sm font-medium text-foreground">
          {recipient.recipient}
        </span>
        {recipient.action ? (
          <Badge variant="outline" className={actionClass(recipient.action)}>
            {recipient.action}
          </Badge>
        ) : null}
        <Badge
          variant="outline"
          className={SEVERITY_CLASS[recipient.severity]}
        >
          {SEVERITY_LABEL[recipient.severity]}
        </Badge>
      </div>
      <dl className="mt-3 grid gap-2 sm:grid-cols-2">
        {recipient.originalRecipient ? (
          <RecipientField label="Original recipient" mono>
            {recipient.originalRecipient}
          </RecipientField>
        ) : null}
        {recipient.status ? (
          <RecipientField label="Enhanced status code" mono>
            {recipient.status}
          </RecipientField>
        ) : null}
        <RecipientField label="Severity">
          {SEVERITY_LABEL[recipient.severity]}
        </RecipientField>
        <RecipientField label="Category">{recipient.category}</RecipientField>
        <RecipientField label="Suggested next step">
          {recipient.suggestedFix}
        </RecipientField>
        {recipient.diagnosticCode ? (
          <RecipientField label="Diagnostic code" mono>
            {recipient.diagnosticCode}
          </RecipientField>
        ) : null}
        {recipient.remoteMta ? (
          <RecipientField label="Remote MTA" mono>
            {recipient.remoteMta}
          </RecipientField>
        ) : null}
        {recipient.lastAttemptDate ? (
          <RecipientField label="Last attempt" mono>
            {recipient.lastAttemptDate}
          </RecipientField>
        ) : null}
        {recipient.willRetryUntil ? (
          <RecipientField label="Will retry until" mono>
            {recipient.willRetryUntil}
          </RecipientField>
        ) : null}
      </dl>
    </article>
  );
}

function ParsedReport({ report }: { report: DsnReport }) {
  const counts: Array<{ label: string; value: number }> = [
    { label: "Total", value: report.counts.total },
    { label: "Failed", value: report.counts.failed },
    { label: "Delayed", value: report.counts.delayed },
    { label: "Delivered", value: report.counts.delivered },
    { label: "Other", value: report.counts.other },
  ];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline" className={OUTCOME_CLASS[report.overallOutcome]}>
          Overall outcome: {OUTCOME_LABEL[report.overallOutcome]}
        </Badge>
        {report.usedHeuristicFallback ? (
          <Badge variant="outline" className="border-amber-500/50 text-amber-800 dark:text-amber-300">
            Heuristic fallback
          </Badge>
        ) : null}
      </div>

      {report.usedHeuristicFallback ? (
        <p className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
          <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <span>
            Heuristic fallback was used: no complete multipart/report
            delivery-status part was found, so the parser scanned the message
            text for DSN fields and bounce codes. Review the warnings below.
          </span>
        </p>
      ) : null}

      <dl className="grid gap-2 sm:grid-cols-2">
        <SummaryTile
          label="Reporting MTA"
          mono
          value={report.reportingMta ?? "Not reported"}
        />
        <SummaryTile
          label="Arrival date"
          mono
          value={report.arrivalDate ?? "Not reported"}
        />
      </dl>

      <dl className="grid grid-cols-5 gap-2">
        {counts.map((item) => (
          <div
            key={item.label}
            className="rounded-lg border bg-card px-2 py-1.5 text-center"
          >
            <dt className="text-[10px] uppercase tracking-wide text-muted-foreground">
              {item.label}
            </dt>
            <dd className="font-mono text-sm font-medium text-foreground">
              {item.value}
            </dd>
          </div>
        ))}
      </dl>

      {report.warnings.length > 0 ? (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
          <p className="flex items-center gap-1.5 font-medium">
            <ShieldAlert className="size-3.5" aria-hidden />
            Warnings
          </p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {report.warnings.map((warning, index) => (
              <li key={index}>{warning}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <section aria-label="Recipients">
        <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Recipients ({report.recipients.length})
        </h3>
        <div className="space-y-2">
          {report.recipients.map((recipient, index) => (
            <RecipientCard
              key={index}
              recipient={recipient}
              index={index}
            />
          ))}
        </div>
      </section>

      <p className="flex items-start gap-2 rounded-lg border bg-muted/30 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        <span>
          This report is parsed from the message text only. The tool does not
          test whether mailboxes exist or query DNS.
        </span>
      </p>
    </div>
  );
}

export default function BounceDsnParserTool() {
  const [input, setInput] = React.useState("");
  const [result, setResult] = React.useState<DsnReportResult | null>(null);

  function updateInput(text: string) {
    setInput(text);
    setResult(null);
  }

  function parse() {
    setResult(parseDsn(input));
  }

  function clear() {
    setInput("");
    setResult(null);
  }

  const parsedReport = result?.state === "parsed" ? result.report : null;
  const json = parsedReport ? JSON.stringify(parsedReport, null, 2) : "";

  function downloadJson() {
    if (!parsedReport) return;
    const blob = new Blob([JSON.stringify(parsedReport, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "bounce-dsn-report.json";
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success("Downloaded bounce-dsn-report.json");
  }

  return (
    <div className="space-y-4">
      <p className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        Runs in your browser on your device. The message you paste or open
        never leaves this page. Input cap: 512 KB (524,288 bytes).
      </p>

      <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-card p-3">
        <FileTextLoader
          label="Open file"
          accept=".eml,.txt"
          maxBytes={MAX_INPUT_BYTES}
          onText={(text) => updateInput(text)}
        />
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={clear}
          disabled={!input && !result}
        >
          <Eraser aria-hidden /> Clear
        </Button>
        <Button
          type="button"
          size="sm"
          className="ml-auto"
          onClick={parse}
          disabled={!input.trim()}
        >
          <Play aria-hidden /> Parse bounce
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section
          className="flex flex-col rounded-xl border bg-card"
          aria-label="Input - bounce or DSN message"
        >
          <div className="flex items-center justify-between border-b px-3 py-2">
            <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Input - Bounce or DSN message
            </h2>
          </div>
          <Textarea
            value={input}
            onChange={(event) => updateInput(event.target.value)}
            aria-label="Bounce or delivery status notification message"
            placeholder="Paste a bounce or NDR here (multipart/report, Final-Recipient, Status, Diagnostic-Code) or open an .eml / .txt file..."
            className="h-[560px] resize-none rounded-b-xl border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
            spellCheck={false}
          />
        </section>

        <section
          className="flex flex-col rounded-xl border bg-card"
          aria-label="Report - parsed bounce"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
            <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Report - Parsed bounce
            </h2>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={downloadJson}
                disabled={!parsedReport}
              >
                <Download aria-hidden /> Download JSON
              </Button>
              <CopyButton text={json} label="Copy report JSON" />
            </div>
          </div>

          <div className="h-[560px] overflow-auto p-3">
            {result === null ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-sm text-muted-foreground">
                <Inbox className="size-8 opacity-50" aria-hidden />
                <p className="max-w-sm">
                  Paste a bounce or delivery status notification, or open an
                  .eml / .txt file, then select Parse bounce. Everything runs
                  in your browser on your device.
                </p>
              </div>
            ) : result.state === "empty-input" ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-sm text-muted-foreground">
                <Mail className="size-8 opacity-50" aria-hidden />
                <p className="max-w-sm">
                  Nothing to parse yet. Paste a bounce message or open a file
                  first.
                </p>
              </div>
            ) : result.state === "too-large" ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
              >
                <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                <p>
                  This message is {formatBytes(result.byteLength)} (
                  {result.byteLength.toLocaleString("en-US")} bytes), larger
                  than the {formatBytes(result.maxBytes)} (
                  {result.maxBytes.toLocaleString("en-US")} bytes) cap. Nothing
                  was parsed. Trim the message to its delivery-status section
                  and try again.
                </p>
              </div>
            ) : result.state === "inconclusive" ? (
              <div
                role="status"
                className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-800 dark:text-amber-300"
              >
                <p className="flex items-center gap-1.5 font-medium">
                  <Info className="size-3.5" aria-hidden />
                  Inconclusive
                </p>
                <p className="mt-1">{result.message}</p>
                <p className="mt-1">
                  Inconclusive means no recognizable delivery-status fields or
                  bounce codes were found, so no verdict was produced. This is
                  not an error and not a clean result.
                </p>
                {result.warnings.length > 0 ? (
                  <ul className="mt-2 list-disc space-y-0.5 pl-5">
                    {result.warnings.map((warning, index) => (
                      <li key={index}>{warning}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : (
              <ParsedReport report={result.report} />
            )}
          </div>
        </section>
      </div>
    </div>
  );
}