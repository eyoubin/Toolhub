"use client";

import * as React from "react";
import { Globe } from "lucide-react";
import {
  describePrefix,
  splitPrefix,
  groupDigits,
  MAX_LISTED_SUBNETS,
  MAX_SPLIT_DELTA,
  MAX_PREFIX,
  type PrefixInfo,
  type SplitOutcome,
} from "../engine/ipv6";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CopyButton } from "@/components/shared/copy-button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const EXAMPLES = [
  "2001:db8::/32",
  "2001:db8::1/64",
  "2001:db8::dead:beef/48",
  "2001:db8::/127",
  "::ffff:192.0.2.1",
];

function splitSummary(result: SplitOutcome, targetPrefix: number): string {
  const total = groupDigits(result.theoreticalTotal);
  const omitted = groupDigits(result.omitted);
  const head = `Showing ${result.selected.toLocaleString("en-US")} of ${total} /${targetPrefix} subnets`;
  return result.truncated
    ? `${head} (${omitted} omitted by the ${MAX_LISTED_SUBNETS}-subnet display cap)`
    : `${head} (nothing omitted)`;
}

function summaryRows(info: PrefixInfo): [string, string][] {
  const hostLabel =
    info.hostConvention === "single"
      ? "Host addresses (/128)"
      : info.hostConvention === "point-to-point"
        ? "Host addresses (/127 pair)"
        : "Host addresses (2^(128-n) - 2)";
  return [
    ["Prefix", `/${info.prefix}`],
    ["Network", info.network],
    ["First address", info.firstAddress],
    ["Last address", info.lastAddress],
    ["Compressed", info.compressed],
    ["Expanded", info.expanded],
    ["Total addresses", groupDigits(info.totalAddresses)],
    [hostLabel, groupDigits(info.hostAddresses)],
  ];
}

export default function Ipv6SubnetCalculatorTool() {
  const [input, setInput] = React.useState("2001:db8::/32");
  const [splitTo, setSplitTo] = React.useState<string>("34");

  const parsed = React.useMemo(
    () => (input.trim() ? describePrefix(input) : null),
    [input],
  );
  const info = parsed?.ok ? parsed.info : null;
  const error = parsed && !parsed.ok ? parsed.error : null;

  const splitOutcome = React.useMemo(() => {
    if (!info) return null;
    return splitPrefix(info.cidr, Number(splitTo));
  }, [info, splitTo]);
  const split = splitOutcome?.ok ? splitOutcome.result : null;
  const splitError = splitOutcome && !splitOutcome.ok ? splitOutcome.error : null;

  const splitOptions = info
    ? Array.from(
        { length: Math.min(MAX_PREFIX - info.prefix, MAX_SPLIT_DELTA) },
        (_, i) => info.prefix + 1 + i,
      )
    : [];

  const summaryText = info
    ? summaryRows(info)
        .map(([label, value]) => `${label}: ${value}`)
        .join("\n")
    : "";

  return (
    <div className="space-y-4">
      <p className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        All IPv6 math runs locally in your browser; addresses and prefixes are
        never sent to ToolHub or another provider.
      </p>

      <div className="space-y-3 rounded-lg border bg-card p-3">
        <div className="space-y-1.5">
          <Label htmlFor="ipv6sc-input" className="text-xs text-muted-foreground">
            IPv6 address and optional prefix, e.g. 2001:db8::1/64
          </Label>
          <Input
            id="ipv6sc-input"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="2001:db8::/32"
            className="font-mono"
            spellCheck={false}
            aria-invalid={input.trim() !== "" && !info}
          />
          {error ? (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {EXAMPLES.map((example) => (
            <button
              key={example}
              type="button"
              onClick={() => setInput(example)}
              className="rounded-full border px-2.5 py-1 font-mono text-[10px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              {example}
            </button>
          ))}
        </div>
      </div>

      {info ? (
        <>
          <div className="flex items-center justify-between gap-2">
            <p className="break-all font-mono text-sm">
              {info.cidr}{" "}
              <span className="text-muted-foreground">· /{info.prefix}</span>
            </p>
            <CopyButton text={summaryText} label="Copy summary" />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {summaryRows(info).map(([label, value]) => (
              <div key={label} className="rounded-lg border bg-muted/30 px-3 py-2">
                <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
                  {label}
                </p>
                <p className="break-all font-mono text-xs tabular-nums">{value}</p>
              </div>
            ))}
          </div>

          <p className="text-[11px] leading-relaxed text-muted-foreground">
            No gateway row is shown: IPv6 has no universal gateway convention
            (many deployments use ::1 or a link-local address on the segment).
          </p>

          <div className="space-y-3 rounded-xl border bg-card p-3">
            <div className="flex flex-wrap items-center gap-3">
              <Globe className="size-4 text-muted-foreground" aria-hidden />
              <Label htmlFor="ipv6sc-split" className="text-xs">
                Split into subnets of
              </Label>
              <Select value={splitTo} onValueChange={setSplitTo}>
                <SelectTrigger id="ipv6sc-split" size="sm" className="min-w-28">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {splitOptions.map((p) => (
                    <SelectItem key={p} value={String(p)}>
                      /{p}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {split && split.truncated ? (
                <span className="text-[10px] text-muted-foreground">
                  {splitSummary(split, Number(splitTo))}
                </span>
              ) : null}
            </div>

            {splitError ? (
              <p role="alert" className="text-xs text-destructive">
                {splitError}
              </p>
            ) : null}

            {split && split.rows.length > 0 ? (
              <>
                <p className="text-[11px] text-muted-foreground">
                  {splitSummary(split, Number(splitTo))}
                </p>
                <div className="overflow-x-auto rounded-lg border">
                  <table className="w-full min-w-[560px] text-xs">
                    <thead className="sticky top-0 bg-muted text-left text-[10px] uppercase tracking-wide text-muted-foreground">
                      <tr>
                        <th className="px-3 py-1.5">Subnet</th>
                        <th className="px-3 py-1.5">First address</th>
                        <th className="px-3 py-1.5">Last address</th>
                      </tr>
                    </thead>
                    <tbody>
                      {split.rows.map((row) => (
                        <tr key={row.subnet} className="border-t font-mono tabular-nums">
                          <td className="whitespace-nowrap px-3 py-1">{row.subnet}</td>
                          <td className="whitespace-nowrap px-3 py-1">{row.firstAddress}</td>
                          <td className="whitespace-nowrap px-3 py-1">{row.lastAddress}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <p className="text-xs text-muted-foreground">
                Pick a longer prefix than /{info.prefix} to split the block into
                child subnets.
              </p>
            )}
          </div>
        </>
      ) : (
        <p className="text-xs text-muted-foreground">
          Enter an IPv6 address above to see its network range, compressed and
          expanded forms, and subnet splits.
        </p>
      )}
    </div>
  );
}

