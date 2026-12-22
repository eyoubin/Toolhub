"use client";

import * as React from "react";
import { ExternalLink, KeyRound, LoaderCircle } from "lucide-react";
import { DKIM_SELECTORS } from "../engine/records";
import type { DnsReport } from "../server/analyze";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CopyButton } from "@/components/shared/copy-button";
import { cn } from "cn";

type Verdict = "good" | "warn" | "bad" | "missing";

const VERDICT_STYLE: Record<Verdict, string> = {
  good: "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  warn: "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  bad: "border-destructive/40 bg-destructive/10 text-destructive",
  missing: "border-muted bg-muted/30 text-muted-foreground",
};

const VERDICT_LABEL: Record<Verdict, string> = {
  good: "GOOD",
  warn: "WARN",
  bad: "FAIL",
  missing: "MISSING",
};

function spfVerdict(report: DnsReport): Verdict {
  if (!report.spf) return report.spfRecords.length > 1 ? "bad" : "missing";
  if (report.spf.errors.length > 0) return "bad";
  if (report.spf.warnings.length > 0) return "warn";
  return "good";
}

function dmarcVerdict(report: DnsReport): Verdict {
  if (!report.dmarc || !report.dmarc.valid) return "missing";
  if (report.dmarc.policy === "reject") return "good";
  if (report.dmarc.policy === "quarantine") return "warn";
  return "warn";
}

function dkimVerdict(report: DnsReport): Verdict {
  return report.dkim.length > 0 ? "good" : "warn";
}

function mxVerdict(report: DnsReport): Verdict {
  return report.mx.length > 0 ? "good" : "warn";
}

function VerdictCard({
  title,
  verdict,
  headline,
  children,
}: {
  title: string;
  verdict: Verdict;
  headline: string;
  children?: React.ReactNode;
}) {
  return (
    <div className={cn("rounded-xl border p-4", VERDICT_STYLE[verdict])}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide">{title}</span>
        <span className="rounded-full bg-background/60 px-2 py-0.5 text-[10px] font-bold">
          {VERDICT_LABEL[verdict]}
        </span>
      </div>
      <p className="mt-2 text-sm font-medium">{headline}</p>
      {children}
    </div>
  );
}

