"use client";

import * as React from "react";
import { ListChecks, MailCheck } from "lucide-react";
import {
  buildDmarcRecord,
  DMARC_PRESETS,
  type DmarcAlignment,
  type DmarcPolicy,
} from "../engine/build";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CopyButton } from "@/components/shared/copy-button";
import { cn } from "cn";

const ROLLOUT_CHECKLIST: readonly string[] = [
  "Publish the monitor record (p=none) and confirm it resolves in DNS.",
  "Watch aggregate reports at your rua destination for 2-4 weeks and fix every legitimate source that shows up misaligned — this window is guidance, not a fixed schedule.",
  "Move to quarantine (start with pct=100; lower pct only if you need to sample enforcement).",
  "After quarantine stays quiet, switch to reject — keep sp= set if subdomains send mail you have not covered yet.",
];

function policyOptions(label: string): React.ReactNode {
  return (
    <>
      <SelectItem value="none">none</SelectItem>
      <SelectItem value="quarantine">quarantine</SelectItem>
      <SelectItem value="reject">reject</SelectItem>
      {label ? <SelectItem value="__none">{label}</SelectItem> : null}
    </>
  );
}

export default function DmarcPolicyGeneratorTool() {
  const [policy, setPolicy] = React.useState<DmarcPolicy>("none");
  const [subdomainPolicy, setSubdomainPolicy] = React.useState<DmarcPolicy | "">("");
  const [pct, setPct] = React.useState("");
  const [ruaText, setRuaText] = React.useState("");
  const [adkim, setAdkim] = React.useState<DmarcAlignment | "">("");
  const [aspf, setAspf] = React.useState<DmarcAlignment | "">("");
  const [fo, setFo] = React.useState("");

  const result = React.useMemo(
    () =>
      buildDmarcRecord({
        policy,
        subdomainPolicy: subdomainPolicy === "" ? null : subdomainPolicy,
        pct: pct.trim() === "" ? null : Number(pct),
        rua: ruaText.split(/\n+/),
        adkim: adkim === "" ? null : adkim,
        aspf: aspf === "" ? null : aspf,
        fo: fo.trim() === "" ? null : fo,
      }),
    [policy, subdomainPolicy, pct, ruaText, adkim, aspf, fo],
  );

  function applyPreset(id: "monitor" | "quarantine" | "enforce") {
    const preset = DMARC_PRESETS.find((entry) => entry.id === id);
    if (!preset) return;
    setPolicy(preset.apply.policy);
    setSubdomainPolicy(preset.apply.subdomainPolicy ?? "");
    setPct(preset.apply.pct != null ? String(preset.apply.pct) : "");
  }

  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        <MailCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
        The record is assembled in your browser and nothing is sent or published. ToolHub never
        receives DMARC reports; the tool only suggests rua URIs — pick a mailbox or an
        external analyzer you control.
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Phased presets
        </span>
        {DMARC_PRESETS.map((preset) => (
          <Button key={preset.id} variant="outline" size="sm" onClick={() => applyPreset(preset.id)}>
            {preset.label}
          </Button>
        ))}
      </div>

      <div className="grid gap-x-4 gap-y-3 rounded-xl border bg-card p-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1.5">
          <Label htmlFor="dmarc-p" className="text-xs text-muted-foreground">Policy (p)</Label>
          <Select value={policy} onValueChange={(value) => setPolicy(value as DmarcPolicy)}>
            <SelectTrigger id="dmarc-p" size="sm" className="font-mono text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>{policyOptions("")}</SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="dmarc-sp" className="text-xs text-muted-foreground">Subdomains (sp, optional)</Label>
          <Select value={subdomainPolicy} onValueChange={(value) => setSubdomainPolicy(value === "__none" ? "" : (value as DmarcPolicy))}>
            <SelectTrigger id="dmarc-sp" size="sm" className="font-mono text-xs">
              <SelectValue placeholder="omit" />
            </SelectTrigger>
            <SelectContent>{policyOptions("omit")}</SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="dmarc-pct" className="text-xs text-muted-foreground">pct (0-100, optional)</Label>
          <Input
            id="dmarc-pct"
            value={pct}
            onChange={(e) => setPct(e.target.value.replace(/[^0-9]/g, ""))}
            className="h-8 font-mono text-xs"
            inputMode="numeric"
            placeholder="omit"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="dmarc-fo" className="text-xs text-muted-foreground">fo (0/1/d/s combos, optional)</Label>
          <Input
            id="dmarc-fo"
            value={fo}
            onChange={(e) => setFo(e.target.value)}
            className="h-8 font-mono text-xs"
            placeholder="1:d"
            spellCheck={false}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="dmarc-adkim" className="text-xs text-muted-foreground">adkim (DKIM alignment)</Label>
          <Select value={adkim} onValueChange={(value) => setAdkim(value === "__none" ? "" : (value as DmarcAlignment))}>
            <SelectTrigger id="dmarc-adkim" size="sm" className="font-mono text-xs">
              <SelectValue placeholder="r (relaxed, default)" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__none">r (relaxed, default)</SelectItem>
              <SelectItem value="r">r — relaxed</SelectItem>
              <SelectItem value="s">s — strict</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="dmarc-aspf" className="text-xs text-muted-foreground">aspf (SPF alignment)</Label>
          <Select value={aspf} onValueChange={(value) => setAspf(value === "__none" ? "" : (value as DmarcAlignment))}>
            <SelectTrigger id="dmarc-aspf" size="sm" className="font-mono text-xs">
              <SelectValue placeholder="r (relaxed, default)" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__none">r (relaxed, default)</SelectItem>
              <SelectItem value="r">r — relaxed</SelectItem>
              <SelectItem value="s">s — strict</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="dmarc-rua" className="text-xs text-muted-foreground">
            rua — aggregate report destinations (one mailto: URI per line)
          </Label>
          <Textarea
            id="dmarc-rua"
            value={ruaText}
            onChange={(e) => setRuaText(e.target.value)}
            placeholder={"mailto:dmarc-reports@example.com"}
            className="h-16 resize-y font-mono text-xs"
            spellCheck={false}
          />
        </div>
      </div>

      <div className="rounded-xl border bg-card">
        <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
          <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            DMARC TXT record (draft)
          </span>
          <CopyButton text={result.record} label="Copy record" />
        </div>
        <pre className="overflow-x-auto px-3 py-3 font-mono text-xs leading-relaxed break-all whitespace-pre-wrap">
          {result.record}
        </pre>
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

      <section
        aria-labelledby="dmarc-rollout-heading"
        className={cn("rounded-xl border bg-card p-4")}
      >
        <h2
          id="dmarc-rollout-heading"
          className="flex items-center gap-2 text-sm font-semibold"
        >
          <ListChecks className="size-4 text-emerald-600 dark:text-emerald-400" aria-hidden />
          Rollout checklist
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Editorial guidance, not measured data — adjust the pace to what your aggregate
          reports show.
        </p>
        <ol className="mt-3 space-y-2 text-xs leading-relaxed">
          {ROLLOUT_CHECKLIST.map((step, index) => (
            <li key={step} className="flex gap-2">
              <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-muted font-mono text-[10px] font-semibold">
                {index + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
