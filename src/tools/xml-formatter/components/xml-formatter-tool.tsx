"use client";

import * as React from "react";
import {
  Braces,
  CheckCircle2,
  Eraser,
  Minimize2,
  Play,
  Search,
} from "lucide-react";
import {
  evaluateXPath,
  formatXml,
  minifyXml,
  validateXml,
  type FormatMode,
  type IndentOption,
  type ValidationIssue,
  type XPathEvaluation,
} from "../engine";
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
import { DownloadButton } from "@/components/shared/download-button";
import { FileTextLoader } from "@/components/tools/file-text-loader";

const SAMPLE =
  '<catalog><book id="b1"><title>Dune</title><author>Frank Herbert</author></book><book id="b2"><title>Kindred</title><author>Octavia E. Butler</author></book></catalog>';

export default function XmlFormatterTool() {
  const [input, setInput] = React.useState("");
  const [indent, setIndent] = React.useState<IndentOption>("2");
  const [output, setOutput] = React.useState("");
  const [outputName, setOutputName] = React.useState("formatted.xml");
  const [issues, setIssues] = React.useState<ValidationIssue[]>([]);
  const [status, setStatus] = React.useState<string | null>(null);
  const [xpath, setXpath] = React.useState("//book/title/text()");
  const [evaluation, setEvaluation] = React.useState<XPathEvaluation | null>(null);
  const [xpathError, setXpathError] = React.useState<string | null>(null);

  function clearResults() {
    setIssues([]);
    setStatus(null);
    setEvaluation(null);
    setXpathError(null);
  }

  function changeInput(value: string) {
    setInput(value);
    setOutput("");
    clearResults();
  }

  function run(mode: FormatMode | "validate") {
    clearResults();
    setOutput("");
    if (mode === "validate") {
      const result = validateXml(input);
      if (result.ok) setStatus("The document is well formed XML.");
      else setIssues(result.issues);
      return;
    }

    const result =
      mode === "minify"
        ? minifyXml(input)
        : formatXml(input, { mode, indent });
    if (result.ok) {
      setOutput(result.output);
      setOutputName(mode === "minify" ? "minified.xml" : "formatted.xml");
      setStatus(
        mode === "minify" ? "Removed formatting whitespace." : "Re-indented the document.",
      );
    } else {
      setIssues(result.issues);
    }
  }

  function runXPath() {
    setXpathError(null);
    setEvaluation(null);
    try {
      const result = evaluateXPath(input, xpath);
      if (result.ok) setEvaluation(result.evaluation);
      else setXpathError(result.error);
    } catch (error) {
      setXpathError(
        error instanceof Error
          ? error.message
          : "The XPath expression could not be evaluated.",
      );
    }
  }

  const resultText = evaluation
    ? evaluation.primitive
      ? evaluation.primitive.value
      : evaluation.matches
          .map((match) => `${match.kind}: ${match.path} = ${match.value}`)
          .join("\n")
    : "";

  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        <Braces className="mt-0.5 size-4 shrink-0" aria-hidden />
        Parsing, indentation, minification, validation, and XPath evaluation run locally in
        this browser tab. The XML and expression are not uploaded.
      </p>

      <div className="flex flex-wrap items-end gap-x-5 gap-y-3 rounded-2xl border bg-card p-3">
        <div className="space-y-1.5">
          <Label htmlFor="xml-indent" className="text-xs text-muted-foreground">
            Indentation
          </Label>
          <Select
            value={indent}
            onValueChange={(value) => setIndent(value as IndentOption)}
          >
            <SelectTrigger id="xml-indent" size="sm" className="min-w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="2">2 spaces</SelectItem>
              <SelectItem value="4">4 spaces</SelectItem>
              <SelectItem value="tab">Tab</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-wrap items-center gap-2 pb-0.5">
          <Button type="button" size="sm" onClick={() => run("format")}>
            <Play aria-hidden />
            Format
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => run("minify")}>
            <Minimize2 aria-hidden />
            Minify
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => run("validate")}>
            <CheckCircle2 aria-hidden />
            Validate
          </Button>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2 pb-0.5">
          <FileTextLoader
            accept=".xml,.txt"
            onText={changeInput}
            className="[&_button]:h-9"
          />
          <Button type="button" variant="ghost" size="sm" onClick={() => changeInput(SAMPLE)}>
            Load sample
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => changeInput("")}
            disabled={!input}
            aria-label="Clear XML input"
          >
            <Eraser aria-hidden />
          </Button>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <section className="overflow-hidden rounded-2xl border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
            <Label htmlFor="xml-input" className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              XML input
            </Label>
            <span className="font-mono text-[11px] text-muted-foreground">
              {input.length.toLocaleString("en-US")} characters
            </span>
          </div>
          <Textarea
            id="xml-input"
            value={input}
            onChange={(event) => changeInput(event.target.value)}
            placeholder="Paste an XML document here..."
            className="min-h-96 resize-y rounded-none border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
            spellCheck={false}
            aria-label="XML input"
          />
        </section>

        <section className="flex flex-col overflow-hidden rounded-2xl border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
            <Label htmlFor="xml-output" className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Formatted output
            </Label>
            <div className="flex items-center gap-2">
              <CopyButton text={output} label="Copy XML" />
              <DownloadButton text={output} filename={outputName} label="Download XML" />
            </div>
          </div>
          <Textarea
            id="xml-output"
            readOnly
            value={output}
            placeholder="Choose Format or Minify to produce XML output."
            className="min-h-96 resize-y rounded-none border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
            spellCheck={false}
            aria-label="Formatted XML output"
          />
          <div className="border-t px-4 py-2 text-[11px] text-muted-foreground">
            {output
              ? output.length.toLocaleString("en-US") + " output characters"
              : "No output yet."}
          </div>
        </section>
      </div>

      {issues.length > 0 ? (
        <section
          role="alert"
          className="rounded-2xl border border-destructive/40 bg-destructive/10 px-4 py-3"
        >
          <h2 className="text-xs font-semibold uppercase tracking-wide text-destructive">
            Parser issues
          </h2>
          <ul className="mt-2 space-y-1 text-xs leading-relaxed text-destructive">
            {issues.map((issue, index) => (
              <li key={index} className="font-mono break-words">
                {issue.line !== null ? `Line ${issue.line}, column ${issue.column ?? "?"}: ` : ""}
                {issue.message}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <p aria-live="polite" className="text-xs leading-relaxed text-muted-foreground">
        {status ?? "No operation has run yet."}
      </p>

      <section className="rounded-2xl border bg-card p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-64 flex-1 space-y-1.5">
            <Label htmlFor="xml-xpath" className="text-xs text-muted-foreground">
              XPath 1.0 expression
            </Label>
            <Input
              id="xml-xpath"
              value={xpath}
              onChange={(event) => setXpath(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") runXPath();
              }}
              placeholder="//book/title/text()"
              className="h-9 font-mono text-xs"
              spellCheck={false}
            />
          </div>
          <Button type="button" onClick={runXPath} disabled={!input.trim() || !xpath.trim()}>
            <Search aria-hidden />
            Evaluate XPath
          </Button>
        </div>

        {xpathError ? (
          <p className="mt-3 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs leading-relaxed text-destructive">
            {xpathError}
          </p>
        ) : null}

        {evaluation ? (
          <div className="mt-3 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">
                {evaluation.total === 0
                  ? "No matches."
                  : `${evaluation.count.toLocaleString("en-US")} of ${evaluation.total.toLocaleString("en-US")} result${evaluation.total === 1 ? "" : "s"} shown.`}
                {evaluation.truncated ? " Display is capped at 200 matches." : ""}
              </p>
              <CopyButton text={resultText} label="Copy results" />
            </div>

            {evaluation.primitive ? (
              <div className="rounded-xl border bg-muted/30 px-3 py-2">
                <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
                  {evaluation.primitive.kind}
                </p>
                <p className="mt-1 break-words font-mono text-xs">{evaluation.primitive.value}</p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="bg-muted/40 text-[10px] uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 font-medium">Kind</th>
                      <th className="px-3 py-2 font-medium">Name</th>
                      <th className="px-3 py-2 font-medium">Path</th>
                      <th className="px-3 py-2 font-medium">Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {evaluation.matches.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-3 py-6 text-center text-muted-foreground">
                          The expression returned an empty node set.
                        </td>
                      </tr>
                    ) : (
                      evaluation.matches.map((match, index) => (
                        <tr key={`${match.path}-${index}`}>
                          <td className="px-3 py-2 align-top font-mono text-[11px]">{match.kind}</td>
                          <td className="px-3 py-2 align-top font-mono text-[11px]">{match.name}</td>
                          <td className="max-w-56 break-all px-3 py-2 align-top font-mono text-[11px]">{match.path}</td>
                          <td className="min-w-56 whitespace-pre-wrap break-all px-3 py-2 align-top font-mono text-[11px]">{match.value}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : (
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
            Run an expression to inspect elements, attributes, text nodes, comments, CDATA,
            processing instructions, or primitive string, number, and boolean results.
          </p>
        )}
      </section>
    </div>
  );
}