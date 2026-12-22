"use client";

import * as React from "react";
import { CircleAlert, Info, MailOpen, Monitor, Smartphone } from "lucide-react";
import {
  evaluateSubject,
  MAX_PREHEADER_CHARS,
  MAX_SUBJECT_CHARS,
  subjectCharCount,
  type ProfilePreviewResult,
} from "../engine";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CopyButton } from "@/components/shared/copy-button";
import { cn } from "cn";

const SAMPLE_SUBJECT = "Your order #4821 has shipped - delivery update inside";
const SAMPLE_PREHEADER =
  "Track your package, review the item list, and see the estimated arrival date before Friday.";

function formatCols(value: number): string {
  if (Number.isInteger(value)) return String(value);
  return value.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
}

function buildSummaryText(
  subject: string,
  preheader: string,
  results: ProfilePreviewResult[],
): string {
  const lines = [
    "Inbox Subject Preview (character-width approximation)",
    "Method: character-width model with per-client column budgets, not pixel-accurate screenshots.",
    `Subject: ${subject || "(empty)"}`,
    `Preheader: ${preheader || "(none)"}`,
    "",
  ];
  for (const result of results) {
    lines.push(result.label);
    lines.push(
      `  Subject: ${formatCols(result.subject.width)} / ${result.subject.limit} cols${
        result.subject.truncated
          ? `, truncated (+${formatCols(result.subject.overflow)} over)`
          : ", fits"
      }`,
    );
    lines.push(`  Subject preview: ${result.subject.preview}`);
    lines.push(
      `  Preheader: ${formatCols(result.preheader.width)} / ${result.preheader.limit} cols${
        result.preheader.truncated
          ? `, truncated (+${formatCols(result.preheader.overflow)} over)`
          : ", fits"
      }`,
    );
    lines.push(`  Preheader preview: ${result.preheader.preview || "(none)"}`);
    lines.push("");
  }
  return lines.join("\n");
}

function ProfileCard({ result }: { result: ProfilePreviewResult }) {
  const hasPreheader = result.preheader.preview.length > 0;
  const DeviceIcon =
    result.device === "Mobile" ? Smartphone : result.device === "Desktop" ? Monitor : MailOpen;

  return (
    <article
      aria-label={`Approximate preview for ${result.label}`}
      className="min-w-0 space-y-3 rounded-xl border bg-card p-4"
    >
      <header className="flex items-start gap-2">
        <DeviceIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
        <div className="min-w-0">
          <h3 className="break-words text-sm font-semibold">{result.label}</h3>
          <p className="text-[11px] text-muted-foreground">
            {result.client} / {result.device}
          </p>
        </div>
      </header>

      <div className="flex flex-wrap gap-1.5">
        <Badge variant={result.subject.truncated ? "destructive" : "secondary"}>
          {result.subject.truncated ? "Subject truncated" : "Subject fits"}
        </Badge>
        {hasPreheader || result.preheader.truncated ? (
          <Badge variant={result.preheader.truncated ? "destructive" : "secondary"}>
            {result.preheader.truncated ? "Preheader truncated" : "Preheader fits"}
          </Badge>
        ) : (
          <Badge variant="outline">No preheader</Badge>
        )}
      </div>

      <div className="space-y-1">
        <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
          Approximate inbox line
        </p>
        <div className="min-w-0 break-words rounded-lg border bg-muted/30 px-3 py-2 text-sm leading-snug">
          <span className="font-semibold">{result.subject.preview}</span>
          {hasPreheader ? (
            <>
              <span className="mx-1 text-muted-foreground" aria-hidden>
                -
              </span>
              <span className="text-muted-foreground">{result.preheader.preview}</span>
            </>
          ) : null}
        </div>
      </div>

      <div className="space-y-1">
        <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
          Preheader line
        </p>
        <p className="min-w-0 break-words rounded-md border bg-background px-2.5 py-1.5 text-xs leading-snug">
          {hasPreheader ? (
            result.preheader.preview
          ) : (
            <span className="text-muted-foreground">No preheader provided</span>
          )}
        </p>
      </div>

      <dl className="grid grid-cols-2 gap-2 text-[11px]">
        <div className="min-w-0 rounded-md border bg-muted/20 px-2.5 py-1.5">
          <dt className="break-words text-muted-foreground">Subject columns</dt>
          <dd className="font-mono">
            {formatCols(result.subject.width)} / {result.subject.limit}
          </dd>
        </div>
        <div className="min-w-0 rounded-md border bg-muted/20 px-2.5 py-1.5">
          <dt className="break-words text-muted-foreground">Preheader columns</dt>
          <dd className="font-mono">
            {formatCols(result.preheader.width)} / {result.preheader.limit}
          </dd>
        </div>
        <div className="min-w-0 rounded-md border bg-muted/20 px-2.5 py-1.5">
          <dt className="break-words text-muted-foreground">Subject overflow (cols)</dt>
          <dd className="font-mono">
            {result.subject.overflow > 0 ? `+${formatCols(result.subject.overflow)}` : "0"}
          </dd>
        </div>
        <div className="min-w-0 rounded-md border bg-muted/20 px-2.5 py-1.5">
          <dt className="break-words text-muted-foreground">Preheader overflow (cols)</dt>
          <dd className="font-mono">
            {result.preheader.overflow > 0 ? `+${formatCols(result.preheader.overflow)}` : "0"}
          </dd>
        </div>
      </dl>
    </article>
  );
}

