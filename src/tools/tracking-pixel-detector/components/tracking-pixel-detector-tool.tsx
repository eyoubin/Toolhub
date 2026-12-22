"use client";

import * as React from "react";
import {
  Eye,
  Image,
  Link2,
  ScanSearch,
  ShieldAlert,
  TriangleAlert,
} from "lucide-react";
import {
  analyzeTrackingHtml,
  trackingFindingsToCsv,
  trackingReportToJson,
  type TrackingFinding,
  type TrackingReport,
} from "../engine";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { CopyButton } from "@/components/shared/copy-button";
import { FileTextLoader } from "@/components/tools/file-text-loader";
import { cn } from "cn";

function FindingBadge({ finding }: { finding: TrackingFinding }) {
  if (finding.type === "click-wrapper") {
    return <Badge variant="secondary">{finding.vendor} click link</Badge>;
  }
  if (finding.classification === "unrecognized") {
    return <Badge variant="destructive">Unrecognized tracker</Badge>;
  }
  return <Badge variant="default">{finding.vendor}</Badge>;
}

export default function TrackingPixelDetectorTool() {
  const [input, setInput] = React.useState("");
  const [report, setReport] = React.useState<TrackingReport | null>(null);

  const json = React.useMemo(
    () => (report ? trackingReportToJson(report) : ""),
    [report],
  );
  const csv = React.useMemo(
    () => (report ? trackingFindingsToCsv(report.findings) : ""),
    [report],
  );

  const stats = [
    {
      label: "Images",
      value: report?.counts.images ?? 0,
      icon: Image,
    },
    {
      label: "Tracking pixels",
      value: report?.counts.trackingPixels ?? 0,
      icon: Eye,
    },
    {
      label: "Click wrappers",
      value: report?.counts.clickWrappers ?? 0,
      icon: Link2,
    },
  ];

  function analyze() {
    if (!input.trim()) return;
    setReport(analyzeTrackingHtml(input));
  }

  return (
    <div className="space-y-4">
      <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
        Pattern-based detection only. HTML is parsed locally with DOMParser and is
        never rendered. An unknown pixel is labeled unrecognized, not safe, and
        server-side link rewrites cannot be confirmed by a static scan.
      </p>

      <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-card p-3">
        <FileTextLoader
          label="Open HTML"
          accept=".html,.htm,.txt"
          onText={(text) => setInput(text)}
        />
        <Button
          type="button"
          size="sm"
          onClick={analyze}
          disabled={!input.trim()}
        >
          <ScanSearch aria-hidden />
          Analyze HTML
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => {
            setInput("");
            setReport(null);
          }}
          disabled={!input && !report}
        >
          Clear
        </Button>
        <span className="ml-auto text-[11px] text-muted-foreground">
          .html, .htm, or .txt up to 10 MB
        </span>
      </div>

      <div className="grid grid-cols-3 gap-3">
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
              <p className="font-mono text-lg">{item.value}</p>
            </div>
          );
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="flex flex-col rounded-xl border bg-card">
          <div className="border-b px-3 py-2">
            <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Input - HTML email source
            </h2>
          </div>
          <Textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Paste the complete HTML email source here..."
            className="h-[480px] resize-none rounded-b-xl border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
            spellCheck={false}
          />
        </section>

        <section className="flex flex-col rounded-xl border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
            <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Report - findings
            </h2>
            <div className="flex flex-wrap gap-1">
              <CopyButton text={json} label="Copy JSON" />
              <CopyButton text={csv} label="Copy CSV" />
            </div>
          </div>

          <div className="h-[480px] overflow-auto p-3">
            {!report ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-sm text-muted-foreground">
                <ScanSearch className="size-8 opacity-50" aria-hidden />
                <p>Paste HTML and select Analyze HTML to inspect images and links.</p>
              </div>
            ) : (
              <div className="space-y-3">
                <p
                  className={cn(
                    "rounded-lg border px-3 py-2 text-xs leading-relaxed",
                    report.status === "inconclusive"
                      ? "border-destructive/40 bg-destructive/10 text-destructive"
                      : report.counts.trackingPixels > 0
                        ? "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300"
                        : "border-border bg-muted/40 text-muted-foreground",
                  )}
                >
                  {report.message}
                </p>

                {report.status === "inconclusive" ? (
                  <p
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
                  >
                    <TriangleAlert
                      className="mt-0.5 size-4 shrink-0"
                      aria-hidden
                    />
                    The scan is inconclusive. No tracking verdict is being
                    claimed.
                  </p>
                ) : null}

                {report.findings.length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    No image or link rows to show.
                  </p>
                ) : (
                  <div className="overflow-x-auto rounded-lg border">
                    <table className="w-full min-w-[640px] text-left text-xs">
                      <thead className="border-b bg-muted/40 text-[10px] uppercase tracking-wide text-muted-foreground">
                        <tr>
                          <th className="px-3 py-2 font-medium">Type</th>
                          <th className="px-3 py-2 font-medium">Vendor</th>
                          <th className="px-3 py-2 font-medium">Evidence</th>
                          <th className="px-3 py-2 font-medium">Snippet</th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.findings.map((finding, index) => (
                          <tr
                            key={finding.type + "-" + index}
                            className="border-b align-top last:border-0"
                          >
                            <td className="px-3 py-2 whitespace-nowrap">
                              {finding.type === "tracking-pixel"
                                ? "Tracking image"
                                : "Click wrapper"}
                            </td>
                            <td className="px-3 py-2">
                              <FindingBadge finding={finding} />
                            </td>
                            <td className="max-w-64 px-3 py-2 text-muted-foreground">
                              {finding.evidence}
                            </td>
                            <td className="max-w-64 px-3 py-2">
                              <code className="break-all font-mono text-[10px]">
                                {finding.snippet}
                              </code>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      </div>

      <p className="flex items-start gap-2 text-[11px] leading-relaxed text-muted-foreground">
        <ShieldAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        Findings describe patterns in the supplied source only. A missing pixel
        does not prove a message is private, and a recognized domain does not
        prove the recipient was tracked. No links are fetched.
      </p>
    </div>
  );
}