export default function EmailDnsAnalyzerTool() {
  const [domain, setDomain] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [report, setReport] = React.useState<DnsReport | null>(null);

  async function lookup(target?: string) {
    const value = (target ?? domain).trim();
    if (busy || !value) return;
    setBusy(true);
    setError(null);
    setAnnounce(`Analyzing email DNS for ${value}`);
    try {
      const res = await fetch("/api/tools/email-dns-analyzer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain: value }),
      });
      const data = (await res.json()) as DnsReport & { error?: string };
      if (!res.ok || data.error) throw new Error(data.error ?? `Lookup failed (${res.status})`);
      setReport(data);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
    } finally {
      setBusy(false);
    }
  }

  const [announce, setAnnounce] = React.useState("");

  function reportToText(r: DnsReport): string {
    const lines = [`Email DNS report for ${r.domain}`, ""];
    if (r.spfRecords.length > 0) lines.push(`SPF (${r.spfRecords.length}):`, ...r.spfRecords.map((s) => `  ${s}`));
    else lines.push("SPF: none found");
    if (r.spf) {
      lines.push(
        `  all policy: ${r.spf.allPolicy} · mechanisms: ${r.spf.mechanisms.length} · DNS lookups: ${r.spf.lookupCount}/10`,
        ...r.spf.warnings.map((w) => `  WARN: ${w}`),
        ...r.spf.errors.map((e) => `  FAIL: ${e}`),
      );
    }
    lines.push("");
    if (r.dmarc) {
      lines.push(
        `DMARC: p=${r.dmarc.policy}${r.dmarc.subdomainPolicy ? ` sp=${r.dmarc.subdomainPolicy}` : ""}${r.dmarc.pct !== null ? ` pct=${r.dmarc.pct}` : ""}${r.dmarc.rua ? ` rua=${r.dmarc.rua}` : ""}`,
        ...r.dmarc.warnings.map((w) => `  WARN: ${w}`),
        ...r.dmarc.errors.map((e) => `  FAIL: ${e}`),
      );
    } else lines.push("DMARC: none found");
    lines.push("");
    lines.push(r.dkim.length > 0 ? `DKIM (${r.dkim.length} selector(s) found):` : "DKIM: none of the common selectors found");
    for (const hit of r.dkim) lines.push(`  ${hit.selector}: ${hit.record}`);
    lines.push("");
    lines.push(r.mx.length > 0 ? `MX:` : "MX: none found");
    for (const m of r.mx) lines.push(`  ${m.priority} ${m.host}`);
    return lines.join("\n");
  }

  return (
    <div className="space-y-4">
      <div aria-live="polite" className="sr-only">{announce}</div>

      <p className="flex items-start gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        <KeyRound className="mt-0.5 size-4 shrink-0" aria-hidden />
        Reads your sending domain&apos;s SPF (with full include-chain lookup
        counting against the RFC limit of 10), DMARC (policy, pct, rua), DKIM
        (scans 26 common selectors) and MX records — straight DNS, no
        third-party API. DKIM selectors beyond the common list can&apos;t be
        enumerated; a missing selector here isn&apos;t proof DKIM is absent.
      </p>

      <div className="flex flex-wrap items-end gap-x-4 gap-y-3 rounded-lg border bg-card p-3">
        <div className="flex-1 space-y-1.5">
          <Label htmlFor="dns-domain" className="text-xs text-muted-foreground">
            Sending domain
          </Label>
          <Input
            id="dns-domain"
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            placeholder="e.g. yourdomain.com"
            className="h-9 font-mono text-sm"
            onKeyDown={(e) => {
              if (e.key === "Enter") void lookup();
            }}
          />
        </div>
        <Button onClick={() => lookup()} disabled={busy || !domain.trim()}>
          {busy ? <LoaderCircle className="animate-spin" aria-hidden /> : <KeyRound aria-hidden />}
          {busy ? "Analyzing…" : "Analyze DNS"}
        </Button>
      </div>

      {error ? (
        <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {report ? (
        <div className="space-y-4">
          <div className="grid gap-3 md:grid-cols-2">
            <VerdictCard
              title="SPF"
              verdict={spfVerdict(report)}
              headline={
                report.spf
                  ? `${report.spf.mechanisms.length} mechanisms · all = ${report.spf.allPolicy} · ${report.spf.lookupCount}/10 DNS lookups`
                  : report.spfRecords.length > 1
                    ? "Multiple SPF records"
                    : "No SPF record found"
              }
            >
              {report.spf ? (
                <ul className="mt-1.5 space-y-1 text-xs">
                  {report.spf.errors.map((e) => (
                    <li key={e} className="text-destructive">✗ {e}</li>
                  ))}
                  {report.spf.warnings.map((w) => (
                    <li key={w} className="text-amber-700 dark:text-amber-400">! {w}</li>
                  ))}
                  {report.spf.errors.length + report.spf.warnings.length === 0 ? (
                    <li className="opacity-80">✓ Policy ends in a firm all-mechanism.</li>
                  ) : null}
                </ul>
              ) : null}
            </VerdictCard>

            <VerdictCard
              title="DMARC"
              verdict={dmarcVerdict(report)}
              headline={
                report.dmarc
                  ? `p=${report.dmarc.policy}${report.dmarc.subdomainPolicy ? ` · sp=${report.dmarc.subdomainPolicy}` : ""}${report.dmarc.pct !== null ? ` · pct=${report.dmarc.pct}` : ""}`
                  : "No DMARC record found"
              }
            >
              {report.dmarc ? (
                <ul className="mt-1.5 space-y-1 text-xs">
                  {report.dmarc.rua ? (
                    <li className="opacity-80">rua → {report.dmarc.rua}</li>
                  ) : (
                    <li className="text-amber-700 dark:text-amber-400">! no rua= aggregate reports configured</li>
                  )}
                  {report.dmarc.errors.map((e) => (
                    <li key={e} className="text-destructive">✗ {e}</li>
                  ))}
                  {report.dmarc.warnings.map((w) => (
                    <li key={w} className="text-amber-700 dark:text-amber-400">! {w}</li>
                  ))}
                </ul>
              ) : null}
            </VerdictCard>

            <VerdictCard
              title="DKIM"
              verdict={dkimVerdict(report)}
              headline={
                report.dkim.length > 0
                  ? `${report.dkim.length} selector${report.dkim.length === 1 ? "" : "s"} found: ${report.dkim.map((d) => d.selector).join(", ")}`
                  : "No common selector found"
              }
            >
              {report.dkim.length === 0 ? (
                <p className="mt-1.5 text-xs opacity-80">
                  Scanned {DKIM_SELECTORS.length} common selectors (default, google, selector1/2, s1/s2, k1,
                  mailgun, sendgrid…). If your provider uses a custom selector, DKIM may still exist.
                </p>
              ) : null}
            </VerdictCard>

            <VerdictCard
              title="MX"
              verdict={mxVerdict(report)}
              headline={
                report.mx.length > 0
                  ? `${report.mx.length} record${report.mx.length === 1 ? "" : "s"} — first: ${report.mx[0]?.host}`
                  : "No MX records found"
              }
            >
              {report.mx.length > 0 ? (
                <ul className="mt-1.5 max-h-28 space-y-0.5 overflow-auto font-mono text-xs opacity-80">
                  {report.mx.slice(0, 6).map((m) => (
                    <li key={`${m.priority}-${m.host}`}>{m.priority} {m.host}</li>
                  ))}
                </ul>
              ) : null}
            </VerdictCard>
          </div>

          {report.errors.length > 0 ? (
            <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
              {report.errors.map((e) => (
                <p key={e} className="mt-1 first:mt-0">✗ {e}</p>
              ))}
            </div>
          ) : null}

          <div className="rounded-xl border bg-card p-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Raw records</span>
              <div className="flex gap-1.5">
                <CopyButton text={reportToText(report)} label="Copy report" />
                <a
                  href={`https://mxtoolbox.com/SuperTool.aspx?action=mx%3a${encodeURIComponent(report.domain)}&run=toolpage`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1.5 rounded-lg border bg-background px-3 py-2 text-xs font-medium transition-colors hover:bg-accent"
                >
                  <ExternalLink className="size-3.5" aria-hidden />
                  Cross-check
                </a>
              </div>
            </div>
            <div className="space-y-1 font-mono text-xs">
              {report.spfRecords.map((record) => (
                <p key={record} className="break-all">{record}</p>
              ))}
              {report.dmarcRecords.map((record) => (
                <p key={record} className="break-all">{record}</p>
              ))}
              {report.dkim.map((hit) => (
                <p key={hit.selector} className="break-all text-muted-foreground">
                  {hit.selector}._domainkey: {hit.record}
                </p>
              ))}
              {report.spfRecords.length + report.dmarcRecords.length + report.dkim.length === 0 ? (
                <p className="text-muted-foreground">— nothing found —</p>
              ) : null}
            </div>
            <p className="mt-2 text-[10px] text-muted-foreground">completed in {report.ms} ms</p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
