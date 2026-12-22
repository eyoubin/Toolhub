"use client";

import * as React from "react";
import {
  Clock,
  Eraser,
  FileText,
  Hash,
  Info,
  ScanText,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import {
  analyzeText,
  MAX_INPUT_BYTES,
  MAX_INVISIBLE_LIST,
  WORDS_PER_MINUTE,
  WORDS_PER_MINUTE_SPEAKING,
  type TextInspectResult,
} from "../engine";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CopyButton } from "@/components/shared/copy-button";
import {
  FileTextLoader,
  formatBytes,
} from "@/components/tools/file-text-loader";
import { cn } from "cn";

const NUMBER_LOCALE = "en-US";

function formatNumber(value: number): string {
  return value.toLocaleString(NUMBER_LOCALE);
}

function formatDecimal(value: number): string {
  if (Number.isInteger(value)) return value.toLocaleString(NUMBER_LOCALE);
  return value.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
}

function formatMinutes(minutes: number): string {
  if (minutes <= 0) return "0 sec";
  const totalSeconds = Math.round(minutes * 60);
  if (totalSeconds < 60) return `${Math.max(1, totalSeconds)} sec`;
  const wholeMinutes = Math.floor(totalSeconds / 60);
  const remainderSeconds = totalSeconds % 60;
  if (remainderSeconds === 0) return `${wholeMinutes} min`;
  return `${wholeMinutes} min ${remainderSeconds} sec`;
}

