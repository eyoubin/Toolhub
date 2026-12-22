"use client";

import * as React from "react";
import {
  AlertTriangle,
  Code2,
  Eraser,
  FileSearch,
  FileText,
  Mail,
  Paperclip,
  Route,
  ShieldCheck,
} from "lucide-react";
import { parseEml, type ParsedEmail } from "../engine/eml";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { CopyButton } from "@/components/shared/copy-button";
import { FileTextLoader, formatBytes } from "@/components/tools/file-text-loader";
import { cn } from "cn";

const MAX_EML_BYTES = 10 * 1024 * 1024;

function addressLabel(address: { name: string; email: string }): string {
  if (address.name && address.email) return address.name + " <" + address.email + ">";
  return address.name || address.email;
}

function SummaryValue({ value }: { value: string }) {
  return <dd className="min-w-0 break-words font-mono text-xs">{value || "Not present"}</dd>;
}

function EmptyState({ children }: { children: React.ReactNode }) {
  return <p className="px-3 py-6 text-center text-xs text-muted-foreground">{children}</p>;
}

export default function EmlInspectorTool() {
  const [input, setInput] = React.useState("");
  const [fileName, setFileName] = React.useState("");
  const [showHtml, setShowHtml] = React.useState(false);

  const analysis = React.useMemo<{
    parsed: ParsedEmail | null;
    fatalError: string;
  }>(() => {
    if (!input.trim()) return { parsed: null, fatalError: "" };
    try {
      return { parsed: parseEml(input), fatalError: "" };
    } catch (caught) {
      return {
        parsed: null,
        fatalError:
          caught instanceof Error
            ? caught.message
            : "The EML parser could not read this input.",
      };
    }
  }, [input]);

  const parsed = analysis.parsed;
  const hasHtml = Boolean(parsed?.body.html);
  const activeBody = showHtml && hasHtml ? "html" : "text";

  const factJson = React.useMemo(() => {
    if (!parsed) return "";
    return JSON.stringify(
      {
        summary: parsed.summary,
        routing: parsed.received,
        authentication: parsed.authentication,
        attachments: parsed.attachments,
        errors: parsed.errors,
      },
      null,
      2,
    );
  }, [parsed]);

  function clear() {
    setInput("");
    setFileName("");
    setShowHtml(false);
  }

  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
        Parsing runs entirely in your browser. Message content is not uploaded, message
        HTML is never rendered, and attachments are listed without being extracted.
      </p>

      <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-card p-3">
        <FileTextLoader
          label="Open EML"
          accept=".eml,.txt"
          maxBytes={MAX_EML_BYTES}
          onText={(text, name) => {
            setInput(text);
            setFileName(name);
          }}
        />
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={clear}
          disabled={!input && !fileName}
        >
          <Eraser aria-hidden />
          Clear
        </Button>
        <span className="ml-auto text-[11px] text-muted-foreground">
          {fileName ? fileName + " - " : ""}.eml or .txt up to 10 MB
        </span>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="flex min-h-[360px] flex-col rounded-xl border bg-card">
          <div className="flex items-center justify-between border-b px-3 py-2">
            <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Input - raw EML
            </h2>
            <span className="text-[11px] text-muted-foreground">
              {input.length.toLocaleString("en-US")} chars
            </span>
          </div>
          <Textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={"Paste a complete .eml message, including its headers..."}
            className="min-h-[320px] flex-1 resize-none rounded-b-xl border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
            spellCheck={false}
          />
        </section>

        <section className="flex min-h-[360px] flex-col rounded-xl border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
            <h2 className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              <Mail className="size-3.5" aria-hidden />
              Summary
            </h2>
            <CopyButton text={factJson} label="Copy JSON summary" />
          </div>
          {!parsed ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center text-sm text-muted-foreground">
              <FileSearch className="size-8 opacity-50" aria-hidden />
              <p>Open or paste an EML message to inspect its parsed facts.</p>
            </div>
          ) : (
            <dl className="divide-y text-sm">
              <div className="grid gap-1 px-3 py-2.5 sm:grid-cols-[110px_1fr]">
                <dt className="text-xs text-muted-foreground">Subject</dt>
                <SummaryValue value={parsed.summary.subject} />
              </div>
              <div className="grid gap-1 px-3 py-2.5 sm:grid-cols-[110px_1fr]">
                <dt className="text-xs text-muted-foreground">From</dt>
                <dd className="min-w-0 break-words font-mono text-xs">
                  {parsed.summary.from.length
                    ? parsed.summary.from.map(addressLabel).join(", ")
                    : "Not present"}
                </dd>
              </div>
              <div className="grid gap-1 px-3 py-2.5 sm:grid-cols-[110px_1fr]">
                <dt className="text-xs text-muted-foreground">To</dt>
                <dd className="min-w-0 break-words font-mono text-xs">
                  {parsed.summary.to.length
                    ? parsed.summary.to.map(addressLabel).join(", ")
                    : "Not present"}
                </dd>
              </div>
              <div className="grid gap-1 px-3 py-2.5 sm:grid-cols-[110px_1fr]">
                <dt className="text-xs text-muted-foreground">Date</dt>
                <SummaryValue value={parsed.summary.date} />
              </div>
              <div className="grid gap-1 px-3 py-2.5 sm:grid-cols-[110px_1fr]">
                <dt className="text-xs text-muted-foreground">Message-ID</dt>
                <SummaryValue value={parsed.summary.messageId} />
              </div>
            </dl>
          )}
        </section>
      </div>

      {analysis.fatalError ? (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          {analysis.fatalError}
        </p>
      ) : null}

      {parsed && parsed.errors.length > 0 ? (
        <div
          role="status"
          className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-800 dark:text-amber-300"
        >
          <p className="flex items-center gap-1.5 font-medium">
            <AlertTriangle className="size-3.5" aria-hidden />
            Parser notes
          </p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {parsed.errors.map((error, index) => (
              <li key={index}>{error}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {parsed ? (
        <>
          <section className="rounded-xl border bg-card">
            <div className="flex items-center justify-between border-b px-3 py-2">
              <h2 className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                <Route className="size-3.5" aria-hidden />
                Routing hops
              </h2>
              <Badge variant="secondary">{parsed.received.length}</Badge>
            </div>
            {parsed.received.length === 0 ? (
              <EmptyState>No Received headers were found in this message.</EmptyState>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-xs">
                  <thead className="border-b bg-muted/40 text-[10px] uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 font-medium">#</th>
                      <th className="px-3 py-2 font-medium">From</th>
                      <th className="px-3 py-2 font-medium">By</th>
                      <th className="px-3 py-2 font-medium">With</th>
                      <th className="px-3 py-2 font-medium">Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {parsed.received.map((hop) => (
                      <tr key={hop.index} className="border-b align-top last:border-0">
                        <td className="px-3 py-2 font-mono text-muted-foreground">
                          {hop.index + 1}
                        </td>
                        <td className="max-w-56 break-words px-3 py-2 font-mono">
                          {hop.from || "Not parsed"}
                        </td>
                        <td className="max-w-56 break-words px-3 py-2 font-mono">
                          {hop.by || "Not parsed"}
                        </td>
                        <td className="px-3 py-2 font-mono">{hop.with || "Not parsed"}</td>
                        <td className="px-3 py-2 font-mono">{hop.date || "Not parsed"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="rounded-xl border bg-card">
            <div className="flex items-center justify-between border-b px-3 py-2">
              <h2 className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                <ShieldCheck className="size-3.5" aria-hidden />
                Authentication
              </h2>
              <Badge variant="secondary">{parsed.authentication.length}</Badge>
            </div>
            {parsed.authentication.length === 0 ? (
              <EmptyState>
                No Authentication-Results or ARC-Authentication-Results headers were found.
              </EmptyState>
            ) : (
              <div className="space-y-3 p-3">
                {parsed.authentication.map((instance, index) => (
                  <div key={instance.source + "-" + index} className="rounded-lg border">
                    <div className="border-b bg-muted/30 px-3 py-2">
                      <p className="text-xs font-medium">{instance.source}</p>
                      <p className="mt-0.5 break-all font-mono text-[10px] text-muted-foreground">
                        {instance.header}
                      </p>
                    </div>
                    {instance.results.length === 0 ? (
                      <EmptyState>
                        No SPF, DKIM, or DMARC result tokens were parsed from this instance.
                      </EmptyState>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[560px] text-left text-xs">
                          <thead className="text-[10px] uppercase tracking-wide text-muted-foreground">
                            <tr>
                              <th className="px-3 py-2 font-medium">Method</th>
                              <th className="px-3 py-2 font-medium">Result</th>
                              <th className="px-3 py-2 font-medium">Domain</th>
                              <th className="px-3 py-2 font-medium">Reason</th>
                            </tr>
                          </thead>
                          <tbody>
                            {instance.results.map((result, resultIndex) => (
                              <tr
                                key={result.method + "-" + resultIndex}
                                className="border-t align-top"
                              >
                                <td className="px-3 py-2 font-mono uppercase">{result.method}</td>
                                <td className="px-3 py-2">
                                  <Badge
                                    variant={
                                      result.result.toLowerCase() === "pass"
                                        ? "default"
                                        : result.result.toLowerCase() === "fail"
                                          ? "destructive"
                                          : "secondary"
                                    }
                                  >
                                    {result.result || "Unknown"}
                                  </Badge>
                                </td>
                                <td className="break-all px-3 py-2 font-mono">
                                  {result.domain || "Not present"}
                                </td>
                                <td className="px-3 py-2 text-muted-foreground">
                                  {result.reason || "Not present"}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          <div className="grid gap-4 xl:grid-cols-2">
            <section className="flex min-h-[320px] flex-col rounded-xl border bg-card">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
                <h2 className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  <FileText className="size-3.5" aria-hidden />
                  Body
                </h2>
                <div className="flex gap-1">
                  <Button
                    type="button"
                    size="sm"
                    variant={activeBody === "text" ? "secondary" : "ghost"}
                    onClick={() => setShowHtml(false)}
                  >
                    Text
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={activeBody === "html" ? "secondary" : "ghost"}
                    onClick={() => setShowHtml(true)}
                    disabled={!hasHtml}
                  >
                    <Code2 aria-hidden />
                    HTML source
                  </Button>
                </div>
              </div>
              {activeBody === "html" ? (
                <pre className="max-h-[420px] flex-1 overflow-auto whitespace-pre-wrap break-all p-3 font-mono text-xs">
                  {parsed.body.html}
                </pre>
              ) : parsed.body.text ? (
                <pre className="max-h-[420px] flex-1 overflow-auto whitespace-pre-wrap break-words p-3 font-mono text-xs">
                  {parsed.body.text}
                </pre>
              ) : (
                <EmptyState>
                  {hasHtml
                    ? "No text/plain body was found. Use HTML source to inspect the escaped markup."
                    : "No text or HTML body content was found."}
                </EmptyState>
              )}
            </section>

            <section className="flex min-h-[320px] flex-col rounded-xl border bg-card">
              <div className="flex items-center justify-between border-b px-3 py-2">
                <h2 className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  <Paperclip className="size-3.5" aria-hidden />
                  Attachments
                </h2>
                <Badge variant="secondary">{parsed.attachments.length}</Badge>
              </div>
              {parsed.attachments.length === 0 ? (
                <EmptyState>No attachments were declared in this message.</EmptyState>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b bg-muted/40 text-[10px] uppercase tracking-wide text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2 font-medium">Name</th>
                        <th className="px-3 py-2 font-medium">Type</th>
                        <th className="px-3 py-2 font-medium">Size</th>
                      </tr>
                    </thead>
                    <tbody>
                      {parsed.attachments.map((attachment, index) => (
                        <tr
                          key={attachment.filename + "-" + index}
                          className="border-b align-top last:border-0"
                        >
                          <td className="break-all px-3 py-2 font-mono">
                            {attachment.filename}
                          </td>
                          <td className="px-3 py-2 font-mono text-muted-foreground">
                            {attachment.contentType}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2 font-mono">
                            {formatBytes(attachment.size)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <p className={cn("mt-auto border-t px-3 py-2 text-[11px] text-muted-foreground")}>
                Attachment metadata only. Files are not opened, decoded for download, or executed.
              </p>
            </section>
          </div>
        </>
      ) : null}
    </div>
  );
}