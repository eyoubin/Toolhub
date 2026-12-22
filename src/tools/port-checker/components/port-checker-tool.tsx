"use client";

import * as React from "react";
import {
  Download,
  Play,
  ShieldAlert,
  Square,
} from "lucide-react";
import { toast } from "sonner";
import {
  parsePortSpec,
  toPortCsv,
  type PortScanRow,
} from "../engine/ports";
import { expandIps } from "../../rdns-checker/engine/ips";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "cn";

interface ScanResponse {
  results?: PortScanRow[];
  error?: string;
}

const BATCH_SIZE = 250;
const MAX_IPS = 512;

const PORT_PRESETS: { label: string; spec: string }[] = [
  { label: "Web", spec: "80, 443, 8080, 8443" },
  { label: "Mail", spec: "25, 110, 143, 465, 587, 993, 995" },
  { label: "Infra", spec: "21, 22, 23, 53, 123" },
  { label: "Databases", spec: "1433, 3306, 5432, 6379, 27017" },
  { label: "Remote", spec: "1723, 3389, 5900" },
];

const STATUS_LABEL: Record<PortScanRow["status"], string> = {
  open: "open",
  closed: "closed",
  timeout: "no answer",
};

const STATUS_STYLE: Record<PortScanRow["status"], string> = {
  open: "text-emerald-600 dark:text-emerald-400 font-semibold",
  closed: "text-muted-foreground",
  timeout: "text-amber-600 dark:text-amber-400",
};

