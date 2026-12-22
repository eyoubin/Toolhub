"use client";

import * as React from "react";
import { Eraser, Play, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CopyButton } from "@/components/shared/copy-button";
import { DownloadButton } from "@/components/shared/download-button";
import { FileTextLoader, formatBytes } from "@/components/tools/file-text-loader";
import {
  MAX_INPUT_BYTES,
  MAX_MATCHES,
  evaluateJsonPath,
  inputByteLength,
  type JsonPathEvaluation,
} from "../engine/jsonpath";

const SAMPLE = `{
  "store": {
    "book": [
      {
        "category": "reference",
        "author": "Nigel Rees",
        "title": "Sayings of the Century",
        "price": 8.95
      },
      {
        "category": "fiction",
        "author": "Evelyn Waugh",
        "title": "Sword of Honour",
        "price": 12.99
      },
      {
        "category": "fiction",
        "author": "Herman Melville",
        "title": "Moby Dick",
        "isbn": "0-553-21311-3",
        "price": 8.99
      },
      {
        "category": "fiction",
        "author": "J. R. R. Tolkien",
        "title": "The Lord of the Rings",
        "isbn": "0-395-19395-8",
        "price": 22.99
      }
    ],
    "bicycle": {
      "color": "red",
      "price": 19.95
    }
  }
}`;

const DEFAULT_EXPRESSION = "$.store.book[*].author";

function serializeValue(value: unknown): string {
  try {
    const json = JSON.stringify(value, null, 2);
    return json === undefined ? String(value) : json;
  } catch {
    return String(value);
  }
}

