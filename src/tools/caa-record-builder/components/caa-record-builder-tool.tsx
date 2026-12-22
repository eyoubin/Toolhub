"use client";

import * as React from "react";
import { BadgeCheck, Download, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  buildCaaRecords,
  CAA_PRESETS,
  caaRowsToCsv,
  type CaaTableRow,
} from "../engine/build";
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
import { CopyButton } from "@/components/shared/copy-button";
import { DataTable, type DataTableColumn } from "@/components/shared/data-table";

type TagMode = "issue" | "issuewild" | "iodef" | "custom";

interface EditorRow {
  id: number;
  tagMode: TagMode;
  customTag: string;
  flags: string;
  value: string;
}

const VALUE_HINTS: Record<TagMode, string> = {
  issue: "letsencrypt.org, or empty to forbid all issuance",
  issuewild: "letsencrypt.org, or empty to forbid wildcard issuance",
  iodef: "mailto:security@example.com or https://example.com/caa-report",
  custom: "Value for the custom tag",
};

const TAG_LABELS: Record<TagMode, string> = {
  issue: "issue",
  issuewild: "issuewild",
  iodef: "iodef",
  custom: "custom...",
};

export default function CaaRecordBuilderTool() {
  const [domain, setDomain] = React.useState("example.com");
  const [includeComment, setIncludeComment] = React.useState(true);
  const [rows, setRows] = React.useState<EditorRow[]>([
    { id: 0, tagMode: "issue", customTag: "", flags: "0", value: "" },
  ]);
  const nextId = React.useRef(1);

  const result = React.useMemo(
    () =>
      buildCaaRecords({
        domain,
        includeComment,
        records: rows.map((row) => ({
          tag: row.tagMode === "custom" ? row.customTag : row.tagMode,
          flags: row.flags.trim() === "" ? Number.NaN : Number(row.flags),
          value: row.value,
        })),
      }),
    [domain, includeComment, rows],
  );

  function addRow(tagMode: TagMode = "issue") {
    setRows((current) => [
      ...current,
      { id: nextId.current++, tagMode, customTag: "", flags: "0", value: "" },
    ]);
  }

  function updateRow(id: number, patch: Partial<EditorRow>) {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  }

  function removeRow(id: number) {
    setRows((current) => current.filter((row) => row.id !== id));
  }

  function applyPreset(id: number, presetId: string) {
    const preset = CAA_PRESETS.find((entry) => entry.id === presetId);
    if (!preset) return;
    updateRow(id, { tagMode: "issue", value: preset.value });
  }

  function download(kind: "csv" | "txt") {
    const text = kind === "csv" ? caaRowsToCsv(result.table) : result.zone;
    if (!text) return;
    const blob = new Blob([text], {
      type: kind === "csv" ? "text/csv;charset=utf-8" : "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `caa-records-${result.domain || "draft"}.${kind}`;
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success(`Saved ${anchor.download}`);
  }

  const columns: DataTableColumn<CaaTableRow>[] = [
    {
      key: "name",
      header: "Name",
      className: "font-mono",
      accessor: (row) => row.name,
    },
    { key: "type", header: "Type", accessor: (row) => row.type },
    {
      key: "flags",
      header: "Flags",
      numeric: true,
      accessor: (row) => row.flags,
    },
    {
      key: "tag",
      header: "Tag",
      className: "font-mono",
      accessor: (row) => row.tag,
    },
    {
      key: "value",
      header: "Value",
      className: "font-mono",
      accessor: (row) => <span className="break-all">{row.value === "" ? '""' : row.value}</span>,
    },
    {
      key: "copy",
      header: "",
      accessor: (_row, rowIndex) => (
        <CopyButton text={result.records[rowIndex]?.line ?? ""} label="Copy" />
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        <BadgeCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
        Records are assembled in your browser. Nothing is queried, published, or sent to a CA;
        the text below is a draft until you add it to your DNS zone.
      </p>

      <div className="flex flex-wrap items-end gap-x-4 gap-y-3 rounded-xl border bg-card p-3">
        <div className="min-w-52 flex-1 space-y-1.5">
          <Label htmlFor="caa-domain" className="text-xs text-muted-foreground">
            Domain (record owner)
          </Label>
          <Input
            id="caa-domain"
            value={domain}
            onChange={(event) => setDomain(event.target.value)}
            placeholder="example.com"
            className="h-8 font-mono text-xs"
            spellCheck={false}
          />
        </div>
        <label className="flex h-8 items-center gap-2 text-xs text-muted-foreground">
          <input
            type="checkbox"
            checked={includeComment}
            onChange={(event) => setIncludeComment(event.target.checked)}
            className="size-3.5 accent-emerald-600"
          />
          Include zone comment
        </label>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-3">
          <div className="rounded-xl border bg-card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
              <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Records ({rows.length})
              </span>
              <div className="flex flex-wrap gap-1">
                <Button variant="outline" size="sm" onClick={() => addRow("issue")}>
                  <Plus aria-hidden /> issue
                </Button>
                <Button variant="outline" size="sm" onClick={() => addRow("issuewild")}>
                  <Plus aria-hidden /> issuewild
                </Button>
                <Button variant="outline" size="sm" onClick={() => addRow("iodef")}>
                  <Plus aria-hidden /> iodef
                </Button>
              </div>
            </div>

            <p className="border-b bg-muted/40 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
              Provider presets are editorial starting points, not endorsements; verify the CA&apos;s
              current identifier in its documentation before publishing.
            </p>

            {rows.length === 0 ? (
              <p className="px-3 py-6 text-center text-xs text-muted-foreground">
                No records yet. Add an issue, issuewild, or iodef row to start drafting.
              </p>
            ) : (
              <ol className="divide-y">
                {rows.map((row) => (
                  <li key={row.id} className="space-y-2 px-3 py-3">
                    <div className="flex flex-wrap items-end gap-2">
                      <div className="space-y-1.5">
                        <Label
                          htmlFor={`caa-tag-${row.id}`}
                          className="text-[11px] text-muted-foreground"
                        >
                          Tag
                        </Label>
                        <Select
                          value={row.tagMode}
                          onValueChange={(value) =>
                            updateRow(row.id, { tagMode: value as TagMode })
                          }
                        >
                          <SelectTrigger
                            id={`caa-tag-${row.id}`}
                            size="sm"
                            className="w-32 font-mono text-xs"
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {(Object.keys(TAG_LABELS) as TagMode[]).map((mode) => (
                              <SelectItem key={mode} value={mode} className="font-mono text-xs">
                                {TAG_LABELS[mode]}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      {row.tagMode === "custom" ? (
                        <div className="space-y-1.5">
                          <Label
                            htmlFor={`caa-custom-tag-${row.id}`}
                            className="text-[11px] text-muted-foreground"
                          >
                            Custom tag
                          </Label>
                          <Input
                            id={`caa-custom-tag-${row.id}`}
                            value={row.customTag}
                            onChange={(event) =>
                              updateRow(row.id, { customTag: event.target.value })
                            }
                            placeholder="mytag"
                            className="h-8 w-28 font-mono text-xs"
                            spellCheck={false}
                          />
                        </div>
                      ) : null}

                      <div className="space-y-1.5">
                        <Label
                          htmlFor={`caa-flags-${row.id}`}
                          className="text-[11px] text-muted-foreground"
                        >
                          Flags (0/128)
                        </Label>
                        <Input
                          id={`caa-flags-${row.id}`}
                          value={row.flags}
                          onChange={(event) =>
                            updateRow(row.id, {
                              flags: event.target.value.replace(/[^0-9]/g, ""),
                            })
                          }
                          className="h-8 w-20 font-mono text-xs"
                          inputMode="numeric"
                          placeholder="0"
                        />
                      </div>

                      <div className="min-w-40 flex-1 space-y-1.5">
                        <Label
                          htmlFor={`caa-value-${row.id}`}
                          className="text-[11px] text-muted-foreground"
                        >
                          Value
                        </Label>
                        <Input
                          id={`caa-value-${row.id}`}
                          value={row.value}
                          onChange={(event) => updateRow(row.id, { value: event.target.value })}
                          placeholder={VALUE_HINTS[row.tagMode]}
                          className="h-8 font-mono text-xs"
                          spellCheck={false}
                        />
                      </div>

                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8 text-destructive"
                        onClick={() => removeRow(row.id)}
                        aria-label="Remove record"
                      >
                        <Trash2 aria-hidden />
                      </Button>
                    </div>

                    {row.tagMode === "issue" || row.tagMode === "custom" ? (
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-muted-foreground">CA preset</span>
                        <Select onValueChange={(presetId) => applyPreset(row.id, presetId)}>
                          <SelectTrigger size="sm" className="h-7 w-64 text-xs">
                            <SelectValue placeholder="Apply a provider identifier" />
                          </SelectTrigger>
                          <SelectContent>
                            {CAA_PRESETS.map((preset) => (
                              <SelectItem key={preset.id} value={preset.id} className="text-xs">
                                <span className="font-medium">{preset.provider}</span>
                                <span className="ml-2 font-mono text-muted-foreground">
                                  {preset.value}
                                </span>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>

        <div className="space-y-3">
          <div className="rounded-xl border bg-card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
              <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Zone preview
              </span>
              <div className="flex flex-wrap gap-1">
                <CopyButton text={result.copyAll} label="Copy all" />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => download("txt")}
                  disabled={!result.zone}
                >
                  <Download aria-hidden /> Text
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => download("csv")}
                  disabled={result.table.length === 0}
                >
                  <Download aria-hidden /> CSV
                </Button>
              </div>
            </div>
            {result.zone ? (
              <pre className="overflow-x-auto px-3 py-3 font-mono text-xs leading-relaxed break-all whitespace-pre-wrap">
                {result.zone}
              </pre>
            ) : (
              <p className="px-3 py-6 text-center text-xs text-muted-foreground">
                The zone lines appear here as you add valid records.
              </p>
            )}
          </div>

          {result.errors.length > 0 ? (
            <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs leading-relaxed text-destructive">
              <p className="font-semibold">Fix these before publishing</p>
              {result.errors.map((error) => (
                <p key={error}>{error}</p>
              ))}
            </div>
          ) : null}

          {result.warnings.length > 0 ? (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
              <p className="font-semibold">Warnings</p>
              {result.warnings.map((warning) => (
                <p key={warning}>{warning}</p>
              ))}
            </div>
          ) : null}

          {result.notes.length > 0 ? (
            <div className="rounded-xl border bg-card p-3 text-xs leading-relaxed text-muted-foreground">
              <p className="font-semibold text-foreground">Policy notes</p>
              {result.notes.map((note) => (
                <p key={note}>{note}</p>
              ))}
            </div>
          ) : null}

          {result.errors.length === 0 && result.warnings.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No validation issues. Check the policy notes before publishing.
            </p>
          ) : null}
        </div>
      </div>

      <section aria-labelledby="caa-table-heading" className="rounded-xl border bg-card">
        <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
          <h2
            id="caa-table-heading"
            className="text-xs font-medium uppercase tracking-wide text-muted-foreground"
          >
            Generic record table
          </h2>
          <span className="text-[11px] text-muted-foreground">
            One row per unique record; copy uses the BIND line.
          </span>
        </div>
        <DataTable
          columns={columns}
          rows={result.table}
          caption="CAA records in generic name, type, flags, tag, value form"
          emptyMessage="No valid records to show yet."
        />
      </section>
    </div>
  );
}


