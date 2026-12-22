"use client";

import * as React from "react";
import {
  Download,
  Info,
  Play,
  Square,
} from "lucide-react";
import { toast } from "sonner";
import { expandIps } from "../engine/ips";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "cn";

interface RdnsRow {
  ip: string;
  ptrs: string[];
  status: "ok" | "none" | "error";
  hostedDomains?: string[];
}

interface IntelDomain {
  domain: string;
  sources: string[];
  status: "CURRENT" | "HISTORICAL" | "UNVERIFIED" | "PTR";
  current: boolean;
  firstSeen?: string;
  lastSeen?: string;
  addresses: string[];
}

interface ProviderStatus {
  id: string;
  label: string;
  kind: "reverse-ip" | "passive-dns";
  status: "ok" | "empty" | "error" | "needs-key" | "skipped";
  resultCount: number;
  error?: string;
  ms: number;
}

interface IntelReport {
  ip: string;
  domains: IntelDomain[];
  providerStatus: ProviderStatus[];
}

interface LookupResponse {
  ptrRows?: RdnsRow[];
  intelligence?: IntelReport[];
  error?: string;
}

const BATCH_SIZE = 64;
const MAX_IPS_DEFAULT = 256;

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "ptr", label: "PTR Records" },
  { id: "domains", label: "Associated Domains" },
  { id: "historical", label: "Historical DNS" },
  { id: "providers", label: "Provider Status" },
] as const;

type TabId = (typeof TABS)[number]["id"];

const STATUS_STYLE: Record<string, string> = {
  CURRENT: "text-emerald-600 dark:text-emerald-400 font-semibold",
  HISTORICAL: "text-amber-600 dark:text-amber-400",
  UNVERIFIED: "text-muted-foreground",
  PTR: "text-blue-600 dark:text-blue-400",
  resolved: "text-emerald-600 dark:text-emerald-400",
  "no PTR": "text-muted-foreground",
  error: "text-destructive",
  ok: "text-emerald-600 dark:text-emerald-400",
  empty: "text-muted-foreground",
  "needs-key": "text-amber-600 dark:text-amber-400",
};

