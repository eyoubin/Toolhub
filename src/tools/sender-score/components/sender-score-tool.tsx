"use client";

import * as React from "react";
import { ExternalLink, Info, LoaderCircle, Play, ShieldAlert, ShieldCheck } from "lucide-react";
import type { ReputationReport } from "../server/reputation";
import { countryName } from "../../ip-range-lookup/engine/ip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function SenderScoreTool() {
  const [ip, setIp] = React.useState("");
  const [report, setReport] = React.useState<ReputationReport | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [recent, setRecent] = React.useState<string[]>([]);
  const [announce, setAnnounce] = React.useState("");

  async function lookup(target?: string) {
    const value = (target ?? ip).trim();
    if (busy || !value) return;
    setBusy(true);
    setError(null);
    setAnnounce(`Checking reputation for ${value}`);
    try {
      const res = await fetch("/api/tools/sender-score", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ip: value }),
      });
      const data = (await res.json()) as ReputationReport & { error?: string };
      if (!res.ok || data.error) {
        throw new Error(data.error ?? `Lookup failed (${res.status})`);
      }
      setReport(data);
      setRecent((prev) => [value, ...prev.filter((p) => p !== value)].slice(0, 8));
      setAnnounce(
        data.verdict === "listed"
          ? `IP is listed on ${data.listedCount} blocklists`
          : data.verdict === "inconclusive"
            ? `No listings found, but ${data.inconclusiveCount} blocklist checks were inconclusive`
            : "IP is not listed on any checked blocklist",
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
      setAnnounce("Lookup failed");
    } finally {
      setBusy(false);
    }
  }


  return (
    <div className="space-y-4">
      <div aria-live="polite" className="sr-only">{announce}</div>

      <p className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
        Blocklist status comes from live DNS queries (Spamhaus ZEN, Barracuda,
        SpamCop, SORBS, UCEPROTECT, PSBL, Backscatterer); ASN, holder and
        country from RIPEstat. The Sender Score number is fetched live from
        the official senderscore.org report via a local headless browser
        (first lookup takes a few seconds, then cached for 24h). Spamhaus
        blocks DNS queries from public resolvers — when refused, the row
        shows &quot;query rejected&quot; (not a listing) with a link to the official
        check.
      </p>

      {/* Input */}
      <div className="flex flex-wrap items-end gap-x-4 gap-y-3 rounded-lg border bg-card p-3">
        <div className="flex-1 space-y-1.5">
          <Label htmlFor="ss-ip" className="text-xs text-muted-foreground">
            Sender IP address
          </Label>
          <Input
            id="ss-ip"
            value={ip}
            onChange={(event) => setIp(event.target.value)}
            placeholder="e.g. 103.102.135.250"
            className="h-9 font-mono text-sm"
            onKeyDown={(event) => {
              if (event.key === "Enter") void lookup();
            }}
          />
        </div>
        <Button onClick={() => lookup()} disabled={busy || !ip.trim()}>
          {busy ? <LoaderCircle className="animate-spin" aria-hidden /> : <Play aria-hidden />}
          {busy ? "Checking…" : "Check reputation"}
        </Button>
      </div>

      {recent.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-muted-foreground">Recent:</span>
          {recent.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => {
                setIp(value);
                void lookup(value);
              }}
              className="rounded-full border px-2 py-0.5 font-mono text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              {value}
            </button>
          ))}
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {/* Report */}
      {report ? (
        <div className="space-y-4">
          {/* Verdict */}
          <div
            className={
              report.verdict === "clean"
                ? "flex items-center gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4"
                : report.verdict === "inconclusive"
                  ? "flex items-center gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4"
                  : "flex items-center gap-3 rounded-xl border border-destructive/40 bg-destructive/10 p-4"
            }
          >
            {report.verdict === "clean" ? (
              <ShieldCheck className="size-8 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden />
            ) : (
              <ShieldAlert
                className={
                  report.verdict === "inconclusive"
                    ? "size-8 shrink-0 text-amber-600 dark:text-amber-400"
                    : "size-8 shrink-0 text-destructive"
                }
                aria-hidden
              />
            )}
            <div className="flex-1">
              <p className="text-lg font-semibold">
                {report.verdict === "clean"
                  ? `Not listed on ${report.conclusiveCount} checked blocklists`
                  : report.verdict === "inconclusive"
                    ? `No listings found · ${report.inconclusiveCount} of ${report.lists.length} checks inconclusive`
                    : `Listed on ${report.listedCount} of ${report.lists.length} blocklists`}
              </p>
              <p className="text-xs text-muted-foreground">
                {report.ip} · {report.ms} ms · {report.conclusiveCount} conclusive check{report.conclusiveCount === 1 ? "" : "s"}
              </p>
            </div>
          </div>

          {/* Official Sender Score card */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-xl border bg-card p-4">
            <div className="min-w-28 text-center">
              {report.score.score !== null ? (
                <>
                  <p
                    className={
                      "text-4xl font-bold leading-none " +
                      (report.score.score >= 80
                        ? "text-emerald-600 dark:text-emerald-400"
                        : report.score.score >= 50
                          ? "text-amber-600 dark:text-amber-400"
                          : "text-destructive")
                    }
                  >
                    {report.score.score}
                  </p>
                  <p className="mt-1 text-[10px] uppercase tracking-wide text-muted-foreground">
                    Sender Score
                  </p>
                </>
              ) : (
                <>
                  <p className="text-lg font-semibold leading-tight text-muted-foreground">
                    {report.score.label ?? "Unavailable"}
                  </p>
                  <p className="mt-1 text-[10px] uppercase tracking-wide text-muted-foreground">
                    Sender Score
                  </p>
                </>
              )}
            </div>
            <div className="min-w-48 flex-1">
              <p className="text-sm font-semibold">Official Sender Score</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {report.score.score !== null
                  ? `${report.score.label ? report.score.label.toLowerCase() + " · " : ""}${report.score.note}`
                  : report.score.note}
              </p>
            </div>
            <a
              href={report.officialUrl}
              target="_blank"
              rel="noreferrer"
              className="flex shrink-0 items-center gap-1.5 rounded-lg border bg-background px-3 py-2 text-xs font-medium transition-colors hover:bg-accent"
            >
              <ExternalLink className="size-3.5" aria-hidden />
              Open official report
            </a>
          </div>

          {/* Network details */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: "rDNS (PTR)", value: report.rdns[0] ?? "—" },
              { label: "ASN", value: report.asn === null ? "—" : `AS${report.asn}` },
              { label: "Holder", value: report.holder || "—" },
              { label: "Country", value: report.country ? `${report.country} ${countryName(report.country)}` : "—" },
            ].map((item) => (
              <div key={item.label} className="rounded-lg border bg-muted/30 px-3 py-2">
                <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{item.label}</p>
                <p className="truncate font-mono text-sm" title={item.value}>{item.value}</p>
              </div>
            ))}
          </div>

          {/* Blocklist table */}
          <div className="overflow-hidden rounded-xl border">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b bg-muted/40 text-left text-muted-foreground">
                  <th className="px-4 py-2 font-medium">Blocklist</th>
                  <th className="px-4 py-2 font-medium">Status</th>
                  <th className="px-4 py-2 font-medium">Detail</th>
                  <th className="px-4 py-2 font-medium">Focus</th>
                </tr>
              </thead>
              <tbody>
                {report.lists.map((list) => (
                  <tr key={list.name} className="border-b last:border-0">
                    <td className="px-4 py-2 font-medium">{list.name}</td>
                    <td className="px-4 py-2">
                      <span
                        title={
                          list.status === "blocked"
                            ? "The blocklist refused our DNS query (it blocks public resolvers). This is NOT a listing — verify on the official page."
                            : undefined
                        }
                        className={
                          list.status === "listed"
                            ? "font-semibold text-destructive"
                            : list.status === "blocked"
                              ? "font-medium text-amber-600 dark:text-amber-400"
                              : list.status === "clean"
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-muted-foreground"
                        }
                      >
                        {list.status === "listed"
                          ? "● Listed"
                          : list.status === "blocked"
                            ? "◌ Query rejected"
                            : list.status === "clean"
                              ? "○ Clean"
                              : "○ Error / timeout"}
                      </span>
                    </td>
                    <td className="px-4 py-2 font-mono text-muted-foreground">
                      {list.listed
                        ? `${list.codes.join(", ")} — ${list.meaning}`
                        : list.status === "blocked"
                          ? `${list.codes.length > 0 ? `${list.codes.join(", ")} — ` : ""}${list.meaning}${list.officialUrl ? " · " : ""}`
                          : "—"}
                      {list.status === "blocked" && list.officialUrl ? (
                        <a
                          href={list.officialUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="ml-1 whitespace-nowrap font-sans text-foreground underline underline-offset-2 hover:text-foreground/80"
                        >
                          official check ↗
                        </a>
                      ) : null}
                    </td>
                    <td className="px-4 py-2 text-muted-foreground">{lookupFocus(list.name)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function lookupFocus(name: string): string {
  switch (name) {
    case "Spamhaus ZEN":
      return "spam, hijacked & dropped space";
    case "Barracuda":
      return "poor reputation & spam";
    case "SpamCop":
      return "user spam reports";
    case "SORBS":
      return "spam & dynamic ranges";
    case "UCEPROTECT L1":
      return "level-1 spam sources";
    case "PSBL":
      return "passive block list";
    case "Backscatterer":
      return "backscatter sources";
    default:
      return "";
  }
}