export default function PortCheckerTool() {
  const [input, setInput] = React.useState("");
  const [portSpec, setPortSpec] = React.useState("22, 80, 443, 1234, 8181");
  const [timeoutMs, setTimeoutMs] = React.useState("3000");
  const [openOnly, setOpenOnly] = React.useState(false);
  const [running, setRunning] = React.useState(false);
  const [stopFlag, setStopFlag] = React.useState(false);
  const [progress, setProgress] = React.useState({ done: 0, total: 0 });
  const [rows, setRows] = React.useState<PortScanRow[]>([]);
  const [announce, setAnnounce] = React.useState("");

  const stop = React.useRef(false);

  const parsed = React.useMemo(() => {
    if (!input.trim() || !portSpec.trim()) return null;
    const ipResult = expandIps(input, MAX_IPS);
    const portResult = parsePortSpec(portSpec, 200);
    return {
      ips: ipResult.ips,
      ipInvalid: ipResult.invalid,
      ipTruncated: ipResult.truncated,
      ports: portResult.ports,
      portInvalid: portResult.invalid,
      portTruncated: portResult.truncated,
    };
  }, [input, portSpec]);

  const totalCombos = parsed
    ? parsed.ips.length * parsed.ports.length
    : 0;

  const openRows = rows.filter((r) => r.status === "open");
  const visibleRows = openOnly ? openRows : rows;

  async function scan() {
    if (!parsed || running) return;
    const { ips, ports } = parsed;
    if (ips.length === 0 || ports.length === 0) {
      toast.error("Nothing to scan — check IP and port inputs");
      return;
    }
    const combos: { ip: string; port: number }[] = [];
    for (const ip of ips) {
      for (const port of ports) combos.push({ ip, port });
    }

    stop.current = false;
    setStopFlag(false);
    setRunning(true);
    setRows([]);
    setProgress({ done: 0, total: combos.length });
    setAnnounce(`Scanning ${combos.length} ip:port pairs`);

    const collected: PortScanRow[] = [];
    const timeout = Number(timeoutMs) || 2000;

    try {
      for (let i = 0; i < combos.length; i += BATCH_SIZE) {
        if (stop.current) break;
        const batch = combos.slice(i, i + BATCH_SIZE);
        const res = await fetch("/api/tools/port-checker", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ combos: batch, timeoutMs: timeout }),
        });
        const data = (await res.json()) as ScanResponse;
        if (!res.ok || !data.results) {
          throw new Error(data.error ?? `Scan failed (${res.status})`);
        }
        collected.push(...data.results);
        setRows([...collected]);
        setProgress({
          done: Math.min(i + BATCH_SIZE, combos.length),
          total: combos.length,
        });
      }
      const open = collected.filter((r) => r.status === "open").length;
      if (stop.current) {
        toast.warning(`Stopped at ${collected.length}/${combos.length} combos`);
        setAnnounce(`Stopped at ${collected.length} combos`);
      } else {
        toast.success(`${open} open port${open === 1 ? "" : "s"} found`);
        setAnnounce(`Scan finished: ${open} open of ${collected.length} checked`);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      toast.error(message);
      setAnnounce(`Failed: ${message}`);
    } finally {
      setRunning(false);
    }
  }

  function download() {
    const blob = new Blob([toPortCsv(visibleRows)], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "port-scan.csv";
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${visibleRows.length} rows`);
  }

  const openCount = rows.filter((r) => r.status === "open").length;
  const closedCount = rows.filter((r) => r.status === "closed").length;
  const timeoutCount = rows.length - openCount - closedCount;

  return (
    <div className="space-y-4">
      <div aria-live="polite" className="sr-only">{announce}</div>

      <p className="flex items-start gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          TCP connect scan from this site&apos;s server — each checked port is a
          real socket connection. Only public IPv4 addresses are scanned
          (private/internal networks are refused). Scan only IPs you have
          permission to test. Note: &quot;no answer&quot; means a firewall dropped the
          probe (filtered), not that the port is closed — mail servers are
          often filtered, and some ISPs/providers block outbound port 25
          entirely.
        </span>
      </p>

      {/* Inputs */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border bg-card">
          <div className="flex items-center justify-between border-b px-3 py-2">
            <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Input · IPs / CIDRs / ranges
            </span>
            <span className="text-xs text-muted-foreground">
              {parsed ? `${parsed.ips.length} IPs` : "—"}
              {parsed?.ipTruncated ? " (capped)" : ""}
            </span>
          </div>
          <Textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={"One per line:\n82.22.174.119\n66.172.34.0/24\n45.12.0.5-45.12.0.20"}
            className="h-32 resize-none border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
            spellCheck={false}
          />
          {parsed && parsed.ipInvalid.length > 0 ? (
            <div className="border-t px-3 py-2 text-xs text-destructive">
              {parsed.ipInvalid.slice(0, 5).map((e) => (
                <p key={e.raw}>“{e.raw}” — {e.reason}</p>
              ))}
              {parsed.ipInvalid.length > 5 ? (
                <p>…and {parsed.ipInvalid.length - 5} more</p>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="rounded-xl border bg-card">
          <div className="flex items-center justify-between border-b px-3 py-2">
            <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Ports
            </span>
            <span className="text-xs text-muted-foreground">
              {parsed ? `${parsed.ports.length} ports` : "—"}
              {parsed?.portTruncated ? " (capped at 200)" : ""}
            </span>
          </div>
          <div className="space-y-3 p-3">
            <div className="space-y-1.5">
              <Label htmlFor="ports" className="text-xs text-muted-foreground">
                Ports or ranges (e.g. 22, 80, 8000-8100)
              </Label>
              <Input
                id="ports"
                value={portSpec}
                onChange={(event) => setPortSpec(event.target.value)}
                className="h-8 font-mono text-xs"
                inputMode="numeric"
              />
              <div className="flex flex-wrap gap-1">
                {PORT_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setPortSpec(preset.spec)}
                    className="rounded-full border px-2 py-0.5 text-[10px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="timeout" className="text-xs text-muted-foreground">
                  Timeout (ms)
                </Label>
                <Input
                  id="timeout"
                  value={timeoutMs}
                  onChange={(e) => setTimeoutMs(e.target.value.replace(/[^0-9]/g, ""))}
                  className="h-8 w-24 font-mono text-xs"
                  inputMode="numeric"
                />
              </div>
              <p className="pb-1.5 text-xs text-muted-foreground">
                {totalCombos > 0
                  ? `${totalCombos.toLocaleString("en-US")} ip:port pairs to check`
                  : "add IPs and ports"}
                {parsed?.portInvalid.length ? (
                  <span className="text-destructive">
                    {" "}· {parsed.portInvalid.length} invalid port token(s)
                  </span>
                ) : null}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Scan controls */}
      <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-card p-3">
        {running ? (
          <Button variant="destructive" size="sm" onClick={() => { stop.current = true; setStopFlag(true); }}>
            <Square aria-hidden /> Stop
          </Button>
        ) : (
          <Button size="sm" onClick={scan} disabled={totalCombos === 0}>
            <Play aria-hidden /> Scan {totalCombos > 0 ? `(${totalCombos.toLocaleString("en-US")})` : ""}
          </Button>
        )}
        <div className="flex items-center gap-2">
          <Label htmlFor="openonly" className="text-xs text-muted-foreground">
            Show open ports only
          </Label>
          <Input
            id="openonly"
            type="checkbox"
            checked={openOnly}
            onChange={(e) => setOpenOnly(e.target.checked)}
            className="size-4 accent-primary"
          />
        </div>
        {progress.total > 0 ? (
          <div className="ml-auto w-64">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full bg-primary transition-all"
                style={{ width: `${(progress.done / progress.total) * 100}%` }}
              />
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {progress.done}/{progress.total} checked{stopFlag ? " (stopping)" : ""}
            </p>
          </div>
        ) : null}
      </div>

      {/* Results */}
      {rows.length > 0 ? (
        <div className="rounded-xl border">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/40 px-4 py-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Results —{" "}
              <span className="text-emerald-600 dark:text-emerald-400">{openCount} open</span>
              {" · "}
              <span>{closedCount} closed</span>
              {" · "}
              <span className="text-amber-600 dark:text-amber-400">{timeoutCount} timeout</span>
            </span>
            <Button variant="outline" size="sm" onClick={download}>
              <Download aria-hidden /> Export CSV
            </Button>
          </div>
          <div className="max-h-[520px] overflow-auto">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-background">
                <tr className="border-b text-left text-muted-foreground">
                  <th className="px-4 py-2 font-medium">IP</th>
                  <th className="px-4 py-2 font-medium">Port</th>
                  <th className="px-4 py-2 font-medium">Service</th>
                  <th className="px-4 py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((row) => (
                  <tr
                    key={`${row.ip}:${row.port}`}
                    className={cn(
                      "border-b last:border-0",
                      row.status === "open" && "bg-emerald-500/5",
                    )}
                  >
                    <td className="px-4 py-1.5 font-mono">{row.ip}</td>
                    <td className="px-4 py-1.5 font-mono">{row.port}</td>
                    <td className="px-4 py-1.5 text-muted-foreground">
                      {row.service || "—"}
                    </td>
                    <td className={cn("px-4 py-1.5", STATUS_STYLE[row.status])}>
                      <span title={row.status === "timeout" ? "No answer — port is filtered by a firewall, or the host is down" : undefined}>
                        {STATUS_LABEL[row.status]}
                      </span>
                    </td>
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