export default function SubjectPreviewTool() {
  const [subject, setSubject] = React.useState("");
  const [preheader, setPreheader] = React.useState("");
  const [customWidthInput, setCustomWidthInput] = React.useState("");

  const trimmedCustomWidth = customWidthInput.trim();
  const parsedCustomWidth =
    trimmedCustomWidth === "" ? undefined : Number(trimmedCustomWidth);
  const customWidthInvalid =
    trimmedCustomWidth !== "" &&
    (parsedCustomWidth === undefined ||
      !Number.isInteger(parsedCustomWidth) ||
      parsedCustomWidth < 1 ||
      parsedCustomWidth > 200);

  const evaluation = React.useMemo(
    () =>
      evaluateSubject(subject, preheader, undefined, {
        customWidth: parsedCustomWidth,
      }),
    [subject, preheader, parsedCustomWidth],
  );

  const subjectCount = subjectCharCount(subject);
  const preheaderCount = subjectCharCount(preheader);
  const hasSubject = subject.trim().length > 0;

  const summaryText = React.useMemo(
    () => (hasSubject ? buildSummaryText(subject, preheader, evaluation.results) : ""),
    [hasSubject, subject, preheader, evaluation.results],
  );

  const jsonSummary = React.useMemo(
    () =>
      hasSubject
        ? JSON.stringify(
            {
              tool: "subject-preview",
              method: "character-width approximation",
              subject,
              preheader,
              results: evaluation.results,
              warnings: evaluation.warnings,
            },
            null,
            2,
          )
        : "",
    [hasSubject, subject, preheader, evaluation.results, evaluation.warnings],
  );

  const actionsDisabled = !subject && !preheader && !customWidthInput;

  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          Approximate preview only: truncation uses a character-width model and per-client
          column budgets, not pixel-accurate screenshots. Client versions, fonts, DPI, and
          text-size settings change real truncation points. Everything runs in your browser;
          nothing leaves your device.
        </span>
      </p>

      <div className="space-y-4 rounded-xl border bg-card p-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label htmlFor="subject-preview-subject">Subject line</Label>
            <span
              className={cn(
                "font-mono text-[11px]",
                subjectCount > MAX_SUBJECT_CHARS ? "text-destructive" : "text-muted-foreground",
              )}
            >
              {subjectCount.toLocaleString("en-US")} / {MAX_SUBJECT_CHARS} chars
            </span>
          </div>
          <Input
            id="subject-preview-subject"
            type="text"
            value={subject}
            onChange={(event) => setSubject(event.target.value)}
            placeholder="Enter the email subject line..."
            aria-describedby="subject-preview-subject-hint"
          />
          <p id="subject-preview-subject-hint" className="text-[10px] leading-relaxed text-muted-foreground">
            Characters are counted as Unicode code points. Anything past {MAX_SUBJECT_CHARS} is
            ignored and reported as a warning.
          </p>
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label htmlFor="subject-preview-preheader">Preheader (optional)</Label>
            <span
              className={cn(
                "font-mono text-[11px]",
                preheaderCount > MAX_PREHEADER_CHARS ? "text-destructive" : "text-muted-foreground",
              )}
            >
              {preheaderCount.toLocaleString("en-US")} / {MAX_PREHEADER_CHARS} chars
            </span>
          </div>
          <Input
            id="subject-preview-preheader"
            type="text"
            value={preheader}
            onChange={(event) => setPreheader(event.target.value)}
            placeholder="Optional preheader text shown next to the subject in inbox lists"
            aria-describedby="subject-preview-preheader-hint"
          />
          <p id="subject-preview-preheader-hint" className="text-[10px] leading-relaxed text-muted-foreground">
            Shown as a separate preview line per profile. Anything past {MAX_PREHEADER_CHARS} is
            ignored and reported as a warning.
          </p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="subject-preview-custom-width">Custom width in columns (optional)</Label>
          <Input
            id="subject-preview-custom-width"
            type="number"
            inputMode="numeric"
            min={1}
            max={200}
            step={1}
            value={customWidthInput}
            onChange={(event) => setCustomWidthInput(event.target.value)}
            placeholder="1 to 200"
            aria-invalid={customWidthInvalid || undefined}
            aria-describedby="subject-preview-custom-width-hint"
            className="max-w-48"
          />
          <p
            id="subject-preview-custom-width-hint"
            className={cn(
              "text-[10px] leading-relaxed",
              customWidthInvalid ? "text-destructive" : "text-muted-foreground",
            )}
          >
            {customWidthInvalid
              ? "Enter a whole number from 1 to 200 columns to add a custom profile."
              : "Adds a custom profile that uses this column budget for both subject and preheader (1 to 200)."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setSubject(SAMPLE_SUBJECT);
              setPreheader(SAMPLE_PREHEADER);
            }}
            disabled={subject.length > 0}
          >
            Sample
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setSubject("");
              setPreheader("");
              setCustomWidthInput("");
            }}
            disabled={actionsDisabled}
          >
            Clear
          </Button>
          <CopyButton text={summaryText} label="Copy summary" />
          <CopyButton text={jsonSummary} label="Copy JSON" />
        </div>
      </div>

      {evaluation.warnings.length > 0 ? (
        <ul className="space-y-1" aria-live="polite">
          {evaluation.warnings.map((warning) => (
            <li
              key={warning}
              className="flex items-start gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-800 dark:text-amber-300"
            >
              <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              <span className="min-w-0 break-words">{warning}</span>
            </li>
          ))}
        </ul>
      ) : null}

      {!hasSubject ? (
        <div className="flex items-start gap-3 rounded-xl border border-dashed bg-muted/20 p-4 text-sm text-muted-foreground">
          <MailOpen className="mt-0.5 size-4 shrink-0" aria-hidden />
          <div className="min-w-0">
            <p className="font-medium text-foreground">Enter a subject line to see the preview</p>
            <p className="mt-1 text-xs leading-relaxed">
              Each profile gets a card with the approximate truncation point, column usage,
              overflow, and a mock inbox line. A preheader is optional.
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {evaluation.results.map((result) => (
            <ProfileCard key={result.profileId} result={result} />
          ))}
        </div>
      )}
    </div>
  );
}
