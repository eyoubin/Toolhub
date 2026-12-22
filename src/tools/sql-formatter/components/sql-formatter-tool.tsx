"use client";

import * as React from "react";
import { Download, Eraser } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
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
import { FileTextLoader, formatBytes } from "@/components/tools/file-text-loader";
import {
  DIALECTS,
  MAX_INPUT_BYTES,
  formatSql,
  type Dialect,
  type FormatResult,
  type Indent,
  type KeywordCase,
} from "../engine";

const KEYWORD_CASE_OPTIONS: ReadonlyArray<{ value: KeywordCase; label: string }> = [
  { value: "upper", label: "UPPERCASE" },
  { value: "lower", label: "lowercase" },
  { value: "preserve", label: "preserve" },
];

const INDENT_OPTIONS: ReadonlyArray<{ value: Indent; label: string }> = [
  { value: "2", label: "2 spaces" },
  { value: "4", label: "4 spaces" },
  { value: "tab", label: "Tab" },
];

function formatBytesExact(bytes: number): string {
  return bytes.toLocaleString("en-US") + " bytes";
}

export default function SqlFormatterTool() {
  const [dialect, setDialect] = React.useState<Dialect>("sql");
  const [keywordCase, setKeywordCase] = React.useState<KeywordCase>("upper");
  const [indent, setIndent] = React.useState<Indent>("2");
  const [input, setInput] = React.useState("");
  const [result, setResult] = React.useState<FormatResult | null>(null);
  const [busy, setBusy] = React.useState(false);
  const requestRef = React.useRef(0);

  function resetForEdit() {
    requestRef.current += 1;
    setResult(null);
    setBusy(false);
  }

  function updateInput(nextInput: string) {
    resetForEdit();
    setInput(nextInput);
  }

  function changeDialect(nextDialect: Dialect) {
    if (nextDialect === dialect) return;
    resetForEdit();
    setDialect(nextDialect);
  }

  function changeKeywordCase(nextKeywordCase: KeywordCase) {
    if (nextKeywordCase === keywordCase) return;
    resetForEdit();
    setKeywordCase(nextKeywordCase);
  }

  function changeIndent(nextIndent: Indent) {
    if (nextIndent === indent) return;
    resetForEdit();
    setIndent(nextIndent);
  }

  const runFormat = React.useCallback(
    async (
      nextInput: string,
      nextDialect: Dialect,
      nextKeywordCase: KeywordCase,
      nextIndent: Indent,
    ) => {
      requestRef.current += 1;
      const requestId = requestRef.current;
      setBusy(true);
      try {
        const nextResult = await formatSql(nextInput, {
          dialect: nextDialect,
          keywordCase: nextKeywordCase,
          indent: nextIndent,
        });
        if (requestRef.current === requestId) {
          setResult(nextResult);
        }
      } catch {
        if (requestRef.current === requestId) {
          setResult({
            status: "format-error",
            message: "Formatting failed unexpectedly. Try again.",
          });
        }
      } finally {
        if (requestRef.current === requestId) {
          setBusy(false);
        }
      }
    },
    [],
  );

  function handleFormat() {
    void runFormat(input, dialect, keywordCase, indent);
  }

  const output = result?.status === "success" ? result.formatted : "";
  const warnings = result?.status === "success" ? result.warnings : [];
  const byteLength = new TextEncoder().encode(input).byteLength;

  function downloadOutput() {
    if (!output) return;
    const blob = new Blob([output], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "formatted.sql";
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success("Downloaded formatted.sql");
  }

  function renderResultMessage() {
    if (!result) return null;
    if (result.status === "too-large") {
      return (
        <p
          role="alert"
          className="min-w-0 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          Input is {formatBytes(result.byteLength)} ({formatBytesExact(result.byteLength)}),
          above the {formatBytes(result.maxBytes)} cap ({formatBytesExact(result.maxBytes)}).
          Nothing was formatted.
        </p>
      );
    }
    if (result.status === "invalid-option") {
      return (
        <p
          role="alert"
          className="min-w-0 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {result.message}
        </p>
      );
    }
    if (result.status === "format-error") {
      return (
        <p
          role="alert"
          className="min-w-0 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs break-words text-destructive"
        >
          {result.message}
        </p>
      );
    }
    return null;
  }

  return (
    <div className="min-w-0 space-y-4">
      <p className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        Formatting runs in your browser. The sql-formatter library is loaded on demand, and
        SQL is not sent to ToolHub or another provider. Formatting does not execute or
        semantically validate SQL; syntax errors are reported instead of reformatted. Input
        is capped at {formatBytes(MAX_INPUT_BYTES)} ({formatBytesExact(MAX_INPUT_BYTES)}).
      </p>

      <div className="flex flex-wrap items-end gap-3 rounded-xl border bg-card p-3">
        <div className="min-w-0 space-y-1.5">
          <Label htmlFor="sql-dialect" className="text-xs text-muted-foreground">
            Dialect
          </Label>
          <Select
            value={dialect}
            onValueChange={(value) => changeDialect(value as Dialect)}
            disabled={busy}
          >
            <SelectTrigger id="sql-dialect" size="sm" className="w-full min-w-40 sm:w-auto">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DIALECTS.map((entry) => (
                <SelectItem key={entry.id} value={entry.id}>
                  {entry.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="min-w-0 space-y-1.5">
          <Label htmlFor="sql-keyword-case" className="text-xs text-muted-foreground">
            Keyword case
          </Label>
          <Select
            value={keywordCase}
            onValueChange={(value) => changeKeywordCase(value as KeywordCase)}
            disabled={busy}
          >
            <SelectTrigger
              id="sql-keyword-case"
              size="sm"
              className="w-full min-w-32 sm:w-auto"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {KEYWORD_CASE_OPTIONS.map((entry) => (
                <SelectItem key={entry.value} value={entry.value}>
                  {entry.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="min-w-0 space-y-1.5">
          <Label htmlFor="sql-indent" className="text-xs text-muted-foreground">
            Indent
          </Label>
          <Select
            value={indent}
            onValueChange={(value) => changeIndent(value as Indent)}
            disabled={busy}
          >
            <SelectTrigger id="sql-indent" size="sm" className="w-full min-w-28 sm:w-auto">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {INDENT_OPTIONS.map((entry) => (
                <SelectItem key={entry.value} value={entry.value}>
                  {entry.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Button
          size="sm"
          className="sm:ml-auto"
          onClick={handleFormat}
          disabled={busy}
          aria-busy={busy}
        >
          {busy ? "Formatting..." : "Format"}
        </Button>
      </div>

      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col rounded-xl border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
            <Label
              htmlFor="sql-input"
              className="text-xs font-medium uppercase tracking-wide text-muted-foreground"
            >
              Input: SQL
            </Label>
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              <FileTextLoader
                accept=".sql,.txt"
                maxBytes={MAX_INPUT_BYTES}
                onText={(text) => updateInput(text)}
                disabled={busy}
              />
              <Button
                size="sm"
                variant="ghost"
                onClick={() => updateInput("")}
                disabled={!input || busy}
              >
                <Eraser aria-hidden />
                Clear
              </Button>
            </div>
          </div>
          <Textarea
            id="sql-input"
            value={input}
            onChange={(event) => updateInput(event.target.value)}
            spellCheck={false}
            placeholder="Paste SQL here..."
            className="h-[360px] resize-none rounded-none border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
            aria-invalid={result?.status === "format-error"}
            aria-describedby="sql-input-count"
          />
          <div
            id="sql-input-count"
            className="flex flex-wrap items-center justify-between gap-2 border-t px-3 py-1.5 text-[11px] text-muted-foreground"
          >
            <span>
              {input.length.toLocaleString("en-US")} chars / {formatBytes(byteLength)} (
              {formatBytesExact(byteLength)})
            </span>
            <span>Limit: {formatBytes(MAX_INPUT_BYTES)}</span>
          </div>
        </div>

        <div className="flex min-w-0 flex-col rounded-xl border bg-card" aria-busy={busy}>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
            <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Output: SQL
            </span>
            <div className="flex items-center gap-1.5">
              <CopyButton text={output} />
              <Button
                size="sm"
                variant="outline"
                onClick={downloadOutput}
                disabled={!output}
              >
                <Download aria-hidden />
                Download .sql
              </Button>
            </div>
          </div>
          {result?.status === "success" ? (
            <div className="min-w-0 max-w-full overflow-x-auto max-h-[480px] overflow-y-auto">
              <pre
                tabIndex={0}
                aria-label="Formatted SQL output"
                className="min-h-[360px] w-max min-w-full whitespace-pre p-3 font-mono text-xs leading-relaxed"
              >
                {output}
              </pre>
            </div>
          ) : (
            <div className="flex min-h-[360px] items-center justify-center p-6 text-center text-xs leading-relaxed text-muted-foreground">
              {result?.status === "empty-input"
                ? "Nothing to format. Type or open a SQL file first."
                : "Formatted SQL appears here. Paste a query and choose Format."}
            </div>
          )}
        </div>
      </div>

      {renderResultMessage()}

      {warnings.length > 0 ? (
        <div
          role="status"
          className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300"
        >
          <p className="font-medium">Warnings</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {warnings.map((warning, index) => (
              <li key={index}>{warning}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}