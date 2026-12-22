"use client";

import * as React from "react";
import { Download, Eraser, ListTree, ShieldCheck, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import {
  extractSocialLinks,
  MAX_INPUT_BYTES,
  MAX_LINKS,
  type ExtractResult,
  type ExtractedLink,
} from "../engine";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { CopyButton } from "@/components/shared/copy-button";
import { DataTable, type DataTableColumn } from "@/components/shared/data-table";
import { FileTextLoader, formatBytes } from "@/components/tools/file-text-loader";

function csvEscape(value: string | number | boolean): string {
  const text = String(value);
  return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
}

function linksToCsv(links: readonly ExtractedLink[]): string {
  const header = [
    "platform",
    "platform_label",
    "kind",
    "id",
    "handle",
    "canonical_url",
    "original_url",
    "resolved",
    "occurrences",
  ];
  const rows = links.map((link) =>
    [
      link.platform,
      link.platformLabel,
      link.kind,
      link.id ?? "",
      link.handle ?? "",
      link.canonicalUrl,
      link.originalUrl,
      link.resolved,
      link.occurrences,
    ]
      .map(csvEscape)
      .join(","),
  );
  return [header.join(","), ...rows].join("\r\n");
}

const COLUMNS: ReadonlyArray<DataTableColumn<ExtractedLink>> = [
  {
    key: "platform",
    header: "Platform",
    accessor: (link) => (
      <Badge variant={link.platform === "other" ? "outline" : "secondary"}>
        {link.platformLabel}
      </Badge>
    ),
  },
  {
    key: "canonical",
    header: "Canonical URL",
    accessor: (link) => (
      <div className="min-w-0 space-y-1">
        <p className="break-all font-mono text-xs">{link.canonicalUrl}</p>
        {link.originalUrl !== link.canonicalUrl ? (
          <p className="break-all font-mono text-[11px] text-muted-foreground">
            Original: {link.originalUrl}
          </p>
        ) : null}
      </div>
    ),
  },
  {
    key: "identity",
    header: "ID / handle",
    accessor: (link) => (
      <div className="space-y-0.5 font-mono text-[11px]">
        {link.id ? <p className="break-all">ID: {link.id}</p> : null}
        {link.handle ? (
          <p className="break-all">Handle: @{link.handle}</p>
        ) : null}
        {link.id === null && link.handle === null ? (
          <span className="text-muted-foreground">-</span>
        ) : null}
      </div>
    ),
  },
  {
    key: "occurrences",
    header: "Occurrences",
    numeric: true,
    accessor: (link) => link.occurrences.toLocaleString("en-US"),
  },
  {
    key: "status",
    header: "Status",
    accessor: (link) => (
      <Badge variant={link.resolved ? "outline" : "destructive"}>
        {link.resolved ? "Resolved" : "Short link"}
      </Badge>
    ),
  },
];

export default function SocialLinkExtractorTool() {
  const [input, setInput] = React.useState("");
  const [includeAll, setIncludeAll] = React.useState(false);
  const [result, setResult] = React.useState<ExtractResult | null>(null);

  const success = result?.state === "success" ? result : null;
  const links = success?.links ?? [];

  const urlsOutput = React.useMemo(
    () =>
      success ? success.links.map((link) => link.canonicalUrl).join("\n") : "",
    [success],
  );
  const jsonOutput = React.useMemo(
    () => (success ? JSON.stringify(success.links, null, 2) : ""),
    [success],
  );
  const csvOutput = React.useMemo(
    () => (success ? linksToCsv(success.links) : ""),
    [success],
  );
  const occurrenceTotal = React.useMemo(
    () =>
      success
        ? success.links.reduce((total, link) => total + link.occurrences, 0)
        : 0,
    [success],
  );

  function updateInput(value: string) {
    setInput(value);
    setResult(null);
  }

  function extract() {
    setResult(extractSocialLinks(input, { includeAll }));
  }

  function handleIncludeAllChange(checked: boolean) {
    setIncludeAll(checked);
    if (result) setResult(extractSocialLinks(input, { includeAll: checked }));
  }

  function clearAll() {
    setInput("");
    setResult(null);
  }

  function downloadFile(content: string, filename: string, mime: string) {
    if (!content) return;
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success("Saved " + filename);
  }

  function downloadCsv() {
    downloadFile(csvOutput, "social-links.csv", "text/csv;charset=utf-8");
  }

  function downloadJson() {
    downloadFile(
      jsonOutput,
      "social-links.json",
      "application/json;charset=utf-8",
    );
  }

  const maxMb = MAX_INPUT_BYTES / (1024 * 1024);

  return (
    <div className="min-w-0 max-w-full space-y-4">
      <div aria-live="polite" className="sr-only">
        {success
          ? success.links.length.toLocaleString("en-US") + " links extracted"
          : ""}
      </div>

      <p className="flex items-start gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span className="min-w-0 break-words">
          Extraction runs in your browser. Pasted HTML is parsed as inert markup
          for anchor hrefs and visible text; it is never rendered or executed,
          and no destination is fetched or previewed. Nothing leaves your
          device. Limits: {maxMb} MB input and{" "}
          {MAX_LINKS.toLocaleString("en-US")} unique links per run.
        </span>
      </p>

      <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-card p-3">
        <FileTextLoader
          label="Open file"
          accept=".txt,.html,.htm"
          maxBytes={MAX_INPUT_BYTES}
          onText={(text) => updateInput(text)}
          className="max-w-full flex-wrap"
        />
        <Button
          type="button"
          size="sm"
          onClick={extract}
          disabled={input.length === 0}
        >
          <ListTree aria-hidden />
          Extract links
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
        <div className="flex items-center gap-2">
          <Switch
            id="sle-include-all"
            checked={includeAll}
            onCheckedChange={handleIncludeAllChange}
          />
          <Label htmlFor="sle-include-all" className="text-xs">
            Include all links (not only social)
          </Label>
        </div>
        <span className="ml-auto text-[11px] text-muted-foreground">
          .txt, .html, or .htm up to {maxMb} MB; reads locally in your browser
        </span>
      </div>

      <section className="min-w-0 rounded-xl border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
          <Label
            htmlFor="sle-input"
            className="text-xs font-medium uppercase tracking-wide text-muted-foreground"
          >
            Input - text or HTML
          </Label>
          <span className="text-[11px] text-muted-foreground">
            HTML markup is never rendered
          </span>
        </div>
        <Textarea
          id="sle-input"
          value={input}
          onChange={(event) => updateInput(event.target.value)}
          placeholder="Paste text containing links or HTML with anchor hrefs..."
          className="h-64 min-h-48 resize-y overflow-auto rounded-t-none rounded-b-xl border-0 font-mono text-xs shadow-none focus-visible:ring-2 dark:bg-transparent"
          spellCheck={false}
          aria-describedby="sle-limits"
        />
      </section>

      <section
        aria-label="Extraction result"
        className="min-w-0 rounded-xl border bg-card"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
          <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Result
          </h2>
          {success ? (
            <div className="flex flex-wrap items-center gap-1">
              <CopyButton text={urlsOutput} label="Copy all URLs" />
              <CopyButton text={jsonOutput} label="Copy JSON" />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={downloadCsv}
                disabled={!csvOutput}
                aria-label="Download CSV"
              >
                <Download aria-hidden />
                Download CSV
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={downloadJson}
                disabled={!jsonOutput}
                aria-label="Download JSON"
              >
                <Download aria-hidden />
                Download JSON
              </Button>
            </div>
          ) : null}
        </div>

        {!result ? (
          <div className="flex flex-col items-center justify-center gap-2 p-8 text-center text-sm text-muted-foreground">
            <ListTree className="size-8 opacity-50" aria-hidden />
            <p>
              Paste text or HTML, or open a .txt, .html, or .htm file, then
              choose Extract links.
            </p>
          </div>
        ) : result.state === "empty-input" ? (
          <div className="flex flex-col items-center justify-center gap-2 p-8 text-center text-sm text-muted-foreground">
            <ListTree className="size-8 opacity-50" aria-hidden />
            <p role="status">
              Paste or open some text or HTML before extracting links.
            </p>
          </div>
        ) : result.state === "too-large" ? (
          <div className="p-4">
            <p
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs leading-relaxed text-destructive"
            >
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>
                Input is {formatBytes(result.byteLength)} (
                {result.byteLength.toLocaleString("en-US")} bytes), which exceeds
                the {formatBytes(result.maxBytes)} (
                {result.maxBytes.toLocaleString("en-US")} byte) limit. Shorten
                the input and try again.
              </span>
            </p>
          </div>
        ) : result.state === "no-links" ? (
          <div className="flex flex-col items-center justify-center gap-2 p-8 text-center text-sm text-muted-foreground">
            <TriangleAlert className="size-8 opacity-50" aria-hidden />
            <p role="status">{result.message}</p>
          </div>
        ) : (
          <div className="min-w-0 space-y-3 p-3">
            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="rounded-lg border bg-muted/20 px-3 py-2">
                <dt className="text-[10px] uppercase tracking-wide text-muted-foreground">
                  Unique links
                </dt>
                <dd className="font-mono text-sm font-medium">
                  {result.totalFound.toLocaleString("en-US")}
                </dd>
              </div>
              <div className="rounded-lg border bg-muted/20 px-3 py-2">
                <dt className="text-[10px] uppercase tracking-wide text-muted-foreground">
                  Occurrences{result.truncated ? " (shown)" : ""}
                </dt>
                <dd className="font-mono text-sm font-medium">
                  {occurrenceTotal.toLocaleString("en-US")}
                </dd>
              </div>
              <div className="rounded-lg border bg-muted/20 px-3 py-2">
                <dt className="text-[10px] uppercase tracking-wide text-muted-foreground">
                  Supported
                </dt>
                <dd className="font-mono text-sm font-medium">
                  {result.supportedCount.toLocaleString("en-US")}
                </dd>
              </div>
              <div className="rounded-lg border bg-muted/20 px-3 py-2">
                <dt className="text-[10px] uppercase tracking-wide text-muted-foreground">
                  Other links
                </dt>
                <dd className="font-mono text-sm font-medium">
                  {result.otherCount.toLocaleString("en-US")}
                </dd>
              </div>
            </dl>

            {result.warnings.length > 0 ? (
              <div
                role="status"
                className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-[11px] leading-relaxed text-amber-800 dark:text-amber-300"
              >
                <p className="flex items-center gap-1 font-medium">
                  <TriangleAlert className="size-3.5" aria-hidden />
                  Warnings ({result.warnings.length})
                </p>
                <ul className="mt-1 list-disc space-y-0.5 pl-5">
                  {result.warnings.map((warning, index) => (
                    <li key={warning + "-" + index}>{warning}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            <DataTable
              columns={COLUMNS}
              rows={links}
              caption="Extracted links with platform, canonical URL, original URL when different, ID or handle, occurrences, and resolution status"
              density="compact"
              wrapperClassName="max-h-[520px] max-w-full rounded-lg border"
            />
          </div>
        )}
      </section>

      <p
        id="sle-limits"
        className="break-words text-[11px] leading-relaxed text-muted-foreground"
      >
        Limits: {maxMb} MB input and {MAX_LINKS.toLocaleString("en-US")} unique
        links per run. Pasted HTML is parsed as inert markup only for anchor
        hrefs and visible text; it is never rendered, executed, or fetched. Short
        links such as fb.watch and vm.tiktok.com are kept as-is and marked
        unresolved because no destination is fetched.
      </p>
    </div>
  );
}