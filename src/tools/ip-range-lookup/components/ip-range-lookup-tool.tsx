"use client";

import * as React from "react";
import { Download, Info, Play, Square } from "lucide-react";
import { toast } from "sonner";
import {
  CHUNK_PREFIXES,
  DEFAULT_CHUNK_PREFIX,
  MAX_PUBLIC_CHUNKS,
  countryName,
  parseInput,
  splitIntoChunks,
  toCsv,
  type LookupRow,
} from "../engine/ip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

const BATCH_SIZE = 16;
const NUMBER_FORMAT = new Intl.NumberFormat("en-US");

function formatCount(value: number): string {
  return NUMBER_FORMAT.format(value);
}

function hostnameOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

interface LookupResponse {
  results?: LookupRow[];
  error?: string;
}

export default function IpRangeLookupTool() {
  const [input, setInput] = React.useState("");
  const [chunkPrefix, setChunkPrefix] = React.useState(String(DEFAULT_CHUNK_PREFIX));
  const [maxChunks, setMaxChunks] = React.useState(String(MAX_PUBLIC_CHUNKS));
  const [running, setRunning] = React.useState(false);
  const [cancelled, setCancelled] = React.useState(false);
  const [progress, setProgress] = React.useState({ done: 0, total: 0 });
  const [rows, setRows] = React.useState<LookupRow[]>([]);
  const [errors, setErrors] = React.useState<{ raw: string; reason: string }[]>([]);
  const [filterText, setFilterText] = React.useState("");
  const [filterCountry, setFilterCountry] = React.useState("all");
  const [filterAsn, setFilterAsn] = React.useState("all");
  const [announce, setAnnounce] = React.useState("");

  const parsed = React.useMemo(() => parseInput(input), [input]);
  const breakdown = React.useMemo(() => {
    if (parsed.valid.length === 0) return null;
    return splitIntoChunks(
      parsed.valid,
      Number(chunkPrefix),
      Number(maxChunks) || MAX_PUBLIC_CHUNKS,
    );
  }, [parsed.valid, chunkPrefix, maxChunks]);

  // Parse errors from input text (token-level), excluding server round-trips.
  React.useEffect(() => {
    const timer = setTimeout(() => {
      if (!input.trim()) {
        setErrors([]);
        return;
      }
      setErrors(parseInput(input).invalid);
    }, 250);
    return () => clearTimeout(timer);
  }, [input]);

  const stop = React.useRef(false);
  const activeController = React.useRef<AbortController | null>(null);

  React.useEffect(
    () => () => {
      stop.current = true;
      activeController.current?.abort();
    },
    [],
  );

  function stopLookup() {
    stop.current = true;
    setCancelled(true);
    activeController.current?.abort();
  }

  async function lookup() {
    if (!breakdown || running) return;
    const chunks = breakdown.chunks;
    setRunning(true);
    setCancelled(false);
    stop.current = false;
    setRows([]);
    setProgress({ done: 0, total: chunks.length });
    setAnnounce(`Looking up ${formatCount(chunks.length)} subnets`);
    const collected: LookupRow[] = [];

    try {
      for (let i = 0; i < chunks.length; i += BATCH_SIZE) {
        if (stop.current) break;
        const batch = chunks.slice(i, i + BATCH_SIZE);
        const controller = new AbortController();
        activeController.current = controller;
        const res = await fetch("/api/tools/ip-range-lookup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prefixes: batch }),
          signal: controller.signal,
        });
        const data = (await res.json()) as LookupResponse;
        if (!res.ok || !data.results) {
          throw new Error(data.error ?? `Lookup failed (${res.status})`);
        }
        collected.push(...data.results);
        setRows([...collected]);
        setProgress({ done: collected.length, total: chunks.length });
      }
      if (stop.current) {
        toast.warning(
          `Stopped at ${formatCount(collected.length)} of ${formatCount(chunks.length)} subnets`,
        );
        setAnnounce(
          `Lookup stopped at ${formatCount(collected.length)} of ${formatCount(chunks.length)} subnets`,
        );
      } else {
        toast.success(`Resolved ${formatCount(collected.length)} subnets`);
        setAnnounce(
          `Lookup finished: ${formatCount(collected.length)} subnets resolved`,
        );
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError" && stop.current) {
        toast.warning(
          `Stopped at ${formatCount(collected.length)} of ${formatCount(chunks.length)} subnets`,
        );
        setAnnounce(
          `Lookup stopped at ${formatCount(collected.length)} of ${formatCount(chunks.length)} subnets`,
        );
      } else {
        const message = err instanceof Error ? err.message : String(err);
        toast.error(message);
        setAnnounce(`Lookup failed: ${message}`);
      }
    } finally {
      activeController.current = null;
      setRunning(false);
    }
  }

  const countries = React.useMemo(
    () => [...new Set(rows.map((r) => r.country).filter(Boolean))].sort(),
    [rows],
  );
  const asns = React.useMemo(
    () =>
      [...new Set(rows.filter((r) => r.asn !== null).map((r) => String(r.asn)))].sort(
        (a, b) => Number(a) - Number(b),
      ),
    [rows],
  );

  const visible = React.useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return rows.filter((row) => {
      if (filterCountry !== "all" && row.country !== filterCountry) return false;
      if (filterAsn !== "all" && String(row.asn) !== filterAsn) return false;
      if (!q) return true;
      return (
        row.prefix.toLowerCase().includes(q) ||
        row.holder.toLowerCase().includes(q) ||
        (row.asn !== null && `as${row.asn}`.includes(q))
      );
    });
  }, [rows, filterText, filterCountry, filterAsn]);

  const summary = React.useMemo(() => {
    const map = new Map<
      string,
      { asn: number | null; holder: string; countries: Set<string>; count: number }
    >();
    for (const row of visible) {
      const key = row.asn === null ? "unannounced" : `AS${row.asn}`;
      const entry = map.get(key) ?? {
        asn: row.asn,
        holder: row.holder || (row.asn === null ? "Unannounced" : ""),
        countries: new Set<string>(),
        count: 0,
      };
      if (row.country) entry.countries.add(row.country);
      entry.count += 1;
      map.set(key, entry);
    }
    return [...map.entries()].sort((a, b) => b[1].count - a[1].count);
  }, [visible]);

  const downloadCsv = () => {
    const csv = toCsv(visible);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "ip-range-lookup.csv";
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${visible.length} rows`);
  };

  const displayRows = visible.slice(0, 500);

  return (
    <div className="space-y-4">
      <div aria-live="polite" className="sr-only">{announce}</div>

      <p className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
        Lookup data comes from RIPEstat (free, authoritative). Pressing Lookup
        sends the prefixes you entered through this site&apos;s server to
        RIPEstat — results are cached for 6 hours. Everything else runs in
        your browser.
      </p>

      {/* Input */}
      <div className="rounded-xl border bg-card">
        <div className="flex items-center justify-between border-b px-3 py-2">
          <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Input · IPs / CIDRs / ranges
          </span>
          <span className="text-xs text-muted-foreground">
            {parsed.valid.length} valid · {errors.length} invalid
          </span>
        </div>
        <Textarea
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder={"One per line (or separated by commas):\n66.172.34.62\n66.172.34.0/24\n45.12.0.0-45.12.255.255"}
          className="h-32 resize-none border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
          spellCheck={false}
        />
        <div className="flex flex-wrap items-end gap-x-4 gap-y-3 border-t p-3">
          <div className="space-y-1.5">
            <Label htmlFor="chunk" className="text-xs text-muted-foreground">Chunk size</Label>
            <Select value={chunkPrefix} onValueChange={setChunkPrefix}>
              <SelectTrigger id="chunk" size="sm" className="min-w-24">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CHUNK_PREFIXES.map((prefix) => (
                  <SelectItem key={prefix} value={String(prefix)}>/{prefix}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="maxchunks" className="text-xs text-muted-foreground">
              Max chunks (1–{MAX_PUBLIC_CHUNKS})
            </Label>
            <Input
              id="maxchunks"
              type="number"
              min={1}
              max={MAX_PUBLIC_CHUNKS}
              value={maxChunks}
              onChange={(event) => {
                const digits = event.target.value.replace(/[^0-9]/g, "");
                if (!digits) {
                  setMaxChunks("");
                  return;
                }
                setMaxChunks(String(Math.min(MAX_PUBLIC_CHUNKS, Math.max(1, Number(digits)))));
              }}
              onBlur={() => {
                if (!maxChunks) setMaxChunks(String(MAX_PUBLIC_CHUNKS));
              }}
              className="h-8 w-24 font-mono text-xs"
              inputMode="numeric"
            />
          </div>
          {running ? (
            <Button variant="destructive" size="sm" onClick={stopLookup}>
              <Square aria-hidden /> Stop
            </Button>
          ) : (
            <Button size="sm" onClick={lookup} disabled={!breakdown || breakdown.chunks.length === 0} className="ml-auto">
              <Play aria-hidden /> Lookup {breakdown ? `(${breakdown.chunks.length})` : ""}
            </Button>
          )}
        </div>
        {errors.length > 0 ? (
          <div className="border-t px-3 py-2 text-xs text-destructive">
            {errors.slice(0, 5).map((e) => (
              <p key={e.raw}>“{e.raw}” — {e.reason}</p>
            ))}
            {errors.length > 5 ? <p>…and {errors.length - 5} more</p> : null}
          </div>
        ) : null}
      </div>

      {/* Breakdown + progress */}
      {breakdown ? (
        <div className="rounded-lg border bg-muted/30 px-4 py-3 text-xs">
          <p className="font-medium">Subnet breakdown</p>
          <p className="mt-1 text-muted-foreground">
            {parsed.valid.length} input block{parsed.valid.length === 1 ? "" : "s"} →{" "}
            {formatCount(breakdown.selected)} of {formatCount(breakdown.theoreticalTotal)}{" "}
            /{chunkPrefix} chunks selected
            {breakdown.omitted > 0
              ? `; ${formatCount(breakdown.omitted)} omitted by the ${formatCount(Number(maxChunks) || MAX_PUBLIC_CHUNKS)}-chunk limit`
              : ""}.
          </p>
          {progress.total > 0 ? (
            <div
              className="mt-2"
              role="progressbar"
              aria-label="IP range lookup progress"
              aria-valuemin={0}
              aria-valuemax={progress.total}
              aria-valuenow={progress.done}
              aria-valuetext={`${formatCount(progress.done)} of ${formatCount(progress.total)} resolved`}
            >
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full bg-primary transition-all"
                  style={{ width: `${(progress.done / progress.total) * 100}%` }}
                />
              </div>
              <p className="mt-1 text-muted-foreground">
                {formatCount(progress.done)} of {formatCount(progress.total)} resolved
                {cancelled && running ? " (stopping)" : cancelled ? " (stopped)" : ""}
              </p>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Filters */}
      {rows.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-card p-3">
          <Input
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Filter by prefix / holder / ASN…"
            className="h-8 max-w-64 text-xs"
          />
          <Select value={filterCountry} onValueChange={setFilterCountry}>
            <SelectTrigger size="sm" className="min-w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All countries</SelectItem>
              {countries.map((c) => (
                <SelectItem key={c} value={c}>{c} {countryName(c)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={filterAsn} onValueChange={setFilterAsn}>
            <SelectTrigger size="sm" className="min-w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All ASNs</SelectItem>
              {asns.map((a) => (
                <SelectItem key={a} value={a}>AS{a}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" onClick={downloadCsv}>
            <Download aria-hidden /> Export CSV ({visible.length})
          </Button>
          <span className="ml-auto text-xs text-muted-foreground">
            Showing {displayRows.length} of {visible.length} subnets
          </span>
        </div>
      ) : null}

      {/* ASN summary */}
      {summary.length > 0 ? (
        <div className="overflow-x-auto rounded-xl border">
          <p className="sticky left-0 border-b bg-muted/40 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            ASN summary ({summary.length})
          </p>
          <table className="min-w-[640px] w-full text-xs">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="px-4 py-2 font-medium">ASN</th>
                <th className="px-4 py-2 font-medium">Holder</th>
                <th className="px-4 py-2 font-medium">Countries</th>
                <th className="px-4 py-2 font-medium">Subnets</th>
              </tr>
            </thead>
            <tbody>
              {summary.map(([key, entry]) => (
                <tr key={key} className="border-b last:border-0">
                  <td className="px-4 py-2 font-mono">
                    {entry.asn === null ? "—" : (
                      <a
                        href={`https://bgp.tools/as/${entry.asn}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-blue-600 hover:underline dark:text-blue-400"
                      >
                        AS{entry.asn}
                      </a>
                    )}
                  </td>
                  <td className="px-4 py-2">{entry.holder || "—"}</td>
                  <td className="px-4 py-2">
                    {[...entry.countries].map((c) => c).join(", ") || "—"}
                  </td>
                  <td className="px-4 py-2 tabular-nums">{entry.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {/* Detail table */}
      {visible.length > 0 ? (
        <div className="overflow-x-auto rounded-xl border">
          <table className="min-w-[880px] w-full text-xs">
            <thead>
              <tr className="border-b bg-muted/40 text-left text-muted-foreground">
                <th className="px-4 py-2 font-medium">IP range</th>
                <th className="px-4 py-2 font-medium">Country</th>
                <th className="px-4 py-2 font-medium">ASN</th>
                <th className="px-4 py-2 font-medium">Holder</th>
                <th className="px-4 py-2 font-medium">Website</th>
                <th className="px-4 py-2 font-medium">Links</th>
              </tr>
            </thead>
            <tbody>
              {displayRows.map((row) => (
                <tr key={row.prefix} className="border-b last:border-0">
                  <td className="px-4 py-2 font-mono">{row.prefix}</td>
                  <td className="px-4 py-2">
                    {row.country
                      ? `${row.country} ${countryName(row.country)}`
                      : "—"}
                  </td>
                  <td className="px-4 py-2 font-mono">
                    {row.asn === null ? "—" : `AS${row.asn}`}
                  </td>
                  <td className="px-4 py-2">{row.holder || "—"}</td>
                  <td className="px-4 py-2">
                    {row.website ? (
                      <a
                        href={row.website}
                        target="_blank"
                        rel="noreferrer"
                        className="text-blue-600 hover:underline dark:text-blue-400"
                      >
                        {hostnameOf(row.website)}
                      </a>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-4 py-2">
                    {/* bgp.tools only knows announced prefixes — for unannounced
                        space, the bare IP resolves to the covering parent. */}
                    <a
                      href={`https://bgp.tools/prefix/${row.announced ? row.prefix : row.prefix.split("/")[0]}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-blue-600 hover:underline dark:text-blue-400"
                    >
                      bgp.tools
                    </a>
                    {" · "}
                    <a
                      href={`https://stat.ripe.net/${row.prefix}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-blue-600 hover:underline dark:text-blue-400"
                    >
                      RIPEstat
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
