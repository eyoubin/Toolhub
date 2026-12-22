"use client";

import * as React from "react";
import { Eraser, FileJson, Info, Play, ShieldCheck } from "lucide-react";
import {
  DEFAULT_SEED,
  MAX_ARRAY_ITEMS,
  MAX_DEPTH,
  MAX_NODES,
  MAX_SCHEMA_BYTES,
  generateMock,
  type MockResult,
} from "../engine";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { CopyButton } from "@/components/shared/copy-button";
import { DownloadButton } from "@/components/shared/download-button";
import {
  FileTextLoader,
  formatBytes,
} from "@/components/tools/file-text-loader";

const SCHEMA_MAX_BYTES = MAX_SCHEMA_BYTES;

export default function JsonSchemaMockTool() {
  const [schema, setSchema] = React.useState("");
  const [seed, setSeed] = React.useState(DEFAULT_SEED);
  const [includeOptional, setIncludeOptional] = React.useState(true);
  const [result, setResult] = React.useState<MockResult | null>(null);

  function handleSchemaChange(value: string) {
    setSchema(value);
    setResult(null);
  }

  function handleClear() {
    setSchema("");
    setResult(null);
  }

  function handleGenerate() {
    setResult(
      generateMock(schema, {
        seed,
        includeOptional,
      }),
    );
  }

  const trimmedEmpty = schema.trim() === "";
  const success = result?.state === "success" ? result : null;
  const output = success ? success.output : "";

  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
        Schema parsing and seeded mock generation run entirely in your browser.
        Your schema, seed, and generated data stay on this device and are not
        sent anywhere.
      </p>

      <section className="rounded-2xl border bg-card p-4">
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="jsm-seed" className="text-xs text-muted-foreground">
                Seed
              </Label>
              <Input
                id="jsm-seed"
                value={seed}
                onChange={(event) => setSeed(event.target.value)}
                placeholder={DEFAULT_SEED}
                className="h-9 font-mono text-xs"
                spellCheck={false}
                autoComplete="off"
              />
            </div>
            <div className="flex items-center gap-2 pt-1 sm:pt-5">
              <Switch
                id="jsm-optional"
                checked={includeOptional}
                onCheckedChange={setIncludeOptional}
              />
              <Label htmlFor="jsm-optional" className="text-xs">
                Include optional properties
              </Label>
              <span className="font-mono text-[11px] text-muted-foreground">
                {includeOptional ? "On" : "Off"}
              </span>
            </div>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={handleGenerate}
            disabled={trimmedEmpty}
          >
            <Play aria-hidden />
            Generate
          </Button>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="min-w-0 overflow-hidden rounded-2xl border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
            <Label
              htmlFor="jsm-schema"
              className="text-xs font-medium uppercase tracking-wide text-muted-foreground"
            >
              JSON Schema
            </Label>
            <div className="flex items-center gap-1">
              <FileTextLoader
                accept=".json,application/json"
                maxBytes={SCHEMA_MAX_BYTES}
                onText={handleSchemaChange}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={handleClear}
                disabled={!schema && !result}
                aria-label="Clear schema"
              >
                <Eraser aria-hidden />
              </Button>
            </div>
          </div>
          <Textarea
            id="jsm-schema"
            value={schema}
            onChange={(event) => handleSchemaChange(event.target.value)}
            placeholder="Paste a JSON Schema object, for example { &quot;type&quot;: &quot;object&quot;, &quot;properties&quot;: { ... } }"
            className="min-h-[360px] resize-y rounded-none border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
            spellCheck={false}
            aria-label="JSON Schema"
          />
        </section>

        <section className="flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
            <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Mock JSON
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <CopyButton text={output} label="Copy JSON" />
              <DownloadButton
                text={output}
                filename="mock.json"
                label="Download .json"
              />
            </div>
          </div>

          {trimmedEmpty || result === null || result.state === "empty-input" ? (
            <p className="px-4 py-10 text-center text-xs leading-relaxed text-muted-foreground">
              Paste a JSON Schema on the left, adjust the seed if needed, then
              select Generate. Mock JSON is produced locally and deterministically
              for the same schema and seed.
            </p>
          ) : result.state === "too-large" ? (
            <div
              role="alert"
              className="m-4 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3"
            >
              <p className="flex items-center gap-2 text-xs font-medium text-destructive">
                <FileJson className="size-4" aria-hidden />
                Schema is too large
              </p>
              <p className="mt-2 text-xs leading-relaxed text-destructive">
                The schema is {formatBytes(result.byteLength)}, which is larger
                than the {formatBytes(result.maxBytes)} limit. Reduce the schema
                and try again.
              </p>
            </div>
          ) : result.state === "parse-error" ? (
            <div
              role="alert"
              className="m-4 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3"
            >
              <p className="flex items-center gap-2 text-xs font-medium text-destructive">
                <FileJson className="size-4" aria-hidden />
                Schema could not be parsed
              </p>
              <p className="mt-2 font-mono text-xs leading-relaxed break-words text-destructive">
                Line {result.line}, column {result.column}: {result.message}
              </p>
            </div>
          ) : (
            <div className="flex min-w-0 flex-1 flex-col">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b bg-muted/30 px-4 py-2 text-[11px] text-muted-foreground">
                <span>
                  Seed: <span className="font-mono">{result.seed}</span>
                </span>
                <span>
                  Nodes: <span className="font-mono">{result.usedNodes}</span>
                </span>
              </div>

              {result.warnings.length > 0 ? (
                <div className="mx-4 mt-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3">
                  <p className="flex items-center gap-2 text-xs font-medium text-amber-800 dark:text-amber-300">
                    <Info className="size-4" aria-hidden />
                    Warnings ({result.warnings.length})
                  </p>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
                    {result.warnings.map((warning, index) => (
                      <li key={`${warning}-${index}`}>{warning}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <div className="p-4">
                <div className="min-w-0 max-w-full overflow-x-auto rounded-xl border bg-muted/20">
                  <pre
                    tabIndex={0}
                    aria-label="Generated mock JSON"
                    className="p-3 font-mono text-xs leading-relaxed"
                  >
                    {result.output}
                  </pre>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      <section className="rounded-2xl border bg-card p-4 text-xs leading-relaxed text-muted-foreground">
        <h2 className="text-xs font-medium uppercase tracking-wide text-foreground">
          What is supported
        </h2>
        <p className="mt-2">
          Supported keywords: type, properties, required, items, enum, const,
          default, allOf, anyOf, oneOf (first variant), local $ref, string
          minLength and maxLength, format (email, date, date-time, uri, uuid,
          ipv4), numeric minimum, maximum, exclusiveMinimum, exclusiveMaximum and
          multipleOf, and array minItems and maxItems. Unsupported keywords are
          reported as warnings and ignored, and pattern is not enforced, so
          generated strings may not match a pattern.
        </p>
        <p className="mt-2">
          Limits: schemas up to 512 KB ({formatBytes(SCHEMA_MAX_BYTES)}), maximum
          depth of {MAX_DEPTH}, maximum of {MAX_NODES.toLocaleString("en-US")}{" "}
          nodes, and up to {MAX_ARRAY_ITEMS} array items per array per schema.
          Remote $ref targets are not fetched. Everything runs in your browser.
        </p>
      </section>
    </div>
  );
}