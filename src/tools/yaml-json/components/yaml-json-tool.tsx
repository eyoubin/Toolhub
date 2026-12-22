"use client";

import * as React from "react";
import { Download, Eraser } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  MAX_ALIAS_COUNT,
  MAX_INPUT_BYTES,
  convert,
  type ConvertResult,
  type Direction,
} from "../engine/convert";

const SAMPLE_YAML =
  "service: toolhub\nports:\n  - 3211\nenabled: true\nlabel: yes\noctal: 0o17";
const SAMPLE_JSON =
  '{\n  "service": "toolhub",\n  "ports": [\n    3211\n  ],\n  "enabled": true\n}';

function formatBytesExact(bytes: number): string {
  return bytes.toLocaleString("en-US") + " bytes";
}

export default function YamlJsonTool() {
  const [direction, setDirection] = React.useState<Direction>("yaml-to-json");
  const [input, setInput] = React.useState<string>(SAMPLE_YAML);
  const [result, setResult] = React.useState<ConvertResult | null>(null);
  const [selectedDocument, setSelectedDocument] = React.useState<number | null>(null);
  const [busy, setBusy] = React.useState(false);
  const requestRef = React.useRef(0);

  function resetForEdit() {
    requestRef.current += 1;
    setResult(null);
    setSelectedDocument(null);
    setBusy(false);
  }

  function updateInput(nextInput: string) {
    resetForEdit();
    setInput(nextInput);
  }

  function changeDirection(nextDirection: Direction) {
    if (nextDirection === direction) return;
    resetForEdit();
    setDirection(nextDirection);
  }

  const runConvert = React.useCallback(
    async (nextDirection: Direction, nextInput: string, documentIndex: number | null) => {
      requestRef.current += 1;
      const requestId = requestRef.current;
      setBusy(true);
      try {
        const nextResult = await convert(
          nextInput,
          nextDirection,
          nextDirection === "yaml-to-json" && documentIndex !== null
            ? { documentIndex }
            : {},
        );
        if (requestRef.current === requestId) {
          setResult(nextResult);
        }
      } catch {
        if (requestRef.current === requestId) {
          setResult({
            status: "parse-error",
            direction: nextDirection,
            message: "Conversion failed unexpectedly.",
            line: null,
            column: null,
            range: null,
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

  function handleConvert() {
    void runConvert(direction, input, selectedDocument);
  }

  function handleDocumentChange(value: string) {
    const index = Number.parseInt(value, 10);
    if (Number.isNaN(index)) return;
    setSelectedDocument(index);
    void runConvert(direction, input, index);
  }

  const output = result?.status === "success" ? result.output : "";
  const warnings = result?.status === "success" ? result.warnings : [];
  const documentCount =
    result?.status === "multiple-documents"
      ? result.documentCount
      : result?.status === "success" &&
          result.direction === "yaml-to-json" &&
          result.documentCount > 1
        ? result.documentCount
        : 0;
  const showDocumentPicker =
    direction === "yaml-to-json" &&
    (result?.status === "multiple-documents" || documentCount > 1);

  function downloadOutput() {
    if (!output) return;
    const extension = direction === "yaml-to-json" ? "json" : "yaml";
    const mime = direction === "yaml-to-json" ? "application/json" : "text/yaml";
    const blob = new Blob([output], { type: mime + ";charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "converted." + extension;
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success("Downloaded converted." + extension);
  }

  function loadSample() {
    updateInput(direction === "yaml-to-json" ? SAMPLE_YAML : SAMPLE_JSON);
  }

  function renderResultMessage() {
    if (!result) return null;
    if (result.status === "empty-input") {
      return (
        <p
          role="status"
          className="rounded-lg border bg-muted/40 px-3 py-2 text-xs text-muted-foreground"
        >
          Nothing to convert. Paste YAML or JSON, or open a local file.
        </p>
      );
    }
    if (result.status === "too-large") {
      return (
        <p
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          Input is {formatBytes(result.byteLength)} ({formatBytesExact(result.byteLength)}),
          above the {formatBytes(result.maxBytes)} cap ({formatBytesExact(result.maxBytes)}).
          Nothing was parsed.
        </p>
      );
    }
    if (result.status === "alias-limit") {
      return (
        <p
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          Alias expansion exceeded the limit of {result.maxAliasCount} aliases. Simplify or
          split the anchors and aliases, then try again.
        </p>
      );
    }
    if (result.status === "parse-error") {
      const location =
        result.line !== null && result.column !== null
          ? "Line " + result.line + ", column " + result.column + ": "
          : "";
      const range = result.range
        ? " (bytes " + result.range.start + "-" + result.range.end + ")"
        : "";
      return (
        <p
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {location}
          {result.message}
          {range}
        </p>
      );
    }
    return null;
  }

  const inputLabel =
    direction === "yaml-to-json" ? "Input: YAML" : "Input: JSON";
  const outputLabel =
    direction === "yaml-to-json" ? "Output: JSON" : "Output: YAML";

  return (
    <div className="space-y-4">
      <p className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        Conversion runs in your browser and nothing leaves your device. Input is capped at
        2 MB ({formatBytesExact(MAX_INPUT_BYTES)}).
      </p>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-3">
        <Tabs
          value={direction}
          onValueChange={(value) => changeDirection(value as Direction)}
        >
          <TabsList aria-label="Conversion direction">
            <TabsTrigger value="yaml-to-json">{"YAML -> JSON"}</TabsTrigger>
            <TabsTrigger value="json-to-yaml">{"JSON -> YAML"}</TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          <FileTextLoader
            accept=".yaml,.yml,.json"
            maxBytes={MAX_INPUT_BYTES}
            onText={(text) => updateInput(text)}
          />
          <Button size="sm" variant="ghost" onClick={loadSample}>
            Load sample
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => updateInput("")}
            disabled={!input}
          >
            <Eraser aria-hidden />
            Clear
          </Button>
          <Button size="sm" onClick={handleConvert} disabled={busy || input.trim() === ""}>
            {busy ? "Converting..." : "Convert"}
          </Button>
        </div>
      </div>

      <div className="space-y-1.5 rounded-xl border bg-card px-3 py-2 text-xs leading-relaxed text-muted-foreground">
        <p className="font-medium text-foreground">YAML 1.2 core schema</p>
        <p>
          Unquoted yes, no, on, and off stay strings; 0o17 is octal 15; timestamps stay
          strings; merge keys ({"<<"}) are not applied and remain a
          literal key. Anchors and aliases resolve with a cap of {MAX_ALIAS_COUNT} aliases.
          Multiple YAML documents are never merged or guessed: select one explicitly.
        </p>
        <p>
          Non-finite numbers (.inf, -.inf, .nan) become null with a warning. JSON input must
          be strict: comments and trailing commas are rejected. Input cap: 2 MB (
          {formatBytesExact(MAX_INPUT_BYTES)}).
        </p>
      </div>

      {showDocumentPicker ? (
        <div className="flex flex-wrap items-end gap-3 rounded-xl border bg-card p-3">
          <div className="space-y-1.5">
            <Label htmlFor="yj-document" className="text-xs text-muted-foreground">
              YAML document
            </Label>
            <Select
              value={selectedDocument === null ? "" : String(selectedDocument)}
              onValueChange={handleDocumentChange}
              disabled={busy}
            >
              <SelectTrigger id="yj-document" size="sm" className="min-w-44">
                <SelectValue placeholder="Select a document" />
              </SelectTrigger>
              <SelectContent>
                {Array.from({ length: documentCount }, (_, index) => (
                  <SelectItem key={index} value={String(index)}>
                    Document {index + 1} of {documentCount}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <p className="text-xs text-muted-foreground" role="status">
            {result?.status === "multiple-documents"
              ? "Found " + documentCount + " YAML documents. Choose one to convert."
              : "Document " +
                ((selectedDocument ?? 0) + 1) +
                " of " +
                documentCount +
                " is shown."}
          </p>
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="flex flex-col rounded-xl border bg-card">
          <div className="flex items-center justify-between border-b px-3 py-2">
            <Label
              htmlFor="yj-input"
              className="text-xs font-medium uppercase tracking-wide text-muted-foreground"
            >
              {inputLabel}
            </Label>
          </div>
          <Textarea
            id="yj-input"
            value={input}
            onChange={(event) => updateInput(event.target.value)}
            spellCheck={false}
            placeholder={
              direction === "yaml-to-json"
                ? "Paste YAML here..."
                : "Paste JSON here..."
            }
            className="h-[420px] resize-none rounded-b-xl border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
            aria-invalid={result?.status === "parse-error"}
          />
        </div>

        <div className="flex flex-col rounded-xl border bg-card" aria-busy={busy}>
          <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
            <Label
              htmlFor="yj-output"
              className="text-xs font-medium uppercase tracking-wide text-muted-foreground"
            >
              {outputLabel}
            </Label>
            <div className="flex items-center gap-1.5">
              <CopyButton text={output} />
              <Button
                size="sm"
                variant="outline"
                onClick={downloadOutput}
                disabled={!output}
              >
                <Download aria-hidden />
                Download
              </Button>
            </div>
          </div>
          <Textarea
            id="yj-output"
            readOnly
            value={output}
            spellCheck={false}
            placeholder="The converted output appears here..."
            className="h-[420px] resize-none rounded-b-xl border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
          />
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
