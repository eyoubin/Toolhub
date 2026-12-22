"use client";

import * as React from "react";
import { CircleAlert, Info, Search, ShieldAlert, ShieldCheck } from "lucide-react";
import {
  analyzeHomoglyphs,
  MAX_INPUT_BYTES,
  type AnalyzeSuccess,
  type DomainReport,
  type Finding,
  type FindingSeverity,
  type RiskLevel,
} from "../engine";
import { FileTextLoader, formatBytes } from "@/components/tools/file-text-loader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CopyButton } from "@/components/shared/copy-button";
import { cn } from "cn";

const CONTEXT_RADIUS = 12;
const MAX_FINDINGS_CAP = 200;

const RISK_META: Record<RiskLevel, { label: string; badgeClassName: string }> = {
  none: {
    label: "None",
    badgeClassName:
      "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  },
  low: {
    label: "Low",
    badgeClassName: "border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300",
  },
  medium: {
    label: "Medium",
    badgeClassName:
      "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300",
  },
  high: {
    label: "High",
    badgeClassName: "border-destructive/40 bg-destructive/10 text-destructive",
  },
};

const SEVERITY_META: Record<
  FindingSeverity,
  { label: string; variant: "destructive" | "outline" | "secondary"; badgeClassName: string }
> = {
  high: { label: "High", variant: "destructive", badgeClassName: "" },
  warning: {
    label: "Warning",
    variant: "outline",
    badgeClassName: "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300",
  },
  info: { label: "Info", variant: "secondary", badgeClassName: "" },
};

function splitContext(finding: Finding): { before: string; flagged: string; after: string } {
  const chars = Array.from(finding.context);
  if (chars.length === 0) {
    return { before: "", flagged: "", after: "" };
  }
  const rawOffset =
    finding.reason === "punycode domain" ? 0 : Math.min(finding.index, CONTEXT_RADIUS);
  const offset = Math.min(Math.max(rawOffset, 0), chars.length - 1);
  return {
    before: chars.slice(0, offset).join(""),
    flagged: chars[offset] ?? "",
    after: chars.slice(offset + 1).join(""),
  };
}

function SummaryPanel({ result }: { result: AnalyzeSuccess }) {
  const risk = RISK_META[result.risk];

  return (
    <section aria-label="Summary" className="min-w-0 space-y-3 rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold">Summary</h2>
          <p className="mt-1 break-words text-xs leading-relaxed text-muted-foreground">
            {result.summary}
          </p>
        </div>
        <Badge variant="outline" className={risk.badgeClassName}>
          Risk: {risk.label}
        </Badge>
      </div>

      <p className="flex items-start gap-2 rounded-lg border bg-muted/30 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          Heuristic result - not a safety guarantee. No reputation, WHOIS, or DNS checks were
          performed.
        </span>
      </p>

      <div className="min-w-0 space-y-1.5">
        <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
          Scripts detected
        </p>
        {result.scriptsDetected.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {result.scriptsDetected.map((item) => (
              <Badge key={item.script} variant="secondary">
                {item.script}
                <span className="font-mono text-[10px] opacity-80">
                  {item.count.toLocaleString("en-US")}
                </span>
              </Badge>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">No letters detected.</p>
        )}
      </div>

      <dl className="grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
        <div className="min-w-0 rounded-md border bg-muted/20 px-2.5 py-1.5">
          <dt className="break-words text-muted-foreground">Findings</dt>
          <dd className="font-mono text-sm font-semibold">
            {result.findings.length.toLocaleString("en-US")}
          </dd>
        </div>
        <div className="min-w-0 rounded-md border bg-muted/20 px-2.5 py-1.5">
          <dt className="break-words text-muted-foreground">Invisible characters</dt>
          <dd className="font-mono text-sm font-semibold">
            {result.invisibleCount.toLocaleString("en-US")}
          </dd>
        </div>
        <div className="min-w-0 rounded-md border bg-muted/20 px-2.5 py-1.5">
          <dt className="break-words text-muted-foreground">Mixed-script words</dt>
          <dd className="font-mono text-sm font-semibold">
            {result.wordsWithMixedScripts.toLocaleString("en-US")}
          </dd>
        </div>
        <div className="min-w-0 rounded-md border bg-muted/20 px-2.5 py-1.5">
          <dt className="break-words text-muted-foreground">Domains</dt>
          <dd className="font-mono text-sm font-semibold">
            {result.domains.length.toLocaleString("en-US")}
          </dd>
        </div>
      </dl>
    </section>
  );
}

function FindingCard({ finding }: { finding: Finding }) {
  const severity = SEVERITY_META[finding.severity];
  const parts = splitContext(finding);
  const hidden =
    finding.reason === "invisible character" || finding.reason === "bidi control";

  return (
    <article className="min-w-0 space-y-3 rounded-xl border bg-card p-4">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-md border bg-muted/30 font-mono text-sm"
            aria-hidden
          >
            {finding.char}
          </span>
          <div className="min-w-0">
            <h4 className="break-words text-sm font-semibold">{finding.name}</h4>
            <p className="font-mono text-[11px] text-muted-foreground">{finding.codePoint}</p>
          </div>
        </div>
        <Badge variant={severity.variant} className={severity.badgeClassName}>
          <span className="sr-only">Severity: </span>
          {severity.label}
        </Badge>
      </header>

      <div className="min-w-0 space-y-1">
        <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
          Context
        </p>
        <p className="min-w-0 whitespace-pre-wrap break-words rounded-md border bg-muted/30 px-2.5 py-1.5 font-mono text-xs leading-relaxed">
          <span>{parts.before}</span>
          <mark className="inline-block min-w-3 rounded bg-amber-500/30 px-0.5 text-center font-semibold text-inherit align-baseline">
            {parts.flagged}
          </mark>
          <span>{parts.after}</span>
        </p>
      </div>

      <dl className="grid grid-cols-1 gap-2 text-[11px] sm:grid-cols-2">
        <div className="min-w-0 rounded-md border bg-muted/20 px-2.5 py-1.5">
          <dt className="break-words text-muted-foreground">Char</dt>
          <dd className="break-words font-mono text-sm">
            <span className="whitespace-pre">{finding.char}</span>
            {hidden ? (
              <span className="ml-1 font-sans text-[10px] text-muted-foreground">
                (invisible)
              </span>
            ) : null}
          </dd>
        </div>
        <div className="min-w-0 rounded-md border bg-muted/20 px-2.5 py-1.5">
          <dt className="break-words text-muted-foreground">Code point</dt>
          <dd className="break-words font-mono">{finding.codePoint}</dd>
        </div>
        <div className="min-w-0 rounded-md border bg-muted/20 px-2.5 py-1.5 sm:col-span-2">
          <dt className="break-words text-muted-foreground">Character name</dt>
          <dd className="break-words">{finding.name}</dd>
        </div>
        <div className="min-w-0 rounded-md border bg-muted/20 px-2.5 py-1.5">
          <dt className="break-words text-muted-foreground">Script</dt>
          <dd className="break-words">{finding.script}</dd>
        </div>
        <div className="min-w-0 rounded-md border bg-muted/20 px-2.5 py-1.5">
          <dt className="break-words text-muted-foreground">Looks like</dt>
          <dd className="break-words">
            {finding.looksLike ? (
              <span className="font-mono">{finding.looksLike}</span>
            ) : (
              <span className="text-muted-foreground">None</span>
            )}
          </dd>
        </div>
        <div className="min-w-0 rounded-md border bg-muted/20 px-2.5 py-1.5 sm:col-span-2">
          <dt className="break-words text-muted-foreground">Reason</dt>
          <dd className="break-words">{finding.reason}</dd>
        </div>
      </dl>
    </article>
  );
}

function DomainsTable({ domains }: { domains: DomainReport[] }) {
  return (
    <section aria-label="Domains" className="min-w-0 space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-1">
        <h3 className="text-sm font-semibold">
          Domains ({domains.length.toLocaleString("en-US")})
        </h3>
        <p className="text-[11px] text-muted-foreground">
          Scroll sideways if the table is wider than your screen.
        </p>
      </div>
      <div className="min-w-0 overflow-x-auto rounded-xl border bg-card">
        <table
          className="w-full min-w-[40rem] border-collapse text-left text-xs"
          aria-label="Domains found in the input"
        >
          <thead>
            <tr className="border-b bg-muted/30 text-[11px] uppercase tracking-wide text-muted-foreground">
              <th scope="col" className="px-3 py-2 font-medium">
                Token
              </th>
              <th scope="col" className="px-3 py-2 font-medium">
                Punycode
              </th>
              <th scope="col" className="px-3 py-2 font-medium">
                Decoded Unicode
              </th>
              <th scope="col" className="px-3 py-2 font-medium">
                Latin skeleton
              </th>
              <th scope="col" className="px-3 py-2 font-medium">
                Findings
              </th>
            </tr>
          </thead>
          <tbody>
            {domains.map((domain, index) => (
              <tr
                key={domain.host + "-" + String(index)}
                className="border-b last:border-b-0"
              >
                <td className="max-w-[16rem] break-all px-3 py-2 font-mono">
                  {domain.token}
                </td>
                <td className="px-3 py-2">{domain.punycode ? "Yes" : "No"}</td>
                <td className="max-w-[14rem] break-all px-3 py-2 font-mono">
                  {domain.unicode ?? (
                    <span className="font-sans text-muted-foreground">
                      {domain.punycode ? "Could not decode" : "None"}
                    </span>
                  )}
                </td>
                <td className="max-w-[14rem] break-all px-3 py-2 font-mono">
                  {domain.looksLike ?? "None"}
                </td>
                <td className="px-3 py-2 font-mono">
                  {domain.findings.toLocaleString("en-US")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function HomoglyphCheckerTool() {
  const [input, setInput] = React.useState("");
  const [submitted, setSubmitted] = React.useState<string | null>(null);

  const byteLength = React.useMemo(
    () => new TextEncoder().encode(input).length,
    [input],
  );

  const result = React.useMemo(
    () => (submitted === null ? null : analyzeHomoglyphs(submitted)),
    [submitted],
  );

  const jsonReport = React.useMemo(() => {
    if (submitted === null || !result || result.status !== "success") return "";
    return JSON.stringify(
      {
        tool: "homoglyph-checker",
        input: submitted,
        risk: result.risk,
        summary: result.summary,
        findings: result.findings,
        scriptsDetected: result.scriptsDetected,
        wordsWithMixedScripts: result.wordsWithMixedScripts,
        domains: result.domains,
        invisibleCount: result.invisibleCount,
        warnings: result.warnings,
      },
      null,
      2,
    );
  }, [result, submitted]);

  function handleInputChange(value: string) {
    setInput(value);
    if (submitted !== null) setSubmitted(null);
  }

  function handleCheck() {
    setSubmitted(input);
  }

  function handleClear() {
    setInput("");
    setSubmitted(null);
  }

  const inputOverLimit = byteLength > MAX_INPUT_BYTES;

  return (
    <div className="min-w-0 space-y-4">
      <p className="flex items-start gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          Homoglyph analysis runs in your browser. Nothing is sent to ToolHub or another
          provider, and no network lookups are performed.
        </span>
      </p>

      <div className="space-y-3 rounded-xl border bg-card p-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label htmlFor="homoglyph-checker-input">
              Text, email address, URL, or domain
            </Label>
            <span
              className={cn(
                "font-mono text-[11px]",
                inputOverLimit ? "text-destructive" : "text-muted-foreground",
              )}
            >
              {byteLength.toLocaleString("en-US")} /{" "}
              {MAX_INPUT_BYTES.toLocaleString("en-US")} bytes
            </span>
          </div>
          <Textarea
            id="homoglyph-checker-input"
            value={input}
            onChange={(event) => handleInputChange(event.target.value)}
            placeholder="Paste an email address, URL, domain, or text..."
            className="h-40 resize-y font-mono text-xs"
            spellCheck={false}
            aria-describedby="homoglyph-checker-hint"
          />
          <p
            id="homoglyph-checker-hint"
            className="text-[10px] leading-relaxed text-muted-foreground"
          >
            Up to {formatBytes(MAX_INPUT_BYTES)} (
            {MAX_INPUT_BYTES.toLocaleString("en-US")} bytes) per check. Findings are capped
            at {MAX_FINDINGS_CAP}. Press Check to scan the current text.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button type="button" size="sm" onClick={handleCheck}>
            <Search aria-hidden />
            Check
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleClear}
            disabled={input.length === 0 && submitted === null}
          >
            Clear
          </Button>
          <FileTextLoader
            label="Open .txt"
            accept=".txt,text/plain"
            maxBytes={MAX_INPUT_BYTES}
            onText={(text) => handleInputChange(text)}
          />
          <CopyButton text={jsonReport} label="Copy JSON report" />
        </div>
      </div>

      {result === null ? (
        <div className="flex items-start gap-3 rounded-xl border border-dashed bg-muted/20 p-4 text-sm text-muted-foreground">
          <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <div className="min-w-0">
            <p className="font-medium text-foreground">Paste text and press Check</p>
            <p className="mt-1 text-xs leading-relaxed">
              The scanner checks for mixed-script words, Cyrillic and Greek lookalikes,
              punycode domains, and invisible or bidi control characters. Open a .txt file
              or paste an email address, URL, domain, or block of text.
            </p>
          </div>
        </div>
      ) : result.status === "empty-input" ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-dashed bg-muted/20 p-4 text-sm text-muted-foreground"
        >
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
          <div className="min-w-0">
            <p className="font-medium text-foreground">Nothing to check</p>
            <p className="mt-1 text-xs leading-relaxed">
              Enter or paste an email address, URL, domain, or some text, then press Check.
            </p>
          </div>
        </div>
      ) : result.status === "too-large" ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive"
        >
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <div className="min-w-0">
            <p className="font-medium">Input is too large to check</p>
            <p className="mt-1 text-xs leading-relaxed">
              This input is {result.byteLength.toLocaleString("en-US")} bytes, which exceeds
              the {result.maxBytes.toLocaleString("en-US")}-byte (
              {formatBytes(result.maxBytes)}) limit. Nothing was analyzed. Shorten the text
              or split it into smaller checks.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <SummaryPanel result={result} />

          {result.warnings.length > 0 ? (
            <ul className="space-y-1" aria-live="polite">
              {result.warnings.map((warning, index) => (
                <li
                  key={warning + "-" + String(index)}
                  className="flex items-start gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-800 dark:text-amber-300"
                >
                  <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                  <span className="min-w-0 break-words">{warning}</span>
                </li>
              ))}
            </ul>
          ) : null}

          <section aria-label="Findings" className="min-w-0 space-y-2">
            <h3 className="text-sm font-semibold">
              Findings ({result.findings.length.toLocaleString("en-US")})
            </h3>
            {result.findings.length === 0 ? (
              <div className="flex items-start gap-3 rounded-xl border border-dashed bg-muted/20 p-4 text-sm text-muted-foreground">
                <ShieldCheck
                  className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                  aria-hidden
                />
                <div className="min-w-0">
                  <p className="font-medium text-foreground">No confusable characters found</p>
                  <p className="mt-1 text-xs leading-relaxed">
                    No mixed-script lookalikes, punycode confusables, or invisible control
                    characters matched the heuristic tables for this input.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {result.findings.map((finding, index) => (
                  <FindingCard
                    key={
                      finding.index +
                      "-" +
                      finding.reason +
                      "-" +
                      finding.codePoint +
                      "-" +
                      String(index)
                    }
                    finding={finding}
                  />
                ))}
              </div>
            )}
          </section>

          {result.domains.length > 0 ? <DomainsTable domains={result.domains} /> : null}
        </div>
      )}
    </div>
  );
}