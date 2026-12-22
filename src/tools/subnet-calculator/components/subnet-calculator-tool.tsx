"use client";

import * as React from "react";
import { Network } from "lucide-react";
import { describeSubnet, splitSubnet } from "../engine/subnet";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CopyButton } from "@/components/shared/copy-button";
import { PresetBar } from "@/components/tools/preset-bar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const EXAMPLES = ["192.168.1.10/24", "10.0.0.0/8", "172.16.5.4/20", "203.0.113.7/31"];

export default function SubnetCalculatorTool() {
  const [input, setInput] = React.useState("192.168.1.0/24");
  const [splitTo, setSplitTo] = React.useState<string>("26");

  const info = React.useMemo(() => (input.trim() ? describeSubnet(input) : null), [input]);
  const split = React.useMemo(() => {
    if (!info) return null;
    return splitSubnet(info.cidr, Number(splitTo));
  }, [info, splitTo]);

  const summary: [string, string][] = info
    ? [
        ["Network", info.network],
        ["Broadcast", info.broadcast],
        ["Netmask", info.netmask],
        ["Wildcard", info.wildcard],
        ["First host", info.firstHost],
        ["Last host", info.lastHost],
        ["Usable hosts", info.usableHosts.toLocaleString("en-US")],
        ["Total addresses", info.totalAddresses.toLocaleString("en-US")],
        ["Class", info.ipClass],
        ["Address type", info.isPrivate ? "Private / reserved" : "Public"],
      ]
    : [];

  const splitOptions = info
    ? Array.from({ length: 32 - info.prefix }, (_, i) => info.prefix + 1 + i).filter((p) => p <= 32)
    : [];

  const summaryText = info
    ? summary.map(([label, value]) => `${label}: ${value}`).join("\n")
    : "";

  return (
    <div className="space-y-4">
      <p className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        IPv4 subnet math runs entirely in your browser.
      </p>

      <div className="space-y-3 rounded-lg border bg-card p-3">
        <div className="space-y-1.5">
          <Label htmlFor="sc-input" className="text-xs text-muted-foreground">
            Address and prefix, e.g. 192.168.1.10/24
          </Label>
          <Input
            id="sc-input"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="192.168.1.0/24"
            className="font-mono"
            spellCheck={false}
            aria-invalid={input.trim() !== "" && !info}
          />
          {input.trim() && !info ? (
            <p role="alert" className="text-xs text-destructive">
              Enter an IPv4 address with an optional prefix from 0 to 32.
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

      <PresetBar
        toolSlug="subnet-calculator"
        onCapture={() => ({ input, splitTo })}
        onApply={(data) => {
          const d = (data ?? {}) as Record<string, unknown>;
          if (typeof d.input === "string") setInput(d.input);
          if (typeof d.splitTo === "string" || typeof d.splitTo === "number") setSplitTo(String(d.splitTo));
        }}
        storageDetail="Saved fields: address with prefix and the split prefix."
      />

      {info ? (
        <>
          <div className="flex items-center justify-between">
            <p className="font-mono text-sm">
              {info.cidr} <span className="text-muted-foreground">· /{info.prefix}</span>
            </p>
            <CopyButton text={summaryText} />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {summary.map(([label, value]) => (
              <div key={label} className="rounded-lg border bg-muted/30 px-3 py-2">
                <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</p>
                <p className="break-all font-mono text-xs">{value}</p>
              </div>
            ))}
          </div>

          <div className="space-y-3 rounded-xl border bg-card p-3">
            <div className="flex flex-wrap items-center gap-3">
              <Network className="size-4 text-muted-foreground" aria-hidden />
              <Label htmlFor="sc-split" className="text-xs">Split into subnets of</Label>
              <Select value={splitTo} onValueChange={setSplitTo}>
                <SelectTrigger id="sc-split" size="sm" className="min-w-28">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {splitOptions.map((p) => (
                    <SelectItem key={p} value={String(p)}>/{p}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {split && split.length >= 256 ? (
                <span className="text-[10px] text-muted-foreground">Showing the first 256 subnets</span>
              ) : null}
            </div>

            {split && split.length > 0 ? (
              <div className="max-h-80 overflow-auto rounded-lg border">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-muted text-left text-[10px] uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="px-3 py-1.5">Network</th>
                      <th className="px-3 py-1.5">First host</th>
                      <th className="px-3 py-1.5">Last host</th>
                      <th className="px-3 py-1.5">Broadcast</th>
                    </tr>
                  </thead>
                  <tbody>
                    {split.map((row) => (
                      <tr key={row.network} className="border-t font-mono">
                        <td className="px-3 py-1">{row.network}</td>
                        <td className="px-3 py-1">{row.firstHost}</td>
                        <td className="px-3 py-1">{row.lastHost}</td>
                        <td className="px-3 py-1">{row.broadcast}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">Pick a longer prefix than /{info.prefix} to split.</p>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
