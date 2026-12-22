"use client";

import * as React from "react";
import { CircleAlert, Download, Siren } from "lucide-react";
import { toast } from "sonner";
import { analyzeSpam, type HighlightSpan, type SpamReport } from "../engine/check";
import { cleanCreative } from "../engine/rewrite";
import {
  resolveSpamLanguage,
  type LanguageSelection,
} from "../engine/detect";
import { ALL_LANGUAGES, getLanguage } from "../engine/dictionaries";
import { looksLikeHtml } from "../../html-viewer/engine/beautify";
import { extractHtmlText } from "@/lib/html-text";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { CopyButton } from "@/components/shared/copy-button";
import { cn } from "cn";

const SAMPLE_TEXT = [
  "URGENT!!! Dear friend,",
  "Congratulations!! You have been selected to receive a FREE bonus worth $500.",
  "Act now — this limited time offer expires today! 100% satisfaction guaranteed.",
  "Click here to claim your unclaimed prize before it's too late!!!",
].join("\n");

const LEVEL_STYLE: Record<SpamReport["level"], { badge: string; label: string }> = {
  low: { badge: "text-emerald-600 dark:text-emerald-400", label: "Low risk" },
  medium: { badge: "text-amber-600 dark:text-amber-400", label: "Medium risk" },
  high: { badge: "text-destructive", label: "High risk" },
};

/** Render the analyzed text with matched spam signals highlighted. */
function HighlightedText({ text, spans }: { text: string; spans: HighlightSpan[] }) {
  const parts: React.ReactNode[] = [];
  let cursor = 0;
  spans.forEach((span, i) => {
    if (span.start > cursor) parts.push(<span key={`t${i}`}>{text.slice(cursor, span.start)}</span>);
    parts.push(
      <mark
        key={`m${i}`}
        title={span.ruleId}
        className="rounded bg-red-500/20 text-inherit"
      >
        {text.slice(span.start, span.end)}
      </mark>,
    );
    cursor = span.end;
  });
  if (cursor < text.length) parts.push(<span key="tail">{text.slice(cursor)}</span>);
  return <p className="whitespace-pre-wrap break-words text-xs leading-relaxed">{parts}</p>;
}