export default function RdnsCheckerTool() {
  const [input, setInput] = React.useState("");
  const [maxIps, setMaxIps] = React.useState(String(MAX_IPS_DEFAULT));
  const [running, setRunning] = React.useState(false);
  const [stopFlag, setStopFlag] = React.useState(false);
  const [progress, setProgress] = React.useState({ done: 0, total: 0 });
  const [ptrRows, setPtrRows] = React.useState<RdnsRow[]>([]);
  const [intel, setIntel] = React.useState<IntelReport[]>([]);
  const [activeTab, setActiveTab] = React.useState<TabId>("overview");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [sourceFilter, setSourceFilter] = React.useState("all");
  const [search, setSearch] = React.useState("");
  const [announce, setAnnounce] = React.useState("");

  const stop = React.useRef(false);

  const parsed = React.useMemo(() => {
    if (!input.trim()) return null;
    return expandIps(input, Number(maxIps) || MAX_IPS_DEFAULT);
  }, [input, maxIps]);

  // Dedupe by domain: merge sources, keep the best verification status
  // (CURRENT beats HISTORICAL beats UNVERIFIED) and the widest seen-window.
  const allDomains = React.useMemo(() => {
    const rank: Record<string, number> = { CURRENT: 0, HISTORICAL: 1, UNVERIFIED: 2 };
    const map = new Map<string, IntelDomain>();
    for (const d of intel.flatMap((r) => r.domains)) {
      const existing = map.get(d.domain);
      if (!existing) {
        map.set(d.domain, { ...d, sources: [...d.sources] });
        continue;
      }
      existing.sources = [...new Set([...existing.sources, ...d.sources])].sort();
      if ((rank[d.status] ?? 9) < (rank[existing.status] ?? 9)) {
        existing.status = d.status;
        existing.current = d.current;
        existing.addresses = d.addresses;
      }
      if (d.firstSeen && (!existing.firstSeen || d.firstSeen < existing.firstSeen)) {
        existing.firstSeen = d.firstSeen;
      }
      if (d.lastSeen && (!existing.lastSeen || d.lastSeen > existing.lastSeen)) {
        existing.lastSeen = d.lastSeen;
      }
    }
    return [...map.values()].sort((a, b) => {
      if (a.current !== b.current) return a.current ? -1 : 1;
      return a.domain.localeCompare(b.domain);
    });
  }, [intel]);

  const filteredDomains = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return allDomains.filter((d) => {
      if (statusFilter !== "all" && d.status !== statusFilter) return false;
      if (sourceFilter !== "all" && !d.sources.includes(sourceFilter)) return false;
      if (!q) return true;
      return d.domain.toLowerCase().includes(q);
    });
  }, [allDomains, statusFilter, sourceFilter, search]);

  const allSources = React.useMemo(
    () => [...new Set(allDomains.flatMap((d) => d.sources))].sort(),
    [allDomains],
  );

  async function check() {
    if (!parsed || running) return;
    stop.current = false;
    setStopFlag(false);
    setRunning(true);
    setPtrRows([]);
    setIntel([]);
    setProgress({ done: 0, total: parsed.ips.length });
    setAnnounce(`Resolving ${parsed.ips.length} addresses across all engines`);
    const collectedPtrs: RdnsRow[] = [];
    const collectedIntel: IntelReport[] = [];

    try {
      for (let i = 0; i < parsed.ips.length; i += BATCH_SIZE) {
        if (stop.current) break;
        const batch = parsed.ips.slice(i, i + BATCH_SIZE);
        const res = await fetch("/api/tools/rdns-checker", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ips: batch }),
        });
        const data = (await res.json()) as LookupResponse;
        if (!res.ok || !data.ptrRows) {
          throw new Error(data.error ?? `Lookup failed (${res.status})`);
        }
        collectedPtrs.push(...data.ptrRows);
        if (data.intelligence) {
          for (const report of data.intelligence) {
            // Dedupe by IP — re-checks replace the earlier report.
            const idx = collectedIntel.findIndex((r) => r.ip === report.ip);
            if (idx >= 0) collectedIntel[idx] = report;
            else collectedIntel.push(report);
          }
        }
        setPtrRows([...collectedPtrs]);
        setIntel([...collectedIntel]);
        setProgress({
          done: Math.min(i + BATCH_SIZE, parsed.ips.length),
          total: parsed.ips.length,
        });
      }
      const ok = collectedPtrs.filter((r) => r.status === "ok").length;
      const withIntel = collectedIntel.reduce(
        (sum, r) => sum + r.domains.filter((d) => d.current).length,
        0,
      );
      if (stop.current) {
        toast.warning(`Stopped at ${collectedPtrs.length}/${parsed.ips.length} IPs`);
        setAnnounce(`Stopped at ${collectedPtrs.length} IPs`);
      } else {
        toast.success(`${ok} PTR records · ${withIntel} current domain associations`);
        setAnnounce(
          `Finished: ${ok} PTR records, ${withIntel} current domain associations`,
        );
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      toast.error(message);
      setAnnounce(`Failed: ${message}`);
    } finally {
      setRunning(false);
    }
  }

  const currentDomains = allDomains.filter((d) => d.current);
  const historicalDomains = allDomains.filter(
    (d) => !d.current && (d.status === "HISTORICAL" || d.status === "UNVERIFIED"),
  );
  const okProviders = intel
    .flatMap((r) => r.providerStatus)
    .filter((p) => p.status === "ok" || p.status === "empty");

  function download(kind: "csv" | "txt" | "json") {
    let payload = "";
    const filename = `rdns-intel.${kind}`;
    if (kind === "json") {
      payload = JSON.stringify({ ptr: ptrRows, intelligence: intel }, null, 2);
    } else if (kind === "csv") {
      const head = "domain,status,sources,first_seen,last_seen,current";
      const body = allDomains
        .map((d) =>
          [
            d.domain,
            d.status,
            `"${d.sources.join("|")}"`,
            d.firstSeen ?? "",
            d.lastSeen ?? "",
            d.current ? "yes" : "no",
          ].join(","),
        )
        .join("\n");
      payload = `${head}\n${body}`;
    } else {
      payload = allDomains.map((d) => d.domain).join("\n");
    }
    const blob = new Blob([payload], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${kind.toUpperCase()}`);
  }

  return (
    <div className="space-y-4">
      <div aria-live="polite" className="sr-only">{announce}</div>

      <p className="flex items-start gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          <strong>Engine A (PTR)</strong> resolves reverse DNS for every IP.
          <strong> Engine B/C</strong> discover associated + historical domains
          for the first 10 unique IPs via reverse-IP and passive-DNS providers
          (InternetDB, HackerTarget, OTX always on; SecurityTrails / ViewDNS /
          DNSDB activate with their API keys in <code>.env.local</code>). Every
          discovered domain is then verified against live DNS — CURRENT means
          it still resolves to the IP. IPv4 and IPv6 addresses are supported.
        </span>
      </p>

      {/* Input */}
      <div className="rounded-xl border bg-card">
        <div className="flex items-center justify-between border-b px-3 py-2">
          <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Input · IPs / CIDRs / ranges / IPv6
          </span>
          <span className="text-xs text-muted-foreground">
            {parsed ? `${parsed.ips.length} IPs` : "—"}
            {parsed?.truncated ? " (capped)" : ""}
          </span>
        </div>
        <Textarea
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder={"One per line:\n82.22.174.119\n66.172.34.0/24\n2001:db8::1"}
          className="h-28 resize-none border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
          spellCheck={false}
        />
        <div className="flex flex-wrap items-end gap-x-4 gap-y-3 border-t p-3">
          <div className="space-y-1.5">
            <Label htmlFor="maxips" className="text-xs text-muted-foreground">Max IPs</Label>
            <Input
              id="maxips"
              value={maxIps}
              onChange={(e) => setMaxIps(e.target.value.replace(/[^0-9]/g, ""))}
              className="h-8 w-24 font-mono text-xs"
              inputMode="numeric"
            />
          </div>
          {running ? (
            <Button variant="destructive" size="sm" onClick={() => { stop.current = true; setStopFlag(true); }}>
              <Square aria-hidden /> Stop
            </Button>
          ) : (
            <Button size="sm" onClick={check} disabled={!parsed || parsed.ips.length === 0} className="ml-auto">
              <Play aria-hidden /> Check rDNS {parsed ? `(${parsed.ips.length})` : ""}
            </Button>
          )}
        </div>
        {parsed && parsed.invalid.length > 0 ? (
          <div className="border-t px-3 py-2 text-xs text-destructive">
            {parsed.invalid.slice(0, 5).map((e) => (
              <p key={e.raw}>“{e.raw}” — {e.reason}</p>
            ))}
            {parsed.invalid.length > 5 ? <p>…and {parsed.invalid.length - 5} more</p> : null}
          </div>
        ) : null}
        {progress.total > 0 ? (
          <div className="border-t px-3 py-2">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full bg-primary transition-all"
                style={{ width: `${(progress.done / progress.total) * 100}%` }}
              />
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {progress.done}/{progress.total} resolved{stopFlag ? " (stopping)" : ""}
            </p>
          </div>
        ) : null}
      </div>

      {/* Tabs */}
      {ptrRows.length > 0 ? (
        <>
          <div className="flex flex-wrap items-center gap-1 rounded-lg border bg-muted/40 p-1">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                aria-pressed={activeTab === tab.id}
                className={cn(
                  "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                  activeTab === tab.id
                    ? "bg-background shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {tab.label}
              </button>
            ))}
            <div className="ml-auto flex items-center gap-1.5 pr-1">
              <Button variant="outline" size="sm" onClick={() => download("csv")}>
                <Download aria-hidden /> CSV
              </Button>
              <Button variant="outline" size="sm" onClick={() => download("txt")}>
                TXT
              </Button>
              <Button variant="outline" size="sm" onClick={() => download("json")}>
                JSON
              </Button>
            </div>
          </div>

          {activeTab === "overview" ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {[
                { label: "Target IPs", value: progress.done || ptrRows.length },
                { label: "PTR records", value: ptrRows.filter((r) => r.status === "ok").length },
                { label: "Discovered domains", value: allDomains.length },
                { label: "Current associations", value: currentDomains.length },
                { label: "Historical", value: historicalDomains.length },
                { label: "Sources OK", value: okProviders.length },
              ].map((card) => (
                <div key={card.label} className="rounded-lg border bg-muted/30 px-3 py-2">
                  <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{card.label}</p>
                  <p className="font-mono text-xl font-semibold tabular-nums">{card.value}</p>
                </div>
              ))}
            </div>
          ) : null}

          {activeTab === "ptr" ? (
            <div className="overflow-hidden rounded-xl border">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b bg-muted/40 text-left text-muted-foreground">
                    <th className="px-4 py-2 font-medium">IP</th>
                    <th className="px-4 py-2 font-medium">PTR hostname</th>
                    <th className="px-4 py-2 font-medium">DNS status</th>
                  </tr>
                </thead>
                <tbody>
                  {ptrRows.map((row) => (
                    <tr key={row.ip} className="border-b last:border-0">
                      <td className="px-4 py-1.5 font-mono">{row.ip}</td>
                      <td className="px-4 py-1.5 font-mono">{row.ptrs.join(", ") || "—"}</td>
                      <td className={cn("px-4 py-1.5", STATUS_STYLE[row.status])}>{row.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          {activeTab === "domains" ? (
            <>
              <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-card p-3">
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search domain…"
                  className="h-8 max-w-56 text-xs"
                />
                <Select2
                  value={statusFilter}
                  onChange={setStatusFilter}
                  options={["all", "CURRENT", "HISTORICAL", "UNVERIFIED"]}
                  label="All statuses"
                />
                <Select2
                  value={sourceFilter}
                  onChange={setSourceFilter}
                  options={["all", ...allSources]}
                  label="All providers"
                />
                <span className="ml-auto text-xs text-muted-foreground">
                  {filteredDomains.length} domains
                </span>
              </div>
              <div className="overflow-hidden rounded-xl border">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b bg-muted/40 text-left text-muted-foreground">
                      <th className="px-4 py-2 font-medium">Domain</th>
                      <th className="px-4 py-2 font-medium">Resolves to</th>
                      <th className="px-4 py-2 font-medium">Sources</th>
                      <th className="px-4 py-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredDomains.slice(0, 500).map((d) => (
                      <tr key={d.domain} className="border-b last:border-0">
                        <td className="px-4 py-1.5 font-mono">{d.domain}</td>
                        <td className="px-4 py-1.5 font-mono">
                          {d.addresses.length > 0 ? d.addresses.join(", ") : "—"}
                        </td>
                        <td className="px-4 py-1.5 text-muted-foreground">{d.sources.join(", ")}</td>
                        <td className={cn("px-4 py-1.5", STATUS_STYLE[d.status])}>{d.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : null}

          {activeTab === "historical" ? (
            historicalDomains.length > 0 ? (
              <div className="overflow-hidden rounded-xl border">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b bg-muted/40 text-left text-muted-foreground">
                      <th className="px-4 py-2 font-medium">Domain</th>
                      <th className="px-4 py-2 font-medium">First seen</th>
                      <th className="px-4 py-2 font-medium">Last seen</th>
                      <th className="px-4 py-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {historicalDomains.map((d) => (
                      <tr key={d.domain} className="border-b last:border-0">
                        <td className="px-4 py-1.5 font-mono">{d.domain}</td>
                        <td className="px-4 py-1.5 text-muted-foreground">{d.firstSeen ?? "—"}</td>
                        <td className="px-4 py-1.5 text-muted-foreground">{d.lastSeen ?? "—"}</td>
                        <td className={cn("px-4 py-1.5", STATUS_STYLE[d.status])}>{d.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="rounded-lg border bg-muted/30 px-4 py-6 text-center text-sm text-muted-foreground">
                No historical associations yet — passive-DNS providers with
                first/last-seen data (DNSDB, SecurityTrails) will populate this
                tab when their keys are configured.
              </p>
            )
          ) : null}

          {activeTab === "providers" ? (
            <div className="overflow-hidden rounded-xl border">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b bg-muted/40 text-left text-muted-foreground">
                    <th className="px-4 py-2 font-medium">Provider</th>
                    <th className="px-4 py-2 font-medium">Kind</th>
                    <th className="px-4 py-2 font-medium">Status</th>
                    <th className="px-4 py-2 font-medium">Results</th>
                    <th className="px-4 py-2 font-medium">Time</th>
                    <th className="px-4 py-2 font-medium">Note</th>
                  </tr>
                </thead>
                <tbody>
                  {intel.flatMap((report) =>
                    report.providerStatus.map((p) => (
                      <tr
                        key={`${report.ip}-${p.id}`}
                        className="border-b last:border-0"
                      >
                        <td className="px-4 py-1.5 font-medium">{p.label}</td>
                        <td className="px-4 py-1.5 text-muted-foreground">{p.kind}</td>
                        <td className={cn("px-4 py-1.5", STATUS_STYLE[p.status] ?? "")}>{p.status}</td>
                        <td className="px-4 py-1.5 tabular-nums">{p.resultCount}</td>
                        <td className="px-4 py-1.5 tabular-nums text-muted-foreground">
                          {p.ms.toFixed(0)} ms
                        </td>
                        <td
                          className="max-w-72 truncate px-4 py-1.5 text-muted-foreground"
                          title={p.error ?? ""}
                        >
                          {p.error ?? "—"}
                        </td>
                      </tr>
                    )),
                  )}
                </tbody>
              </table>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

function Select2({
  value,
  onChange,
  options,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  options: string[];
  label: string;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <Label className="text-[10px] text-muted-foreground">{label}</Label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-8 rounded-lg border bg-background px-2 text-xs"
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </div>
  );
}
