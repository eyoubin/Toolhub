"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, ExternalLink, Plus, ShieldCheck, Trash2 } from "lucide-react";
import {
  buildSpfRecord,
  SPF_MECHANISM_TYPES,
  type SpfMechanismType,
  type SpfQualifier,
} from "../engine/build";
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
import { CopyButton } from "@/components/shared/copy-button";
import { cn } from "cn";

interface MechanismRow {
  id: number;
  type: SpfMechanismType;
  value: string;
}

const TYPE_HINTS: Record<SpfMechanismType, string> = {
  ip4: "192.0.2.10 or 198.51.100.0/24",
  ip6: "2001:db8::1 or 2001:db8::/32",
  include: "_spf.provider.com",
  a: "empty = this domain, or host.example.com/24",
  mx: "empty = this domain, or mail.example.com/26",
  exists: "spool.example.com",
  ptr: "empty = this domain, or host.example.com",
};

export default function SpfRecordBuilderTool() {
  const [rows, setRows] = React.useState<MechanismRow[]>([]);
  const [qualifier, setQualifier] = React.useState<SpfQualifier>("~");
  const [redirect, setRedirect] = React.useState("");
  const nextId = React.useRef(1);

  const result = React.useMemo(
    () =>
      buildSpfRecord({
        mechanisms: rows.map(({ type, value }) => ({ type, value })),
        allQualifier: qualifier,
        redirect: redirect.trim() === "" ? undefined : redirect.trim(),
      }),
    [rows, qualifier, redirect],
  );

  function addRow(type: SpfMechanismType = "ip4") {
    setRows((current) => [...current, { id: nextId.current++, type, value: "" }]);
  }
  function updateRow(id: number, patch: Partial<MechanismRow>) {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  }
  function removeRow(id: number) {
    setRows((current) => current.filter((row) => row.id !== id));
  }
  function moveRow(id: number, direction: -1 | 1) {
    setRows((current) => {
      const index = current.findIndex((row) => row.id === id);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= current.length) return current;
      const next = [...current];
      const [moved] = next.splice(index, 1);
      if (moved) next.splice(target, 0, moved);
      return next;
    });
  }

  const hasInput = rows.length > 0 || redirect.trim() !== "";

  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
        Your SPF draft is built locally in your browser — nothing is sent or looked up. The
        lookup counter below reads the draft text only; it never queries DNS. Checking that
        includes actually resolve is the job of the{" "}
        <Link
          href="/tools/email-dns-analyzer"
          className="inline-flex items-center gap-0.5 font-medium underline underline-offset-2"
        >
          Email DNS Analyzer
          <ExternalLink className="size-3" aria-hidden />
        </Link>
        .
      </p>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Editor column */}
        <div className="space-y-3">
          <div className="rounded-xl border bg-card">
            <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
              <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Mechanisms ({rows.length})
              </span>
              <Button variant="outline" size="sm" onClick={() => addRow()}>
                <Plus aria-hidden /> Add mechanism
              </Button>
            </div>
            {rows.length === 0 ? (
              <p className="px-3 py-6 text-center text-xs text-muted-foreground">
                No mechanisms yet — add an ip4, include, or mx row to start drafting.
              </p>
            ) : (
              <ol className="divide-y">
                {rows.map((row, index) => (
                  <li key={row.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
                    <Select
                      value={row.type}
                      onValueChange={(value) => updateRow(row.id, { type: value as SpfMechanismType })}
                    >
                      <SelectTrigger size="sm" className="w-28 font-mono text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {SPF_MECHANISM_TYPES.map((type) => (
                          <SelectItem key={type} value={type} className="font-mono text-xs">
                            {type}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Input
                      value={row.value}
                      onChange={(e) => updateRow(row.id, { value: e.target.value })}
                      placeholder={TYPE_HINTS[row.type]}
                      className="h-8 min-w-40 flex-1 font-mono text-xs"
                      spellCheck={false}
                      aria-label={`${row.type} mechanism value`}
                    />
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7"
                        onClick={() => moveRow(row.id, -1)}
                        disabled={index === 0}
                        aria-label="Move mechanism up"
                      >
                        <ArrowUp aria-hidden />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7"
                        onClick={() => moveRow(row.id, 1)}
                        disabled={index === rows.length - 1}
                        aria-label="Move mechanism down"
                      >
                        <ArrowDown aria-hidden />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7 text-destructive"
                        onClick={() => removeRow(row.id)}
                        aria-label="Remove mechanism"
                      >
                        <Trash2 aria-hidden />
                      </Button>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>

          <div className="flex flex-wrap items-end gap-x-4 gap-y-3 rounded-lg border bg-card p-3">
            <div className="space-y-1.5">
              <Label htmlFor="spf-qualifier" className="text-xs text-muted-foreground">
                Final all qualifier
              </Label>
              <Select value={qualifier} onValueChange={(value) => setQualifier(value as SpfQualifier)}>
                <SelectTrigger id="spf-qualifier" size="sm" className="w-40 font-mono text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="~" className="font-mono text-xs">~all (softfail — default)</SelectItem>
                  <SelectItem value="-" className="font-mono text-xs">-all (hard fail)</SelectItem>
                  <SelectItem value="+" className="font-mono text-xs">+all (pass — risky)</SelectItem>
                  <SelectItem value="?" className="font-mono text-xs">?all (neutral)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="spf-redirect" className="text-xs text-muted-foreground">
                redirect (optional)
              </Label>
              <Input
                id="spf-redirect"
                value={redirect}
                onChange={(e) => setRedirect(e.target.value)}
                placeholder="spf.other-domain.com"
                className="h-8 w-52 font-mono text-xs"
                spellCheck={false}
              />
            </div>
            {hasInput ? (
              <Button
                variant="outline"
                size="sm"
                className="ml-auto"
                onClick={() => {
                  setRows([]);
                  setRedirect("");
                  setQualifier("~");
                }}
              >
                Clear draft
              </Button>
            ) : null}
          </div>
        </div>

        {/* Output column */}
        <div className="space-y-3">
          <div className="rounded-xl border bg-card">
            <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
              <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                SPF TXT record (draft)
              </span>
              <CopyButton text={result.record} label="Copy record" />
            </div>
            {result.record ? (
              <pre className="overflow-x-auto px-3 py-3 font-mono text-xs leading-relaxed break-all whitespace-pre-wrap">
                {result.record}
              </pre>
            ) : (
              <p className="px-3 py-6 text-center text-xs text-muted-foreground">
                The record appears here as you add mechanisms.
              </p>
            )}
          </div>

          <div
            className={cn(
              "rounded-xl border p-3",
              result.overBudget
                ? "border-destructive/40 bg-destructive/10"
                : "border bg-card",
            )}
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium">
                Static lookup budget — count of the draft text, not a live DNS check
              </span>
              <span className="font-mono font-semibold">
                {result.lookupCount} of {result.lookupLimit} lookups
              </span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
              <div
                className={cn(
                  "h-full rounded-full transition-all",
                  result.overBudget ? "bg-destructive" : "bg-emerald-500",
                )}
                style={{ width: `${Math.min(100, (result.lookupCount / result.lookupLimit) * 100)}%` }}
                role="meter"
                aria-valuemin={0}
                aria-valuemax={result.lookupLimit}
                aria-valuenow={result.lookupCount}
                aria-label="DNS lookups used by the draft record"
              />
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
              Counts include, a, mx, exists, ptr, and redirect terms in the draft. ip4/ip6 are free.
            </p>
          </div>

          {result.errors.length > 0 ? (
            <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs leading-relaxed text-destructive">
              {result.errors.map((error) => (
                <p key={error}>{error}</p>
              ))}
            </div>
          ) : null}
          {result.warnings.length > 0 ? (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
              {result.warnings.map((warning) => (
                <p key={warning}>{warning}</p>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