export default function SpamTriggerTool() {
  const [input, setInput] = React.useState("");
  const [languageSelection, setLanguageSelection] =
    React.useState<LanguageSelection>("auto");
  const [showHighlighted, setShowHighlighted] = React.useState(true);
  const [showCleaned, setShowCleaned] = React.useState(false);

  const analysis = React.useMemo(() => {
    if (!input.trim()) return null;
    const isHtml = looksLikeHtml(input);
    const plain = isHtml ? extractHtmlText(input) : input;
    const language = resolveSpamLanguage(plain, languageSelection);
    return {
      isHtml,
      language,
      report: analyzeSpam(plain, isHtml ? input : undefined, language.code),
      plain,
    };
  }, [input, languageSelection]);

  function reportToText(report: SpamReport): string {
    const languageLabel = getLanguage(report.language).label;
    const lines = [
      `Spam risk score: ${report.score}/100 (${LEVEL_STYLE[report.level].label})`,
      `Language pack: ${languageLabel}`,
      `Words analyzed: ${report.wordCount}`,
      "",
    ];
    for (const hit of report.hits) {
      lines.push(`${hit.label}: ${hit.count}× → ${hit.points} pts — e.g. ${hit.samples.join(", ") || "—"}`);
    }
    if (report.vocabulary.length > 0) {
      lines.push("", "Matched vocabulary:");
      for (const item of report.vocabulary) {
        lines.push(`- ${item.term} [${item.category}] — ${item.source}`);
      }
    }
    if (report.hits.length === 0) lines.push("No spam signals detected.");
    return lines.join("\n");
  }

  const cleaned = React.useMemo(
    () =>
      showCleaned && analysis
        ? cleanCreative(input, analysis.isHtml, analysis.report.language)
        : null,
    [showCleaned, analysis, input],
  );

  function applyCleaned() {
    if (!cleaned) return;
    setInput(cleaned.text);
    setShowCleaned(false);
    toast.success("Cleaned text applied");
  }

  function downloadReport() {
    if (!analysis) return;
    const blob = new Blob([reportToText(analysis.report)], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "spam-report.txt";
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success("Report downloaded");
  }

  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        <Siren className="mt-0.5 size-4 shrink-0" aria-hidden />
        Heuristic spam-filter risk analysis — runs entirely in your browser on
        the text (and markup) you paste. It mirrors what filters weigh most:
        trigger vocabulary, shouting punctuation, formatting tricks and
        link/image balance. Language is detected automatically from visible copy,
        and you can still override it manually. The cleaner returns the complete
        HTML with only readable copy changed. A high score is a signal to revise,
        not a delivery verdict.
        Tokens like [username] or (Aa,22) are analyzed as ordinary words.
      </p>

      <div className="rounded-xl border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
          <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Creative — text or HTML
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <Select
              value={languageSelection}
              onValueChange={(value) =>
                setLanguageSelection(value as LanguageSelection)
              }
            >
              <SelectTrigger size="sm" aria-label="Creative language">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="auto">
                  {analysis?.language.detection
                    ? `Auto · ${analysis.language.detection.label}`
                    : "Auto detect"}
                </SelectItem>
                {ALL_LANGUAGES.map((item) => (
                  <SelectItem key={item.code} value={item.code}>
                    {item.label} · {item.entries.size}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setInput(SAMPLE_TEXT)}
              disabled={input.length > 0}
            >
              Sample
            </Button>
            <Button variant="outline" size="sm" onClick={() => setInput("")} disabled={!input}>
              Clear
            </Button>
          </div>
        </div>
        <Textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Paste the email body — plain text or full HTML creative…"
          className="h-56 resize-y border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
          spellCheck={false}
        />
        <div className="flex items-center justify-between border-t px-3 py-1.5 text-[10px] text-muted-foreground">
          <span>
            {analysis
              ? `${analysis.isHtml ? "HTML detected — text nodes analyzed" : "plain text"} · ${analysis.report.wordCount} words · ${getLanguage(analysis.report.language).label}${analysis.language.automatic ? analysis.language.fallback ? " fallback" : " detected" : " selected"}`
              : "analysis runs live as you type"}
          </span>
          {analysis ? <span>{input.length.toLocaleString("en-US")} chars</span> : null}
        </div>
      </div>

      {analysis ? (
        <div className="space-y-4">
          {/* Score card */}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl border bg-card p-4">
            <div className="text-center">
              <p className={cn("text-4xl font-bold leading-none", LEVEL_STYLE[analysis.report.level].badge)}>
                {analysis.report.score}
              </p>
              <p className="mt-1 text-[10px] uppercase tracking-wide text-muted-foreground">
                risk / 100
              </p>
            </div>
            <div className="min-w-40 flex-1">
              <p className={cn("text-sm font-semibold", LEVEL_STYLE[analysis.report.level].badge)}>
                {LEVEL_STYLE[analysis.report.level].label}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {analysis.report.hits.length === 0
                  ? "No spam signals detected"
                  : `${analysis.report.hits.length} rule${analysis.report.hits.length === 1 ? "" : "s"} triggered`}
              </p>
            </div>
            <div className="flex gap-1.5">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowHighlighted((v) => !v)}
                disabled={analysis.report.highlights.length === 0}
              >
                {showHighlighted ? "Hide highlights" : "Show highlights"}
              </Button>
              <Button variant="outline" size="sm" onClick={() => setShowCleaned((v) => !v)}>
                {showCleaned ? "Hide clean version" : "Clean for inbox"}
              </Button>
              <CopyButton text={reportToText(analysis.report)} label="Copy report" />
              <Button variant="outline" size="sm" onClick={downloadReport}>
                <Download aria-hidden /> TXT
              </Button>
            </div>
          </div>

          {/* Rule hits */}
          {analysis.report.hits.length > 0 ? (
            <div className="overflow-hidden rounded-xl border">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b bg-muted/40 text-left text-muted-foreground">
                    <th className="px-4 py-2 font-medium">Signal</th>
                    <th className="px-4 py-2 font-medium">Count</th>
                    <th className="px-4 py-2 font-medium">Points</th>
                    <th className="px-4 py-2 font-medium">Examples</th>
                    <th className="px-4 py-2 font-medium">Advice</th>
                  </tr>
                </thead>
                <tbody>
                  {analysis.report.hits.map((hit) => (
                    <tr key={hit.id} className="border-b last:border-0">
                      <td className="px-4 py-2 font-medium">{hit.label}</td>
                      <td className="px-4 py-2 font-mono">{hit.count}</td>
                      <td className="px-4 py-2 font-mono">{hit.points}</td>
                      <td className="max-w-56 px-4 py-2 font-mono text-muted-foreground">
                        <span className="line-clamp-2" title={hit.samples.join(", ")}>
                          {hit.samples.join(", ") || "—"}
                        </span>
                      </td>
                      <td className="max-w-64 px-4 py-2 text-muted-foreground">{hit.tip}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          {/* Dictionary matches and provenance */}
          {analysis.report.vocabulary.length > 0 ? (
            <div className="rounded-xl border bg-card p-4">
              <p className="mb-3 text-xs font-medium text-muted-foreground">
                Dictionary matches ({analysis.report.vocabulary.length}) · {getLanguage(analysis.report.language).label}
              </p>
              <div className="flex flex-wrap gap-2">
                {analysis.report.vocabulary.map((item, index) => (
                  <span
                    key={`${item.start}-${item.end}-${index}`}
                    title={item.source}
                    className="rounded-md border bg-muted/30 px-2 py-1 text-[11px]"
                  >
                    <span className="font-mono">{item.term}</span>
                    <span className="ml-1.5 text-muted-foreground">{item.category}</span>
                  </span>
                ))}
              </div>
              <p className="mt-3 text-[10px] leading-relaxed text-muted-foreground">
                Hover a term to see its provenance. English combines published Apache
                SpamAssassin rules with industry-consensus copy signals; the other packs
                are editorial translations for this tool.
              </p>
            </div>
          ) : null}

          {/* HTML signals */}
          {analysis.isHtml && analysis.report.htmlSignals ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {[
                { label: "Images", value: analysis.report.htmlSignals.images },
                { label: "Text chars", value: analysis.report.htmlSignals.textChars },
                { label: "Base64 imgs", value: analysis.report.htmlSignals.base64Images },
                { label: "Tiny fonts", value: analysis.report.htmlSignals.tinyFonts },
                { label: "Red text", value: analysis.report.htmlSignals.redText },
                { label: "Hidden text", value: analysis.report.htmlSignals.hiddenText },
              ].map((item) => (
                <div key={item.label} className="rounded-lg border bg-muted/30 px-3 py-2">
                  <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{item.label}</p>
                  <p className="font-mono text-sm">{item.value}</p>
                </div>
              ))}
            </div>
          ) : null}

          {/* Clean-for-inbox suggestion */}
          {cleaned ? (
            <div className="space-y-3 rounded-xl border bg-card p-4">
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
                <p className="text-muted-foreground">
                  Score <span className="font-mono text-sm text-foreground">{cleaned.before.score}</span>
                  {" → "}
                  <span className={cn("font-mono text-sm", LEVEL_STYLE[cleaned.after.level].badge)}>{cleaned.after.score}</span>
                </p>
                <p className="text-muted-foreground">{cleaned.changes.length} substitution{cleaned.changes.length === 1 ? "" : "s"}</p>
                <div className="ml-auto flex gap-1.5">
                  <CopyButton text={cleaned.text} label="Copy clean text" />
                  <Button size="sm" onClick={applyCleaned} disabled={cleaned.text === input}>
                    Use clean version
                  </Button>
                </div>
              </div>
              <pre className="max-h-96 overflow-auto whitespace-pre-wrap break-words rounded-lg border bg-muted/30 p-3 font-mono text-xs leading-relaxed">
                {cleaned.text}
              </pre>
              {cleaned.changes.length > 0 ? (
                <p className="font-mono text-[11px] text-muted-foreground">
                  {cleaned.changes.map((c, i) => (
                    <span key={`${c.from}-${i}`} className="mr-3 inline-block">
                      <span className="line-through">{c.from}</span> → {c.to}
                    </span>
                  ))}
                </p>
              ) : null}
            </div>
          ) : null}

          {/* Highlighted text */}
          {showHighlighted && analysis.report.highlights.length > 0 ? (
            <div className="rounded-xl border bg-card p-4">
              <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <CircleAlert className="size-3.5" aria-hidden />
                Flagged passages ({analysis.report.highlights.length}) — trigger words & phrases highlighted
              </p>
              <HighlightedText text={analysis.plain} spans={analysis.report.highlights} />
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
