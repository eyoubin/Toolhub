"use client";

import * as React from "react";
import { Info, ShieldAlert, ShieldCheck } from "lucide-react";
import {
  findingsToCsv,
  scanSecrets,
  type SecretRule,
  type SecretScanResult,
} from "../engine/scan";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { CopyButton } from "@/components/shared/copy-button";
import { DownloadButton } from "@/components/shared/download-button";
import { FileTextLoader } from "@/components/tools/file-text-loader";
import { cn } from "cn";

const RULE_LEGEND: readonly { id: SecretRule; description: string }[] = [
  { id: "aws-access-key-id", description: "AWS access key IDs" },
  { id: "github-token", description: "GitHub personal access tokens" },
  { id: "jwt", description: "JSON Web Tokens" },
  { id: "private-key", description: "Private key block headers" },
  { id: "api-assignment", description: "API keys, secrets, and token assignments" },
  { id: "connection-password", description: "Connection-string passwords" },
  { id: "high-entropy", description: "High-entropy strings" },
];

const FILE_ACCEPT = ".txt,.log,.env,.json,.yaml,.yml,.diff";

function parseMaxFindings(value: string): number {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 200;
}

export default function SecretLeakScannerTool() {
  const [input, setInput] = React.useState("");
  const [detectHighEntropy, setDetectHighEntropy] = React.useState(true);
  const [maxFindings, setMaxFindings] = React.useState("200");
  const [result, setResult] = React.useState<SecretScanResult | null>(null);

  const highCount = result
    ? result.findings.filter((finding) => finding.severity === "high").length
    : 0;
  const mediumCount = result
    ? result.findings.filter((finding) => finding.severity === "medium").length
    : 0;
  const jsonReport = result ? JSON.stringify(result, null, 2) : "";
  const csvReport = result ? findingsToCsv(result) : "";

  function runScan() {
    const limit = parseMaxFindings(maxFindings);
    setMaxFindings(String(limit));
    setResult(
      scanSecrets(input, {
        detectHighEntropy,
        maxFindings: limit,
      }),
    );
  }

  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
        Pattern matching and entropy checks run locally in your browser. The text you scan is
        never logged, stored, or transmitted.
      </p>

      <div className="grid gap-4 xl:grid-cols-2">
        <section className="overflow-hidden rounded-2xl border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
            <Label
              htmlFor="secret-scan-input"
              className="text-xs font-medium uppercase tracking-wide text-muted-foreground"
            >
              Text to scan
            </Label>
            <FileTextLoader
              label="Open text file"
              accept={FILE_ACCEPT}
              onText={(text) => {
                setInput(text);
                setResult(null);
              }}
            />
          </div>
          <Textarea
            id="secret-scan-input"
            value={input}
            onChange={(event) => {
              setInput(event.target.value);
              setResult(null);
            }}
            placeholder="Paste configs, logs, environment files, JSON, YAML, or diffs here..."
            className="min-h-80 resize-y rounded-none border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
            spellCheck={false}
          />
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3 border-t px-4 py-3">
            <div className="flex items-center gap-2">
              <Switch
                id="secret-high-entropy"
                checked={detectHighEntropy}
                onCheckedChange={setDetectHighEntropy}
              />
              <Label htmlFor="secret-high-entropy" className="text-xs">
                High-entropy detection
              </Label>
              <span className="font-mono text-[11px] text-muted-foreground">
                {detectHighEntropy ? "On" : "Off"}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Label htmlFor="secret-max-findings" className="text-xs text-muted-foreground">
                Max findings
              </Label>
              <Input
                id="secret-max-findings"
                type="number"
                min={1}
                step={1}
                value={maxFindings}
                onChange={(event) => setMaxFindings(event.target.value)}
                onBlur={() => setMaxFindings(String(parseMaxFindings(maxFindings)))}
                className="h-8 w-24 font-mono text-xs"
              />
            </div>
            <Button type="button" className="ml-auto rounded-full" onClick={runScan}>
              <ShieldAlert aria-hidden />
              Scan text
            </Button>
          </div>
        </section>

        <div className="space-y-4">
          <section className="rounded-2xl border bg-card p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Scan summary
              </h2>
              {result ? (
                <span className="font-mono text-[11px] text-muted-foreground">
                  Showing {result.findings.length} of {result.total}
                </span>
              ) : null}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-2 2xl:grid-cols-4">
              <StatTile label="Total" value={result ? result.total : "-"} />
              <StatTile
                label="High"
                value={result ? highCount : "-"}
                tone={result && highCount > 0 ? "danger" : "default"}
              />
              <StatTile
                label="Medium"
                value={result ? mediumCount : "-"}
                tone={result && mediumCount > 0 ? "warning" : "default"}
              />
              <StatTile
                label="Truncated"
                value={result ? (result.truncated ? "Yes" : "No") : "-"}
                detail={
                  result?.truncated
                    ? `${result.total - result.findings.length} not shown`
                    : undefined
                }
              />
            </div>
            {result ? (
              <p
                aria-live="polite"
                className={cn(
                  "mt-3 rounded-xl border px-3 py-2 text-xs leading-relaxed",
                  result.total === 0
                    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
                    : "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300",
                )}
              >
                {result.message}
              </p>
            ) : (
              <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                Run a scan to see masked findings, severity counts, and rule matches.
              </p>
            )}
          </section>

          <section className="rounded-2xl border bg-card p-4">
            <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Rule legend
            </h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {RULE_LEGEND.map((rule) => (
                <li
                  key={rule.id}
                  title={rule.description}
                  className="inline-flex items-center gap-2 rounded-full border bg-muted/30 px-2.5 py-1 font-mono text-[11px]"
                >
                  <span>{rule.id}</span>
                  {result ? (
                    <span className="rounded-full bg-background px-1.5 text-muted-foreground">
                      {result.counts[rule.id]}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>

          <p className="flex items-start gap-2 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
            Review masked findings against the original before rotating credentials; absence of
            findings is not proof the text is clean.
          </p>
        </div>
      </div>

      {result ? (
        <section className="overflow-hidden rounded-2xl border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
            <div>
              <h2 className="text-sm font-semibold">Findings</h2>
              <p className="text-[11px] text-muted-foreground">
                Values and context are masked by the scanner before they reach this table.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <CopyButton text={jsonReport} label="Copy JSON" />
              <DownloadButton
                text={csvReport}
                filename="secret-findings.csv"
                label="Download CSV"
              />
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-muted/40 text-[10px] uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">Rule</th>
                  <th className="px-3 py-2 font-medium">Severity</th>
                  <th className="px-3 py-2 font-medium">Masked value</th>
                  <th className="px-3 py-2 font-medium">Line:col</th>
                  <th className="px-3 py-2 font-medium">Context</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {result.findings.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-3 py-8 text-center text-xs text-muted-foreground"
                    >
                      No findings to display.
                    </td>
                  </tr>
                ) : (
                  result.findings.map((finding, index) => (
                    <tr key={`${finding.rule}-${finding.line}-${finding.column}-${index}`}>
                      <td className="px-3 py-2 align-top font-mono text-[11px]">
                        {finding.rule}
                      </td>
                      <td className="px-3 py-2 align-top">
                        <span
                          className={cn(
                            "inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase",
                            finding.severity === "high"
                              ? "bg-destructive/10 text-destructive"
                              : "bg-amber-500/10 text-amber-700 dark:text-amber-300",
                          )}
                        >
                          {finding.severity}
                        </span>
                      </td>
                      <td className="max-w-56 px-3 py-2 align-top font-mono text-[11px] break-all">
                        {finding.value}
                      </td>
                      <td className="px-3 py-2 align-top font-mono text-[11px] whitespace-nowrap">
                        {finding.line}:{finding.column}
                      </td>
                      <td className="min-w-64 px-3 py-2 align-top font-mono text-[11px] leading-relaxed break-all whitespace-pre-wrap">
                        {finding.context}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}

function StatTile({
  label,
  value,
  detail,
  tone = "default",
}: {
  label: string;
  value: string | number;
  detail?: string;
  tone?: "default" | "danger" | "warning";
}) {
  return (
    <div
      className={cn(
        "rounded-xl border bg-background px-3 py-2",
        tone === "danger" && "border-destructive/40 bg-destructive/10",
        tone === "warning" && "border-amber-500/40 bg-amber-500/10",
      )}
    >
      <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 font-mono text-lg font-semibold">{value}</p>
      {detail ? <p className="text-[10px] text-muted-foreground">{detail}</p> : null}
    </div>
  );
}