export default function JsonpathTesterTool() {
  const [input, setInput] = React.useState(SAMPLE);
  const [expression, setExpression] = React.useState(DEFAULT_EXPRESSION);
  const [result, setResult] = React.useState<JsonPathEvaluation | null>(null);
  const [evaluating, setEvaluating] = React.useState(false);
  const runRef = React.useRef(0);

  const byteLength = React.useMemo(() => inputByteLength(input), [input]);
  const overLimit = byteLength > MAX_INPUT_BYTES;

  const resultsJson = React.useMemo(() => {
    if (!result || result.status !== "success") return "";
    return JSON.stringify(
      {
        expression: expression.trim(),
        totalMatches: result.totalMatches,
        shownMatches: result.shownMatches,
        truncated: result.truncated,
        warnings: result.warnings,
        matches: result.matches,
      },
      null,
      2,
    );
  }, [result, expression]);

  function resetResult() {
    runRef.current += 1;
    setEvaluating(false);
    setResult(null);
  }

  function changeInput(value: string) {
    setInput(value);
    resetResult();
  }

  function changeExpression(value: string) {
    setExpression(value);
    resetResult();
  }

  async function runEvaluate() {
    const runId = runRef.current + 1;
    runRef.current = runId;
    setEvaluating(true);
    setResult(null);
    try {
      const next = await evaluateJsonPath(input, expression);
      if (runRef.current !== runId) return;
      setResult(next);
    } catch (caught) {
      if (runRef.current !== runId) return;
      setResult({
        status: "invalid-expression",
        message:
          caught instanceof Error && caught.message
            ? caught.message
            : "The expression could not be evaluated.",
      });
    } finally {
      if (runRef.current === runId) setEvaluating(false);
    }
  }

  return (
    <div className="space-y-4">
      <p className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        JSON parsing and JSONPath evaluation run in your browser only. Your JSON, expression, and
        matched results are processed on-device and are not uploaded or retained.
      </p>

      <section className="min-w-0 rounded-2xl border bg-card p-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1 space-y-1.5">
            <Label htmlFor="jp-expression" className="text-xs text-muted-foreground">
              JSONPath expression
            </Label>
            <Input
              id="jp-expression"
              value={expression}
              onChange={(event) => changeExpression(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  void runEvaluate();
                }
              }}
              placeholder="$.store.book[*].author"
              className="h-9 font-mono text-xs"
              spellCheck={false}
              autoComplete="off"
            />
          </div>
          <Button
            type="button"
            size="sm"
            className="h-9 shrink-0"
            onClick={() => void runEvaluate()}
            disabled={evaluating}
          >
            {evaluating ? <Search aria-hidden className="animate-pulse" /> : <Play aria-hidden />}
            {evaluating ? "Evaluating..." : "Evaluate"}
          </Button>
        </div>
        <p className="mt-2 break-words text-[11px] leading-relaxed text-muted-foreground">
          {"Example: $.store.book[?(@.price < 10)].title. Caps: 2 MB JSON input and "}
          {MAX_MATCHES}
          {" displayed matches per evaluation. All matches are counted."}
        </p>
      </section>

      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <section className="min-w-0 overflow-hidden rounded-2xl border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
            <Label
              htmlFor="jp-input"
              className="text-xs font-medium uppercase tracking-wide text-muted-foreground"
            >
              JSON input
            </Label>
            <span
              className={
                overLimit
                  ? "font-mono text-[11px] text-destructive"
                  : "font-mono text-[11px] text-muted-foreground"
              }
            >
              {input.length.toLocaleString("en-US")} characters / {formatBytes(byteLength)}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1 border-b px-2 py-1.5">
            <FileTextLoader
              label="Open .json file"
              accept=".json,application/json"
              maxBytes={MAX_INPUT_BYTES}
              onText={changeInput}
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => changeInput(SAMPLE)}
            >
              Load sample
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => changeInput("")}
              disabled={!input}
              aria-label="Clear JSON input"
            >
              <Eraser aria-hidden />
            </Button>
          </div>
          <Textarea
            id="jp-input"
            value={input}
            onChange={(event) => changeInput(event.target.value)}
            placeholder="Paste a JSON document here, then choose Evaluate."
            className="min-h-80 resize-y rounded-none border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
            spellCheck={false}
            aria-invalid={overLimit}
          />
          {overLimit ? (
            <p role="alert" className="border-t px-3 py-2 text-xs text-destructive">
              This JSON is larger than the 2 MB input cap. Shorten it before evaluating.
            </p>
          ) : null}
        </section>

        <section
          className="flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-card"
          aria-label="JSONPath results"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
            <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Results
            </h2>
            {result && result.status === "success" ? (
              <div className="flex flex-wrap items-center gap-2">
                <CopyButton text={resultsJson} label="Copy results JSON" />
                <DownloadButton
                  text={resultsJson}
                  filename="jsonpath-results.json"
                  label="Download .json"
                />
              </div>
            ) : null}
          </div>

          <div className="min-w-0 flex-1 p-3" aria-live="polite">
            {result === null ? (
              <p className="text-xs leading-relaxed text-muted-foreground">
                {evaluating
                  ? "Evaluating the expression in your browser..."
                  : "Enter JSON and a JSONPath expression, then choose Evaluate. Matches, paths, and values appear here."}
              </p>
            ) : null}

            {result && result.status === "empty-input" ? (
              <p className="rounded-xl border bg-muted/30 px-3 py-3 text-xs leading-relaxed text-muted-foreground">
                No JSON to evaluate. Paste or open a JSON document, then choose Evaluate.
              </p>
            ) : null}

            {result && result.status === "too-large" ? (
              <p
                role="alert"
                className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs leading-relaxed text-destructive"
              >
                The JSON input is {formatBytes(result.byteLength)} (
                {result.byteLength.toLocaleString("en-US")} bytes), which exceeds the{" "}
                {formatBytes(result.maxBytes)} limit ({result.maxBytes.toLocaleString("en-US")}{" "}
                bytes). Shorten the input and try again.
              </p>
            ) : null}

            {result && result.status === "parse-error" ? (
              <p
                role="alert"
                className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs leading-relaxed text-destructive"
              >
                JSON parse error
                {result.line !== null
                  ? " at line " + result.line + ", column " + (result.column ?? "?")
                  : ""}
                : {result.message}
              </p>
            ) : null}

            {result && result.status === "invalid-expression" ? (
              <p
                role="alert"
                className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs leading-relaxed text-destructive"
              >
                Invalid JSONPath expression: {result.message}
              </p>
            ) : null}

            {result && result.status === "success" ? (
              <div className="space-y-3">
                <p className="text-sm font-medium">
                  {result.truncated
                    ? "Showing " +
                      result.shownMatches.toLocaleString("en-US") +
                      " of " +
                      result.totalMatches.toLocaleString("en-US") +
                      " matches"
                    : result.totalMatches.toLocaleString("en-US") +
                      " match" +
                      (result.totalMatches === 1 ? "" : "es")}
                </p>

                {result.warnings.length > 0 ? (
                  <ul className="space-y-1 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
                    {result.warnings.map((warning, index) => (
                      <li key={index}>{warning}</li>
                    ))}
                  </ul>
                ) : null}

                {result.totalMatches === 0 ? (
                  <p className="rounded-xl border bg-muted/30 px-3 py-4 text-xs leading-relaxed text-muted-foreground">
                    The expression is valid and returned 0 matches. Nothing in this JSON satisfied
                    it.
                  </p>
                ) : (
                  <ol className="min-w-0 space-y-2">
                    {result.matches.map((match, index) => (
                      <li
                        key={match.path + "-" + index}
                        className="min-w-0 rounded-xl border bg-background p-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-1">
                          <code className="min-w-0 break-all font-mono text-xs">
                            {match.path}
                          </code>
                          <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                            #{index + 1}
                          </span>
                        </div>
                        <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-lg border bg-muted/30 p-2 font-mono text-xs">
                          {serializeValue(match.value)}
                        </pre>
                      </li>
                    ))}
                  </ol>
                )}

                {result.truncated ? (
                  <p className="text-[11px] leading-relaxed text-muted-foreground">
                    Display is capped at {MAX_MATCHES} matches;{" "}
                    {(result.totalMatches - result.shownMatches).toLocaleString("en-US")} more
                    matched but are not listed.
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        </section>
      </div>

      <section className="min-w-0 rounded-2xl border bg-card px-4 py-3 text-xs leading-relaxed text-muted-foreground">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-foreground">
          Supported JSONPath syntax
        </h2>
        <ul className="mt-2 list-disc space-y-1 pl-4">
          <li>
            Root ($), dot and bracket properties, array indexes including negative indexes, and
            slices.
          </li>
          <li>
            Wildcards (*), unions, recursive descent (..), parent (^), property names (~), and type
            selectors such as @string(), @number(), @object(), @array(), and @boolean().
          </li>
          <li>
            Filter expressions [?(...)] and dynamic property or index expressions [(...)] run
            through the jsonpath-plus safe expression evaluator, which supports comparisons,
            boolean logic, member access, literals, and basic arithmetic without running native
            JavaScript from your expression.
          </li>
          <li>
            Malformed or unsupported expressions return an error instead of a partial result. JSON
            input is capped at 2 MB and results display at most {MAX_MATCHES} matches per
            evaluation, while the total match count is always reported.
          </li>
        </ul>
        <p className="mt-2">
          Evaluated by jsonpath-plus in your browser. Nothing is sent to a server.
        </p>
      </section>
    </div>
  );
}