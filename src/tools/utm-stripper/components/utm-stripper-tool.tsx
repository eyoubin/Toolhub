"use client";

import * as React from "react";
import {
  Check,
  Download,
  Eraser,
  Link2,
  ListFilter,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CopyButton } from "@/components/shared/copy-button";
import { FileTextLoader } from "@/components/tools/file-text-loader";
import { cn } from "cn";
import {
  cleanUrlList,
  DEFAULT_TRACKERS,
  parseNameList,
  parseUrlList,
  toCleanedList,
  toCsvReport,
  type UrlCleanStatus,
} from "../engine/strip";

const STATUS_LABEL: Record<UrlCleanStatus, string> = {
  cleaned: "Cleaned",
  unchanged: "Unchanged",
  invalid: "Invalid",
};

export default function UtmStripperTool() {
  const [input, setInput] = React.useState("");
  const [whitelist, setWhitelist] = React.useState("");
  const [customStrip, setCustomStrip] = React.useState("");

  const urls = React.useMemo(() => parseUrlList(input), [input]);
  const options = React.useMemo(
    () => ({
      whitelist: parseNameList(whitelist),
      customStrip: parseNameList(customStrip),
    }),
    [whitelist, customStrip],
  );
  const batch = React.useMemo(() => cleanUrlList(urls, options), [urls, options]);
  const output = React.useMemo(() => toCleanedList(batch.results), [batch]);
  const csv = React.useMemo(() => toCsvReport(batch.results), [batch]);

  const announce = batch.counts.total
    ? `${batch.counts.total} URLs processed, ${batch.counts.changed} cleaned, ${batch.counts.invalid} invalid`
    : "";

  function downloadCsv() {
    if (!batch.results.length) return;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "utm-stripper-report.csv";
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success("CSV report downloaded");
  }

  return (
    <div className="space-y-4">
      <div aria-live="polite" className="sr-only">{announce}</div>

      <p className="flex items-start gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
        URLs are cleaned syntactically in your browser; nothing is fetched or verified.
        Your links are never sent to ToolHub or any other service.
      </p>

      <div className="grid gap-3 rounded-lg border bg-card p-3 md:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="utm-whitelist" className="text-xs text-muted-foreground">
            Whitelist - never strip
          </Label>
          <Input
            id="utm-whitelist"
            value={whitelist}
            onChange={(event) => setWhitelist(event.target.value)}
            placeholder="utm_source, fbclid"
            spellCheck={false}
          />
          <p className="text-[11px] text-muted-foreground">
            Comma or space separated. Wins over the default and custom lists,
            case-insensitively.
          </p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="utm-custom" className="text-xs text-muted-foreground">
            Extra parameters to strip
          </Label>
          <Input
            id="utm-custom"
            value={customStrip}
            onChange={(event) => setCustomStrip(event.target.value)}
            placeholder="affiliate, campaign_id"
            spellCheck={false}
          />
          <p className="text-[11px] text-muted-foreground">
            Added to the defaults. A whitelisted name is still kept.
          </p>
        </div>
      </div>

      <details className="rounded-lg border bg-card px-3 py-2 text-xs">
        <summary className="cursor-pointer font-medium">Default tracker list</summary>
        <div className="mt-2 space-y-2 text-muted-foreground">
          <p>
            Every parameter whose name starts with{" "}
            <code className="font-mono text-foreground">utm_</code> is removed,
            plus these exact names (matched case-insensitively):
          </p>
          <p className="font-mono leading-relaxed text-foreground">
            {DEFAULT_TRACKERS.join(", ")}
          </p>
          <p>
            <code className="font-mono text-foreground">ref</code> and{" "}
            <code className="font-mono text-foreground">ref_src</code> are
            deliberately not included because they often carry meaningful
            navigation state. Empty-value parameters are kept unless their name
            matches a strip rule.
          </p>
        </div>
      </details>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="flex flex-col rounded-xl border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
            <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Input - URLs
            </span>
            <div className="flex items-center gap-2">
              <FileTextLoader
                accept=".txt,.csv"
                onText={(text) => setInput(text)}
              />
              <span className="text-xs text-muted-foreground">
                {urls.length ? `${urls.length} URLs` : "-"}
              </span>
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
          <Textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={
              "Paste URLs separated by newlines, commas or spaces...\n\nhttps://shop.example/p?id=7&utm_source=newsletter&fbclid=abc"
            }
            className="h-[360px] resize-none rounded-b-xl border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
            spellCheck={false}
          />
        </div>

        <div className="flex flex-col rounded-xl border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
            <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Output - cleaned URLs
            </span>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="sm"
                onClick={downloadCsv}
                disabled={!batch.results.length}
              >
                <Download aria-hidden /> CSV report
              </Button>
              <CopyButton text={output} label="Copy cleaned" />
            </div>
          </div>
          <Textarea
            readOnly
            value={output}
            placeholder="Cleaned URLs appear here as you type..."
            className="h-[360px] resize-none rounded-b-xl border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
            spellCheck={false}
          />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Total", value: batch.counts.total, icon: Link2 },
          { label: "Changed", value: batch.counts.changed, icon: Check },
          { label: "Invalid", value: batch.counts.invalid, icon: TriangleAlert },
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

      {batch.results.length > 0 ? (
        <details className="overflow-hidden rounded-xl border bg-card">
          <summary className="cursor-pointer border-b px-4 py-2 text-xs font-medium">
            Line details ({batch.counts.changed} cleaned, {batch.counts.unchanged}{" "}
            unchanged, {batch.counts.invalid} invalid)
          </summary>
          <div className="max-h-72 divide-y overflow-auto">
            {batch.results.map((result, index) => (
              <div key={`${result.original}-${index}`} className="space-y-1 px-4 py-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      "rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-wide",
                      result.status === "cleaned" &&
                        "border-emerald-500/40 text-emerald-700 dark:text-emerald-400",
                      result.status === "invalid" &&
                        "border-destructive/40 text-destructive",
                      result.status === "unchanged" && "text-muted-foreground",
                    )}
                  >
                    {STATUS_LABEL[result.status]}
                  </span>
                  <span className="break-all font-mono">{result.original}</span>
                </div>
                {result.status === "cleaned" ? (
                  <p className="text-muted-foreground">
                    <ListFilter className="mr-1 inline size-3" aria-hidden />
                    {result.removed.length} params removed:{" "}
                    <del className="font-mono">
                      {result.removed.map((param) => param.key).join(", ")}
                    </del>
                    {" -> "}
                    <span className="break-all font-mono text-foreground">
                      {result.cleaned}
                    </span>
                  </p>
                ) : null}
                {result.status === "invalid" ? (
                  <p className="text-destructive">{result.note}</p>
                ) : null}
              </div>
            ))}
          </div>
        </details>
      ) : null}
    </div>
  );
}