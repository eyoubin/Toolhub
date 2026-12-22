"use client";

import * as React from "react";
import {
  BookOpen,
  Info,
  Library,
  ScanText,
  Search,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import {
  MAX_MATCHES,
  MAX_PATTERN_LENGTH,
  MAX_SAMPLE_BYTES,
  PATTERNS,
  categories,
  explainRegex,
  listPatterns,
  testPattern,
  type ExplainResult,
  type RegexPattern,
  type TestPatternResult,
} from "../engine";
import { Badge } from "@/components/ui/badge";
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
import { CopyButton } from "@/components/shared/copy-button";
import { cn } from "cn";

type TabId = "library" | "explainer";

type SampleTestState =
  | { kind: "idle" }
  | { kind: "empty" }
  | { kind: "engine"; result: TestPatternResult };

const NUMBER_LOCALE = "en-US";
const SAMPLE_MAX_KB = Math.round(MAX_SAMPLE_BYTES / 1024);

function formatNumber(value: number): string {
  return value.toLocaleString(NUMBER_LOCALE);
}

function isRedosWarning(warning: string): boolean {
  const lower = warning.toLowerCase();
  return (
    lower.includes("backtrack") ||
    lower.includes("redos") ||
    lower.includes("catastrophic")
  );
}

function buildExplanationText(
  result: Extract<ExplainResult, { ok: true }>,
): string {
  const lines: string[] = [];
  lines.push("Regex explanation (static tokens only; the pattern was not run)");
  lines.push("");
  lines.push("Summary:");
  lines.push(result.summary);
  lines.push("");
  lines.push("Stats:");
  lines.push(
    `tokens=${result.stats.tokens}, groups=${result.stats.groups}, char classes=${result.stats.charClasses}, quantifiers=${result.stats.quantifiers}, length=${result.stats.length}`,
  );
  if (result.flagsExplained.length > 0) {
    lines.push("");
    lines.push("Flags:");
    for (const item of result.flagsExplained) {
      lines.push(`- ${item.flag} = ${item.meaning}`);
    }
  }
  lines.push("");
  lines.push("Tokens:");
  if (result.tokens.length === 0) {
    lines.push("(none)");
  } else {
    for (const token of result.tokens) {
      lines.push(
        `[${token.index}] ${token.text} (${token.kind}): ${token.explanation}`,
      );
    }
  }
  if (result.warnings.length > 0) {
    lines.push("");
    lines.push("Warnings:");
    for (const warning of result.warnings) {
      lines.push(`- ${warning}`);
    }
  }
  return lines.join("\n");
}

export default function RegexLibraryTool() {
  const [tab, setTab] = React.useState<TabId>("library");
  const libraryTabRef = React.useRef<HTMLButtonElement | null>(null);
  const explainerTabRef = React.useRef<HTMLButtonElement | null>(null);

  const [query, setQuery] = React.useState("");
  const [category, setCategory] = React.useState("all");
  const [selectedId, setSelectedId] = React.useState<string>(
    PATTERNS[0]?.id ?? "",
  );
  const [sample, setSample] = React.useState("");
  const [testState, setTestState] = React.useState<SampleTestState>({
    kind: "idle",
  });

  const [regex, setRegex] = React.useState("");
  const [flags, setFlags] = React.useState("");
  const [explainResult, setExplainResult] = React.useState<ExplainResult | null>(
    null,
  );

  const categoryOptions = React.useMemo(() => categories(), []);

  const filteredPatterns = React.useMemo(
    () => listPatterns({ category, query }),
    [category, query],
  );

  const selected: RegexPattern | null = React.useMemo(
    () => PATTERNS.find((item) => item.id === selectedId) ?? null,
    [selectedId],
  );

  const explanationText = React.useMemo(
    () =>
      explainResult && explainResult.ok
        ? buildExplanationText(explainResult)
        : "",
    [explainResult],
  );

  const announcement = React.useMemo(() => {
    if (testState.kind === "engine" && testState.result.state === "success") {
      const { total, truncated } = testState.result;
      return `${total} ${total === 1 ? "match" : "matches"} found${truncated ? ", match list truncated" : ""}.`;
    }
    if (explainResult && explainResult.ok) {
      return `Explanation ready with ${explainResult.tokens.length} tokens and ${explainResult.warnings.length} warnings.`;
    }
    return "";
  }, [testState, explainResult]);

  function handleTabKeyDown(event: React.KeyboardEvent<HTMLButtonElement>) {
    if (
      event.key !== "ArrowLeft" &&
      event.key !== "ArrowRight" &&
      event.key !== "Home" &&
      event.key !== "End"
    ) {
      return;
    }
    event.preventDefault();
    let next: TabId;
    if (event.key === "Home") next = "library";
    else if (event.key === "End") next = "explainer";
    else if (event.key === "ArrowRight")
      next = tab === "library" ? "explainer" : "library";
    else next = tab === "library" ? "explainer" : "library";
    setTab(next);
    (next === "library" ? libraryTabRef : explainerTabRef).current?.focus();
  }

  function handleSelectPattern(id: string) {
    setSelectedId(id);
    setTestState({ kind: "idle" });
  }

  function handleSampleChange(value: string) {
    setSample(value);
    setTestState({ kind: "idle" });
  }

  function handleTestSample() {
    if (!selected) return;
    if (sample.length === 0) {
      setTestState({ kind: "empty" });
      return;
    }
    setTestState({
      kind: "engine",
      result: testPattern(selected.id, sample),
    });
  }

  function handleRegexChange(value: string) {
    setRegex(value);
    setExplainResult(null);
  }

  function handleFlagsChange(value: string) {
    setFlags(value);
    setExplainResult(null);
  }

  function handleExplain() {
    setExplainResult(explainRegex(regex, flags));
  }

  const hasRedosWarning =
    explainResult && explainResult.ok
      ? explainResult.warnings.some(isRedosWarning)
      : false;

  const tabButtonClass = (active: boolean) =>
    cn(
      "relative inline-flex h-8 items-center justify-center gap-1.5 rounded-md border border-transparent px-3 text-sm font-medium transition-all focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-1 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50",
      active
        ? "bg-background text-foreground shadow-sm"
        : "text-muted-foreground hover:text-foreground",
    );

  return (
    <div className="min-w-0 space-y-4">
      <div aria-live="polite" className="sr-only">
        {announcement}
      </div>

      <p className="flex items-start gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          Regex Pattern Library &amp; Explainer runs in your browser. Curated
          sample matching and static explanations are processed locally on this
          device, and nothing is sent to a server. Limits: 500-character regex,
          {` ${SAMPLE_MAX_KB} KB`} sample text, and 500 listed matches.
        </span>
      </p>

      <div
        role="tablist"
        aria-label="Regex tool sections"
        className="inline-flex w-fit max-w-full items-center gap-1 rounded-lg bg-muted p-[3px]"
      >
        <button
          ref={libraryTabRef}
          type="button"
          role="tab"
          id="rl-tab-library"
          aria-selected={tab === "library"}
          aria-controls="rl-panel-library"
          tabIndex={tab === "library" ? 0 : -1}
          onClick={() => setTab("library")}
          onKeyDown={handleTabKeyDown}
          className={tabButtonClass(tab === "library")}
        >
          <Library className="size-4" aria-hidden />
          Pattern library
        </button>
        <button
          ref={explainerTabRef}
          type="button"
          role="tab"
          id="rl-tab-explainer"
          aria-selected={tab === "explainer"}
          aria-controls="rl-panel-explainer"
          tabIndex={tab === "explainer" ? 0 : -1}
          onClick={() => setTab("explainer")}
          onKeyDown={handleTabKeyDown}
          className={tabButtonClass(tab === "explainer")}
        >
          <BookOpen className="size-4" aria-hidden />
          Explainer
        </button>
      </div>
      <div
        role="tabpanel"
        id="rl-panel-library"
        aria-labelledby="rl-tab-library"
        tabIndex={0}
        hidden={tab !== "library"}
        className="min-w-0 space-y-4 outline-none"
      >
        <div className="grid min-w-0 gap-4 lg:grid-cols-2">
          <section className="flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-card">
            <div className="space-y-3 border-b px-4 py-3">
              <div className="min-w-0">
                <Label
                  htmlFor="rl-search"
                  className="text-xs font-medium uppercase tracking-wide text-muted-foreground"
                >
                  Search patterns
                </Label>
                <div className="relative mt-1.5">
                  <Search
                    className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
                    aria-hidden
                  />
                  <Input
                    id="rl-search"
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search by name, category, or pattern"
                    className="pl-8"
                  />
                </div>
              </div>
              <div className="min-w-0">
                <Label
                  htmlFor="rl-category"
                  className="text-xs font-medium uppercase tracking-wide text-muted-foreground"
                >
                  Category
                </Label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger
                    id="rl-category"
                    size="sm"
                    className="mt-1.5 w-full min-w-0"
                  >
                    <SelectValue placeholder="Choose a category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All categories</SelectItem>
                    {categoryOptions.map((item) => (
                      <SelectItem key={item} value={item}>
                        {item}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 border-b px-4 py-2">
              <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Patterns
              </h2>
              <Badge variant="outline">
                {formatNumber(filteredPatterns.length)} of{" "}
                {formatNumber(PATTERNS.length)}
              </Badge>
            </div>

            {filteredPatterns.length === 0 ? (
              <p className="px-4 py-6 text-center text-xs leading-relaxed text-muted-foreground">
                No patterns match your search and category filters. Clear the
                search or choose All categories to see every pattern.
              </p>
            ) : (
              <ul
                aria-label="Curated regex patterns"
                className="max-h-[26rem] min-w-0 divide-y overflow-y-auto"
              >
                {filteredPatterns.map((item) => {
                  const active = item.id === selectedId;
                  return (
                    <li key={item.id} className="min-w-0">
                      <button
                        type="button"
                        aria-pressed={active}
                        onClick={() => handleSelectPattern(item.id)}
                        className={cn(
                          "w-full min-w-0 px-4 py-3 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-ring/50",
                          active && "bg-muted/60",
                        )}
                      >
                        <span className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                          <span className="min-w-0 break-words text-sm font-medium">
                            {item.name}
                          </span>
                          <Badge variant="secondary">{item.category}</Badge>
                        </span>
                        <code className="mt-1.5 block min-w-0 max-w-full overflow-x-auto whitespace-pre rounded bg-muted/60 px-2 py-1 font-mono text-[11px]">
                          {item.pattern}
                        </code>
                        <span className="mt-1 block font-mono text-[10px] text-muted-foreground">
                          Flags: {item.flags || "(none)"}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <div className="min-w-0 space-y-4">
            {selected ? (
              <section className="min-w-0 overflow-hidden rounded-2xl border bg-card">
                <header className="border-b px-4 py-3">
                  <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                    <h2 className="min-w-0 break-words text-sm font-semibold">
                      {selected.name}
                    </h2>
                    <Badge variant="secondary">{selected.category}</Badge>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    {selected.description}
                  </p>
                </header>

                <div className="space-y-2 border-b px-4 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Pattern
                    </h3>
                    <CopyButton
                      text={selected.pattern}
                      label="Copy pattern"
                    />
                  </div>
                  <div className="min-w-0 max-w-full overflow-x-auto rounded-lg border bg-muted/30 px-3 py-2">
                    <code className="whitespace-pre font-mono text-xs">
                      {selected.pattern}
                    </code>
                  </div>
                  <p className="font-mono text-[11px] text-muted-foreground">
                    Flags: {selected.flags || "(none)"}
                  </p>
                </div>

                <div className="space-y-3 px-4 py-3">
                  <div className="min-w-0">
                    <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Caveats
                    </h3>
                    <p className="mt-1 flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
                      <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                      <span className="min-w-0 break-words">
                        {selected.caveats}
                      </span>
                    </p>
                  </div>

                  <div className="min-w-0">
                    <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Example matches
                    </h3>
                    <ul className="mt-1.5 flex flex-wrap gap-1.5">
                      {selected.matches.map((value, index) => (
                        <li key={`match-${index}-${value}`} className="min-w-0 max-w-full">
                          <Badge
                            variant="secondary"
                            className="h-auto max-w-full whitespace-normal break-all rounded-xl py-0.5 font-mono text-[11px] font-normal"
                          >
                            {value}
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="min-w-0">
                    <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Example non-matches
                    </h3>
                    <ul className="mt-1.5 flex flex-wrap gap-1.5">
                      {selected.nonMatches.map((value, index) => (
                        <li key={`non-match-${index}-${value}`} className="min-w-0 max-w-full">
                          <Badge
                            variant="outline"
                            className="h-auto max-w-full whitespace-normal break-all rounded-xl py-0.5 font-mono text-[11px] font-normal text-muted-foreground"
                          >
                            {value}
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </section>
            ) : (
              <section className="rounded-2xl border bg-muted/20 p-6 text-center">
                <p className="text-xs text-muted-foreground">
                  Select a pattern from the list to see its details.
                </p>
              </section>
            )}
            <section className="min-w-0 overflow-hidden rounded-2xl border bg-card">
              <div className="border-b px-4 py-3">
                <Label
                  htmlFor="rl-sample"
                  className="text-xs font-medium uppercase tracking-wide text-muted-foreground"
                >
                  Sample text
                </Label>
                <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                  Paste text to test against{" "}
                  {selected ? `"${selected.name}"` : "the selected pattern"}. Up
                  to {SAMPLE_MAX_KB} KB ({formatNumber(MAX_SAMPLE_BYTES)} bytes)
                  of sample text; the first {formatNumber(MAX_MATCHES)} matches
                  are listed.
                </p>
              </div>

              <Textarea
                id="rl-sample"
                value={sample}
                onChange={(event) => handleSampleChange(event.target.value)}
                placeholder="Paste sample text here..."
                spellCheck={false}
                className="min-h-[160px] resize-y rounded-none border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3">
                <p className="font-mono text-[11px] text-muted-foreground">
                  {formatNumber(sample.length)} characters
                  {sample.length === 0
                    ? " - sample is empty"
                    : ` - ${SAMPLE_MAX_KB} KB max`}
                </p>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleTestSample}
                  disabled={!selected}
                >
                  <ScanText aria-hidden />
                  Test sample
                </Button>
              </div>

              <div className="border-t px-4 py-3" aria-live="polite">
                {testState.kind === "idle" ? (
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {sample.length === 0
                      ? "Sample text is empty. Paste an example before choosing Test sample."
                      : `Choose Test sample to match "${selected?.name ?? "this pattern"}" in your browser. The pattern runs against the sample in the engine, capped at ${formatNumber(MAX_MATCHES)} listed matches.`}
                  </p>
                ) : testState.kind === "empty" ? (
                  <p
                    role="status"
                    className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-800 dark:text-amber-300"
                  >
                    Sample text is empty. Paste some text to test this pattern.
                  </p>
                ) : testState.result.state === "too-large" ? (
                  <div
                    role="alert"
                    className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs leading-relaxed text-destructive"
                  >
                    <p className="flex items-center gap-2 font-medium">
                      <TriangleAlert className="size-4 shrink-0" aria-hidden />
                      Sample is too large
                    </p>
                    <p className="mt-1">
                      The sample is {formatNumber(testState.result.byteLength)}{" "}
                      bytes, which exceeds the{" "}
                      {formatNumber(testState.result.maxBytes)}-byte (
                      {SAMPLE_MAX_KB} KB) limit. Nothing was matched.
                    </p>
                  </div>
                ) : testState.result.state === "unknown-pattern" ? (
                  <div
                    role="alert"
                    className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs leading-relaxed text-destructive"
                  >
                    <p className="flex items-center gap-2 font-medium">
                      <TriangleAlert className="size-4 shrink-0" aria-hidden />
                      Pattern not found
                    </p>
                    <p className="mt-1">
                      This pattern is not available in the library. Choose a
                      different pattern and try again.
                    </p>
                  </div>
                ) : (
                  <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-medium">
                        {formatNumber(testState.result.total)}{" "}
                        {testState.result.total === 1 ? "match" : "matches"}
                      </p>
                      {testState.result.truncated ? (
                        <Badge variant="secondary">
                          Showing first {formatNumber(MAX_MATCHES)}
                        </Badge>
                      ) : null}
                    </div>

                    {testState.result.truncated ? (
                      <p className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-[11px] leading-relaxed text-amber-800 dark:text-amber-300">
                        The match list is capped at{" "}
                        {formatNumber(MAX_MATCHES)} matches. Showing the first{" "}
                        {formatNumber(testState.result.matches.length)} of{" "}
                        {formatNumber(testState.result.total)} matches in the
                        sample.
                      </p>
                    ) : null}

                    {testState.result.matches.length === 0 ? (
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        No matches were found in this sample.
                      </p>
                    ) : (
                      <ul
                        aria-label="Pattern matches"
                        className="max-h-72 min-w-0 space-y-1 overflow-y-auto"
                      >
                        {testState.result.matches.map((match, index) => (
                          <li
                            key={`${match.index}-${index}`}
                            className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5 rounded-lg border bg-muted/20 px-2.5 py-1.5"
                          >
                            <code className="min-w-0 max-w-full overflow-x-auto whitespace-pre font-mono text-xs">
                              {match.value === ""
                                ? "(empty match)"
                                : match.value}
                            </code>
                            <span className="ml-auto shrink-0 font-mono text-[10px] text-muted-foreground">
                              index {formatNumber(match.index)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            </section>
          </div>
        </div>
      </div>

      <div
        role="tabpanel"
        id="rl-panel-explainer"
        aria-labelledby="rl-tab-explainer"
        tabIndex={0}
        hidden={tab !== "explainer"}
        className="min-w-0 space-y-4 outline-none"
      >
        <section className="min-w-0 overflow-hidden rounded-2xl border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
            <h2 className="text-sm font-semibold">Static regex explainer</h2>
            <CopyButton text={explanationText} label="Copy explanation" />
          </div>

          <div className="space-y-3 p-4">
            <p className="flex items-start gap-2 rounded-xl border border-blue-500/30 bg-blue-500/10 px-3 py-2 text-xs leading-relaxed text-blue-800 dark:text-blue-300">
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>
                The explainer reads the pattern statically and never runs it.
                Tokens, flags, stats, and warnings are produced by parsing the
                text, not by compiling or executing the regex.
              </span>
            </p>

            <div className="grid min-w-0 gap-3 sm:grid-cols-[minmax(0,1fr)_11rem]">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label
                    htmlFor="rl-regex"
                    className="text-xs font-medium uppercase tracking-wide text-muted-foreground"
                  >
                    Regex
                  </Label>
                  <span className="font-mono text-[10px] text-muted-foreground">
                    {formatNumber(regex.length)} /{" "}
                    {formatNumber(MAX_PATTERN_LENGTH)} characters
                  </span>
                </div>
                <Input
                  id="rl-regex"
                  value={regex}
                  onChange={(event) => handleRegexChange(event.target.value)}
                  maxLength={MAX_PATTERN_LENGTH}
                  spellCheck={false}
                  autoCapitalize="off"
                  autoCorrect="off"
                  placeholder="e.g. \\d{4}-\\d{2}-\\d{2}"
                  className="mt-1.5 font-mono text-xs"
                />
                <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                  Up to {formatNumber(MAX_PATTERN_LENGTH)} characters. The
                  pattern is parsed as text and is not executed.
                </p>
              </div>

              <div className="min-w-0">
                <Label
                  htmlFor="rl-flags"
                  className="text-xs font-medium uppercase tracking-wide text-muted-foreground"
                >
                  Flags
                </Label>
                <Input
                  id="rl-flags"
                  value={flags}
                  onChange={(event) => handleFlagsChange(event.target.value)}
                  spellCheck={false}
                  autoCapitalize="off"
                  autoCorrect="off"
                  placeholder="gimsuy"
                  className="mt-1.5 font-mono text-xs"
                />
                <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                  Letters such as g, i, m, s, u, d, and y; each flag at most
                  once.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                The explanation is computed in your browser and runs in your
                browser only as static analysis.
              </p>
              <Button type="button" size="sm" onClick={handleExplain}>
                <BookOpen aria-hidden />
                Explain
              </Button>
            </div>
          </div>
        </section>
        {explainResult === null ? (
          <section className="rounded-2xl border bg-muted/20 p-6 text-center">
            <BookOpen
              className="mx-auto size-6 text-muted-foreground"
              aria-hidden
            />
            <h2 className="mt-2 text-sm font-medium">No explanation yet</h2>
            <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
              Enter a regex and optional flags above, then choose Explain to see
              a summary, token-by-token breakdown, explained flags, and ReDoS
              warnings. The pattern is never executed.
            </p>
          </section>
        ) : !explainResult.ok ? (
          <section
            role="alert"
            className="rounded-2xl border border-destructive/40 bg-destructive/10 p-4 text-xs leading-relaxed text-destructive"
          >
            <p className="flex items-center gap-2 font-medium">
              <TriangleAlert className="size-4 shrink-0" aria-hidden />
              Could not explain this pattern
            </p>
            <p className="mt-1 break-words">{explainResult.message}</p>
            <p className="mt-1 font-mono text-[11px]">
              Problem at index {formatNumber(explainResult.index)}
            </p>
          </section>
        ) : (
          <div className="min-w-0 space-y-4">
            <section className="min-w-0 overflow-hidden rounded-2xl border bg-card">
              <header className="border-b px-4 py-3">
                <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Explanation summary
                </h2>
              </header>
              <p className="px-4 py-3 text-sm leading-relaxed">
                {explainResult.summary}
              </p>
              <p className="border-t px-4 py-2 font-mono text-[11px] text-muted-foreground">
                Tokens: {formatNumber(explainResult.stats.tokens)} | Groups:{" "}
                {formatNumber(explainResult.stats.groups)} | Character classes:{" "}
                {formatNumber(explainResult.stats.charClasses)} | Quantifiers:{" "}
                {formatNumber(explainResult.stats.quantifiers)} | Length:{" "}
                {formatNumber(explainResult.stats.length)}
              </p>
            </section>

            {explainResult.flagsExplained.length > 0 ? (
              <section className="min-w-0 overflow-hidden rounded-2xl border bg-card">
                <header className="border-b px-4 py-3">
                  <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Flags explained
                  </h2>
                </header>
                <ul className="divide-y">
                  {explainResult.flagsExplained.map((item) => (
                    <li
                      key={item.flag}
                      className="flex min-w-0 items-baseline gap-2 px-4 py-2 text-xs"
                    >
                      <code className="shrink-0 rounded bg-muted px-1.5 py-0.5 font-mono">
                        {item.flag}
                      </code>
                      <span className="min-w-0 break-words">{item.meaning}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {explainResult.warnings.length > 0 ? (
              <section
                aria-label="Warnings"
                className={cn(
                  "min-w-0 rounded-2xl border p-4 text-xs leading-relaxed",
                  hasRedosWarning
                    ? "border-destructive/50 bg-destructive/10 text-destructive"
                    : "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300",
                )}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <p className="flex items-center gap-2 font-medium">
                    <TriangleAlert className="size-4 shrink-0" aria-hidden />
                    Warnings
                  </p>
                  {hasRedosWarning ? (
                    <Badge variant="destructive">ReDoS risk</Badge>
                  ) : null}
                </div>
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  {explainResult.warnings.map((warning, index) => (
                    <li
                      key={`${index}-${warning}`}
                      className={cn(
                        "break-words",
                        isRedosWarning(warning) && "font-semibold",
                      )}
                    >
                      {warning}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            <section className="min-w-0 overflow-hidden rounded-2xl border bg-card">
              <header className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
                <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Tokens
                </h2>
                <Badge variant="outline">
                  {formatNumber(explainResult.tokens.length)}
                </Badge>
              </header>

              {explainResult.tokens.length === 0 ? (
                <p className="px-4 py-4 text-xs leading-relaxed text-muted-foreground">
                  This pattern has no tokens because it is empty.
                </p>
              ) : (
                <div className="min-w-0 max-w-full overflow-auto">
                  <table className="w-full min-w-[34rem] text-left text-xs">
                    <caption className="sr-only">
                      Regex tokens with index, token, kind, and explanation
                    </caption>
                    <thead className="sticky top-0 bg-muted/90 text-[10px] uppercase tracking-wide text-muted-foreground">
                      <tr>
                        <th scope="col" className="px-3 py-2 font-medium">
                          Index
                        </th>
                        <th scope="col" className="px-3 py-2 font-medium">
                          Token
                        </th>
                        <th scope="col" className="px-3 py-2 font-medium">
                          Kind
                        </th>
                        <th scope="col" className="px-3 py-2 font-medium">
                          Explanation
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {explainResult.tokens.map((token, index) => (
                        <tr
                          key={`${token.index}-${index}`}
                          className="border-t"
                        >
                          <td className="whitespace-nowrap px-3 py-1.5 font-mono">
                            {token.index}
                          </td>
                          <td className="px-3 py-1.5">
                            <code className="block whitespace-pre font-mono">
                              {token.text}
                            </code>
                          </td>
                          <td className="whitespace-nowrap px-3 py-1.5 text-muted-foreground">
                            {token.kind}
                          </td>
                          <td className="break-words px-3 py-1.5">
                            {token.explanation}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <p className="flex items-start gap-2 border-t px-4 py-2 text-[11px] leading-relaxed text-muted-foreground">
                <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                Token indexes are offsets into the pattern text. The explainer
                never compiles or runs the pasted regex.
              </p>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}