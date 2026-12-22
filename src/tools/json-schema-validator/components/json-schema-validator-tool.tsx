"use client";

import * as React from "react";
import {
  CircleCheck,
  CircleX,
  Eraser,
  FileCheck2,
  Play,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import {
  validateJsonSchema,
  type JsonSchemaDraft,
  type ValidationReport,
  type ValidationStatus,
} from "../engine/validator";
import { Button } from "@/components/ui/button";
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
import { FileTextLoader } from "@/components/tools/file-text-loader";

const SAMPLE_SCHEMA = JSON.stringify(
  {
    type: "object",
    properties: {
      name: { type: "string" },
      age: { type: "integer", minimum: 18 },
      email: { type: "string", format: "email" },
      role: { type: "string", enum: ["admin", "editor"] },
    },
    required: ["name", "age"],
    additionalProperties: false,
  },
  null,
  2,
);

const SAMPLE_PAYLOAD = JSON.stringify(
  { name: "Ada", age: 17, email: "not-an-email", role: "owner" },
  null,
  2,
);

const STATUS_LABELS: Record<ValidationStatus, string> = {
  valid: "Valid",
  invalid: "Invalid",
  "schema-error": "Schema error",
  "payload-error": "Payload error",
};

function statusClasses(status: ValidationStatus): string {
  if (status === "valid") {
    return "border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300";
  }
  if (status === "invalid") {
    return "border-destructive/40 bg-destructive/10 text-destructive";
  }
  return "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300";
}

function formatParams(params: Record<string, unknown>): string {
  const entries = Object.entries(params);
  if (entries.length === 0) return "-";
  return entries
    .map(([key, value]) => {
      const rendered =
        typeof value === "string" ? value : JSON.stringify(value) ?? String(value);
      return `${key}: ${rendered}`;
    })
    .join(", ");
}

export default function JsonSchemaValidatorTool() {
  const [schema, setSchema] = React.useState("");
  const [payload, setPayload] = React.useState("");
  const [draft, setDraft] = React.useState<JsonSchemaDraft>("draft-07");
  const [report, setReport] = React.useState<ValidationReport | null>(null);
  const [running, setRunning] = React.useState(false);
  const [runError, setRunError] = React.useState("");

  const resetReport = React.useCallback(() => {
    setReport(null);
    setRunError("");
  }, []);

  async function runValidation() {
    setRunning(true);
    setRunError("");
    try {
      const result = await validateJsonSchema(schema, payload, draft);
      setReport(result);
    } catch (error) {
      setReport(null);
      setRunError(
        error instanceof Error ? error.message : "Validation could not run.",
      );
    } finally {
      setRunning(false);
    }
  }

  function loadSample() {
    setSchema(SAMPLE_SCHEMA);
    setPayload(SAMPLE_PAYLOAD);
    resetReport();
  }

  function clearAll() {
    setSchema("");
    setPayload("");
    resetReport();
  }

  const summary = React.useMemo(() => {
    if (!report) return "";
    const lines = [
      "JSON Schema Validator report",
      `Draft: ${report.draftLabel}`,
      `Status: ${STATUS_LABELS[report.status]}`,
      `Errors: ${report.errorCount}`,
    ];
    if (report.inputError) {
      lines.push(
        `${report.inputError.source} JSON: ${report.inputError.message} (line ${
          report.inputError.line
        }, column ${report.inputError.column})`,
      );
    }
    if (report.schemaError) {
      lines.push(
        `Schema: ${report.schemaError.message}${
          report.schemaError.path ? ` (${report.schemaError.path})` : ""
        }`,
      );
    }
    for (const warning of report.warnings) lines.push(`Notice: ${warning}`);
    for (const error of report.errors) {
      lines.push(
        `${error.instancePath || "/"} [${error.keyword}] ${error.message} (${
          error.schemaPath
        }; ${formatParams(error.params)})`,
      );
    }
    if (report.truncationNote) lines.push(report.truncationNote);
    return lines.join("\n");
  }, [report]);

  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
        Schemas and payloads are parsed, compiled, and validated in your browser
        with Ajv. Nothing is uploaded.
      </p>

      <div className="flex flex-wrap items-end gap-x-5 gap-y-3 rounded-lg border bg-card p-3">
        <div className="space-y-1.5">
          <Label htmlFor="jsv-draft" className="text-xs text-muted-foreground">
            Schema draft
          </Label>
          <Select
            value={draft}
            onValueChange={(value) => {
              setDraft(value as JsonSchemaDraft);
              resetReport();
            }}
          >
            <SelectTrigger id="jsv-draft" size="sm" className="min-w-52">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="draft-07">JSON Schema draft-07</SelectItem>
              <SelectItem value="2020-12">JSON Schema 2020-12</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-2 pb-0.5">
          <Button variant="ghost" size="sm" onClick={loadSample}>
            Load sample
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={clearAll}
            disabled={!schema && !payload}
            aria-label="Clear schema and payload"
          >
            <Eraser aria-hidden />
          </Button>
          <Button
            size="sm"
            onClick={runValidation}
            disabled={running || schema.trim() === "" || payload.trim() === ""}
          >
            <Play aria-hidden />
            {running ? "Validating…" : "Validate"}
          </Button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="flex flex-col rounded-xl border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
            <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              JSON Schema
            </span>
            <FileTextLoader
              label="Open schema"
              accept=".json,application/json"
              onText={(text) => {
                setSchema(text);
                resetReport();
              }}
            />
          </div>
          <Textarea
            value={schema}
            onChange={(event) => {
              setSchema(event.target.value);
              resetReport();
            }}
            placeholder='{"type":"object","properties":{...}}'
            className="h-[360px] resize-none rounded-b-xl border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
            spellCheck={false}
            aria-label="JSON Schema"
          />
        </div>

        <div className="flex flex-col rounded-xl border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
            <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              JSON payload
            </span>
            <FileTextLoader
              label="Open payload"
              accept=".json,application/json"
              onText={(text) => {
                setPayload(text);
                resetReport();
              }}
            />
          </div>
          <Textarea
            value={payload}
            onChange={(event) => {
              setPayload(event.target.value);
              resetReport();
            }}
            placeholder='{"name":"Ada"}'
            className="h-[360px] resize-none rounded-b-xl border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
            spellCheck={false}
            aria-label="JSON payload"
          />
        </div>
      </div>

      {runError ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {runError}
        </p>
      ) : null}

      <section className="rounded-xl border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
          <span className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            <FileCheck2 className="size-3.5" aria-hidden />
            Validation report
          </span>
          <CopyButton text={summary} label="Copy report" />
        </div>

        {!report ? (
          <p className="px-3 py-8 text-center text-xs text-muted-foreground">
            Paste a schema and payload, choose a draft, then select Validate.
          </p>
        ) : (
          <div className="space-y-3 p-3">
            <div
              className={`flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-xs ${statusClasses(
                report.status,
              )}`}
            >
              {report.status === "valid" ? (
                <CircleCheck className="size-4" aria-hidden />
              ) : report.status === "invalid" ? (
                <CircleX className="size-4" aria-hidden />
              ) : (
                <TriangleAlert className="size-4" aria-hidden />
              )}
              <span className="font-semibold">
                {STATUS_LABELS[report.status]}
              </span>
              <span>{report.draftLabel}</span>
              <span className="ml-auto font-mono">
                {report.errorCount}{" "}
                {report.errorCount === 1 ? "error" : "errors"}
              </span>
            </div>

            {report.inputError ? (
              <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
                {report.inputError.source === "schema" ? "Schema" : "Payload"}{" "}
                JSON: {report.inputError.message} (line {report.inputError.line},
                column {report.inputError.column})
              </p>
            ) : null}

            {report.schemaError ? (
              <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
                <p className="font-medium">{report.schemaError.message}</p>
                {report.schemaError.path ? (
                  <p className="mt-1 font-mono break-all">
                    Path: {report.schemaError.path}
                  </p>
                ) : null}
              </div>
            ) : null}

            {report.warnings.length > 0 ? (
              <div className="space-y-1 rounded-lg border bg-muted/30 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
                {report.warnings.map((warning, index) => (
                  <p key={`${warning}-${index}`}>{warning}</p>
                ))}
              </div>
            ) : null}

            {report.errors.length > 0 ? (
              <div className="overflow-auto rounded-lg border">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="bg-muted/50 text-[10px] uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 font-medium">Instance path</th>
                      <th className="px-3 py-2 font-medium">Keyword</th>
                      <th className="px-3 py-2 font-medium">Message</th>
                      <th className="px-3 py-2 font-medium">Schema path</th>
                      <th className="px-3 py-2 font-medium">Params</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.errors.map((error, index) => (
                      <tr
                        key={`${error.instancePath}-${error.schemaPath}-${error.keyword}-${index}`}
                        className="border-t align-top"
                      >
                        <td className="px-3 py-2 font-mono break-all">
                          {error.instancePath || "/"}
                        </td>
                        <td className="px-3 py-2 font-mono">
                          {error.keyword}
                        </td>
                        <td className="px-3 py-2">{error.message}</td>
                        <td className="px-3 py-2 font-mono break-all text-muted-foreground">
                          {error.schemaPath}
                        </td>
                        <td className="px-3 py-2 font-mono break-all text-muted-foreground">
                          {formatParams(error.params)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}

            {report.truncationNote ? (
              <p className="text-[11px] text-amber-700 dark:text-amber-400">
                {report.truncationNote}
              </p>
            ) : null}

            {report.status === "valid" ? (
              <p className="text-xs text-emerald-700 dark:text-emerald-400">
                The payload satisfies the schema. Review any format notices above
                before treating this as full format validation.
              </p>
            ) : null}
          </div>
        )}
      </section>
    </div>
  );
}