export default function TextInspectorTool() {
  const [input, setInput] = React.useState("");
  const [result, setResult] = React.useState<TextInspectResult | null>(null);

  const summaryJson = React.useMemo(
    () => (result ? JSON.stringify(result, null, 2) : ""),
    [result],
  );

  const announcement = React.useMemo(() => {
    if (!result) return "";
    if (result.state === "success") {
      return `Analysis complete: ${formatNumber(result.counts.words)} words, ${formatNumber(result.counts.codePoints)} characters, ${formatNumber(result.invisible.total)} invisible or control characters.`;
    }
    if (result.state === "empty-input") {
      return "Nothing to inspect. Add some text and analyze again.";
    }
    return `Input is too large at ${formatNumber(result.byteLength)} bytes. The limit is ${formatNumber(result.maxBytes)} bytes.`;
  }, [result]);

  function handleInputChange(value: string) {
    setInput(value);
    setResult(null);
  }

  function handleFileText(text: string) {
    setInput(text);
    setResult(analyzeText(text));
  }

  function handleAnalyze() {
    setResult(analyzeText(input));
  }

  function handleClear() {
    setInput("");
    setResult(null);
  }

  return (
    <div className="min-w-0 space-y-4">
      <div aria-live="polite" className="sr-only">
        {announcement}
      </div>

      <p className="flex items-start gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
        Text Inspector runs in your browser. Counts, timing estimates, whitespace
        totals, invisible character positions, and Unicode checks are computed
        locally on this device. Nothing is uploaded or stored.
      </p>

      <section className="flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
          <div className="min-w-0">
            <Label
              htmlFor="text-inspector-input"
              className="text-xs font-medium uppercase tracking-wide text-muted-foreground"
            >
              Text to inspect
            </Label>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Up to {formatBytes(MAX_INPUT_BYTES)} per inspection. Open .txt, .md,
              .csv, or .log files, or paste text directly.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <FileTextLoader
              accept=".txt,.md,.csv,.log"
              maxBytes={MAX_INPUT_BYTES}
              onText={handleFileText}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={handleClear}
              disabled={!input && !result}
              aria-label="Clear text and report"
              title="Clear text and report"
            >
              <Eraser aria-hidden />
            </Button>
          </div>
        </div>

        <Textarea
          id="text-inspector-input"
          value={input}
          onChange={(event) => handleInputChange(event.target.value)}
          placeholder="Paste text to inspect here..."
          className="min-h-[280px] resize-y rounded-none border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
          spellCheck={false}
        />

        <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3">
          <p className="font-mono text-[11px] text-muted-foreground">
            {input.length > 0
              ? `${formatNumber(input.length)} UTF-16 code units in the editor`
              : "Paste text or open a local file to begin."}
          </p>
          <Button
            type="button"
            size="sm"
            onClick={handleAnalyze}
            disabled={input.length === 0}
          >
            <ScanText aria-hidden />
            Analyze text
          </Button>
        </div>
      </section>

      {!result ? (
        <section className="rounded-2xl border bg-muted/20 p-6 text-center">
          <ScanText
            className="mx-auto size-6 text-muted-foreground"
            aria-hidden
          />
          <h2 className="mt-2 text-sm font-medium">No report yet</h2>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
            Paste text above or open a local text file, then choose Analyze text
            to see counts, reading and speaking time, whitespace totals,
            invisible characters, and Unicode normalization status.
          </p>
        </section>
      ) : result.state === "empty-input" ? (
        <section className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
          <p className="font-medium">Nothing to inspect</p>
          <p className="mt-1">
            The input is empty or contains only whitespace. Add some text and
            analyze again.
          </p>
        </section>
      ) : result.state === "too-large" ? (
        <section
          role="alert"
          className="rounded-2xl border border-destructive/40 bg-destructive/10 p-4 text-xs leading-relaxed text-destructive"
        >
          <p className="flex items-center gap-2 font-medium">
            <TriangleAlert className="size-4 shrink-0" aria-hidden />
            Input is too large
          </p>
          <p className="mt-1">
            The text is {formatBytes(result.byteLength)} (
            {formatNumber(result.byteLength)} bytes), which exceeds the{" "}
            {formatBytes(result.maxBytes)} limit. Nothing was analyzed.
          </p>
        </section>
      ) : (
        <div className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold">Inspection report</h2>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Reading and speaking estimates use {WORDS_PER_MINUTE} and{" "}
                {WORDS_PER_MINUTE_SPEAKING} words per minute.
              </p>
            </div>
            <CopyButton text={summaryJson} label="Copy summary JSON" />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {[
              {
                label: "Characters (code points)",
                value: formatNumber(result.counts.codePoints),
                hint: `${formatNumber(result.counts.codeUnits)} UTF-16 code units`,
                icon: FileText,
              },
              {
                label: "Words",
                value: formatNumber(result.counts.words),
                hint: `Longest word: ${formatNumber(result.counts.longestWordChars)} chars`,
                icon: Hash,
              },
              {
                label: "Unique words",
                value: formatNumber(result.counts.uniqueWords),
                hint: "Case-insensitive",
                icon: Hash,
              },
              {
                label: "Sentences",
                value: formatNumber(result.counts.sentences),
                hint: "Approximate punctuation split",
                icon: FileText,
              },
              {
                label: "Lines",
                value: formatNumber(result.counts.lines),
                hint: `Longest line: ${formatNumber(result.counts.longestLineChars)} chars`,
                icon: FileText,
              },
              {
                label: "Paragraphs",
                value: formatNumber(result.counts.paragraphs),
                hint: "Separated by blank lines",
                icon: FileText,
              },
              {
                label: "UTF-8 bytes",
                value: formatNumber(result.counts.bytesUtf8),
                hint: "Encoded size",
                icon: Hash,
              },
              {
                label: "Graphemes",
                value: formatNumber(result.counts.graphemes),
                hint: "Grapheme clusters",
                icon: FileText,
              },
              {
                label: "Reading time",
                value: formatMinutes(result.timing.readingMinutes),
                hint: `${formatDecimal(result.timing.readingMinutes)} min at ${WORDS_PER_MINUTE} wpm`,
                icon: Clock,
              },
              {
                label: "Speaking time",
                value: formatMinutes(result.timing.speakingMinutes),
                hint: `${formatDecimal(result.timing.speakingMinutes)} min at ${WORDS_PER_MINUTE_SPEAKING} wpm`,
                icon: Clock,
              },
              {
                label: "Average word length",
                value: formatDecimal(result.counts.avgWordLength),
                hint: "Code points per word token",
                icon: Hash,
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.label}
                  className="min-w-0 rounded-xl border bg-card px-3 py-3"
                >
                  <p className="flex items-start gap-1 text-[10px] uppercase leading-tight tracking-wide text-muted-foreground">
                    <Icon className="mt-0.5 size-3 shrink-0" aria-hidden />
                    <span className="break-words">{card.label}</span>
                  </p>
                  <p className="mt-1 break-words font-mono text-base font-semibold">
                    {card.value}
                  </p>
                  <p className="mt-0.5 break-words text-[10px] leading-snug text-muted-foreground">
                    {card.hint}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="grid min-w-0 gap-4 lg:grid-cols-2">
            <section className="min-w-0 overflow-hidden rounded-2xl border bg-card">
              <header className="border-b px-4 py-3">
                <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Whitespace breakdown
                </h2>
              </header>
              <dl className="grid grid-cols-2 gap-px bg-border sm:grid-cols-3">
                {[
                  { label: "Spaces (U+0020)", value: result.whitespace.spaces },
                  { label: "Tabs (U+0009)", value: result.whitespace.tabs },
                  { label: "Newlines", value: result.whitespace.newlines },
                  { label: "CRLF pairs", value: result.whitespace.crlf },
                  {
                    label: "Carriage returns (U+000D)",
                    value: result.whitespace.carriageReturns,
                  },
                  {
                    label: "Other Unicode whitespace",
                    value: result.whitespace.otherWhitespace,
                  },
                ].map((item) => (
                  <div key={item.label} className="min-w-0 bg-card px-4 py-3">
                    <dt className="break-words text-[10px] uppercase leading-tight tracking-wide text-muted-foreground">
                      {item.label}
                    </dt>
                    <dd className="mt-0.5 font-mono text-sm">
                      {formatNumber(item.value)}
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="border-t px-4 py-2 text-[11px] leading-relaxed text-muted-foreground">
                Newlines count a CRLF pair as one break. Carriage returns count
                every U+000D, including CRLF pairs. Other Unicode whitespace
                covers NBSP, em space, ideographic space, and similar characters,
                which also appear as invisible characters.
              </p>
            </section>

            <section className="min-w-0 rounded-2xl border bg-card">
              <header className="border-b px-4 py-3">
                <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Unicode status
                </h2>
              </header>
              <div className="space-y-3 p-4">
                <div
                  className={cn(
                    "flex items-start gap-2 rounded-xl border px-3 py-2 text-xs leading-relaxed",
                    result.unicode.isNfc
                      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
                      : "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300",
                  )}
                >
                  {result.unicode.isNfc ? (
                    <ShieldCheck
                      className="mt-0.5 size-4 shrink-0"
                      aria-hidden
                    />
                  ) : (
                    <TriangleAlert
                      className="mt-0.5 size-4 shrink-0"
                      aria-hidden
                    />
                  )}
                  <div className="min-w-0">
                    <p className="font-medium">
                      {result.unicode.isNfc
                        ? "NFC normalized"
                        : "Not NFC normalized"}
                    </p>
                    <p className="mt-0.5 break-words">
                      {result.unicode.isNfc
                        ? "Normalizing this text to NFC would not change it."
                        : "Normalizing this text to NFC would change it. Recompose or normalize the source before comparing it with other text."}
                    </p>
                    {result.unicode.nfdDiffers ? (
                      <p className="mt-1 break-words text-[11px] opacity-90">
                        Normalizing to NFD would also change this text.
                      </p>
                    ) : null}
                  </div>
                </div>

                <dl className="grid grid-cols-2 gap-3">
                  <div className="min-w-0 rounded-xl border bg-muted/20 px-3 py-2">
                    <dt className="break-words text-[10px] uppercase leading-tight tracking-wide text-muted-foreground">
                      Non-ASCII code points
                    </dt>
                    <dd className="mt-0.5 font-mono text-sm">
                      {formatNumber(result.unicode.nonAsciiCount)}
                    </dd>
                  </div>
                  <div className="min-w-0 rounded-xl border bg-muted/20 px-3 py-2">
                    <dt className="break-words text-[10px] uppercase leading-tight tracking-wide text-muted-foreground">
                      NFC status
                    </dt>
                    <dd className="mt-0.5 font-mono text-sm">
                      {result.unicode.isNfc ? "Normalized" : "Differs"}
                    </dd>
                  </div>
                  <div className="min-w-0 rounded-xl border bg-muted/20 px-3 py-2">
                    <dt className="break-words text-[10px] uppercase leading-tight tracking-wide text-muted-foreground">
                      NFD differs
                    </dt>
                    <dd className="mt-0.5 font-mono text-sm">
                      {result.unicode.nfdDiffers ? "Yes" : "No"}
                    </dd>
                  </div>
                  <div className="min-w-0 rounded-xl border bg-muted/20 px-3 py-2">
                    <dt className="break-words text-[10px] uppercase leading-tight tracking-wide text-muted-foreground">
                      ASCII code points
                    </dt>
                    <dd className="mt-0.5 font-mono text-sm">
                      {formatNumber(
                        result.counts.codePoints - result.unicode.nonAsciiCount,
                      )}
                    </dd>
                  </div>
                </dl>
              </div>
            </section>
          </div>

          <section className="min-w-0 overflow-hidden rounded-2xl border bg-card">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
              <div className="min-w-0">
                <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Invisible and control characters
                </h2>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {result.invisible.total === 0
                    ? "None found"
                    : `${formatNumber(result.invisible.total)} found`}
                  {result.invisible.truncated
                    ? ` - showing the first ${formatNumber(result.invisible.occurrences.length)}`
                    : ""}
                </p>
              </div>
              <Badge
                variant={result.invisible.total > 0 ? "secondary" : "outline"}
              >
                {formatNumber(result.invisible.total)}
              </Badge>
            </header>

            {result.invisible.total === 0 ? (
              <p className="px-4 py-4 text-xs leading-relaxed text-muted-foreground">
                No invisible or control characters found.
              </p>
            ) : (
              <>
                <div className="flex flex-wrap gap-1.5 border-b px-4 py-3">
                  {Object.entries(result.invisible.byCategory).map(
                    ([category, count]) => (
                      <Badge key={category} variant="outline">
                        {category}: {formatNumber(count)}
                      </Badge>
                    ),
                  )}
                </div>

                {result.invisible.truncated ? (
                  <p className="border-b bg-amber-500/10 px-4 py-2 text-[11px] leading-relaxed text-amber-800 dark:text-amber-300">
                    Showing {formatNumber(result.invisible.occurrences.length)}{" "}
                    of {formatNumber(result.invisible.total)} findings. Totals and
                    category counts are exact.
                  </p>
                ) : null}

                <div className="max-h-80 overflow-auto">
                  <table className="w-full min-w-[32rem] text-left text-xs">
                    <caption className="sr-only">
                      Invisible and control character occurrences with line,
                      column, code point, label, and category
                    </caption>
                    <thead className="sticky top-0 bg-muted/90 text-[10px] uppercase tracking-wide text-muted-foreground">
                      <tr>
                        <th scope="col" className="px-3 py-2 font-medium">
                          Line
                        </th>
                        <th scope="col" className="px-3 py-2 font-medium">
                          Column
                        </th>
                        <th scope="col" className="px-3 py-2 font-medium">
                          Code point
                        </th>
                        <th scope="col" className="px-3 py-2 font-medium">
                          Label
                        </th>
                        <th scope="col" className="px-3 py-2 font-medium">
                          Category
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.invisible.occurrences.map((item) => (
                        <tr
                          key={`${item.codeUnitIndex}-${item.codePoint}`}
                          className="border-t"
                        >
                          <td className="whitespace-nowrap px-3 py-1.5 font-mono">
                            {formatNumber(item.line)}
                          </td>
                          <td className="whitespace-nowrap px-3 py-1.5 font-mono">
                            {formatNumber(item.column)}
                          </td>
                          <td className="whitespace-nowrap px-3 py-1.5 font-mono">
                            {item.codePoint}
                          </td>
                          <td className="break-words px-3 py-1.5">
                            {item.label}
                          </td>
                          <td className="whitespace-nowrap px-3 py-1.5 text-muted-foreground">
                            {item.category}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <p className="flex items-start gap-2 border-t px-4 py-2 text-[11px] leading-relaxed text-muted-foreground">
                  <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                  Positions use one-based line and column numbers counted in code
                  points. Lists longer than {MAX_INVISIBLE_LIST} findings are
                  capped, while totals stay exact.
                </p>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
