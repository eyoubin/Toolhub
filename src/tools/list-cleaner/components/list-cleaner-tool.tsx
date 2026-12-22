"use client";

import * as React from "react";
import {
  AtSign,
  Check,
  Download,
  Eraser,
  Globe,
  Link2,
  ListFilter,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import { toast } from "sonner";
import {
  checkEmail,
  cleanLines,
  DEFAULT_CLEAN_OPTIONS,
  extractDomains,
  extractEmails,
  extractUrls,
  normalizeGmail,
  toCrlfList,
  toPlainList,
  toQuotedCsv,
  validateEmails,
  type CleanOptions,
  type SortMode,
} from "../engine/clean";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CopyButton } from "@/components/shared/copy-button";
import { FileTextLoader } from "@/components/tools/file-text-loader";
import { PresetBar } from "@/components/tools/preset-bar";
import { cn } from "cn";

type ExtractMode = "none" | "emails" | "urls" | "domains";

const SORTS: { id: SortMode; label: string }[] = [
  { id: "keep", label: "Keep order" },
  { id: "asc", label: "A to Z" },
  { id: "desc", label: "Z to A" },
  { id: "length", label: "By length" },
];

const EXTRACTS: { id: ExtractMode; label: string; icon: typeof AtSign }[] = [
  { id: "none", label: "Lines as-is", icon: ListFilter },
  { id: "emails", label: "Extract emails", icon: AtSign },
  { id: "urls", label: "Extract URLs", icon: Link2 },
  { id: "domains", label: "Extract domains", icon: Globe },
];

export default function ListCleanerTool() {
  const [input, setInput] = React.useState("");
  const [options, setOptions] = React.useState<CleanOptions>(DEFAULT_CLEAN_OPTIONS);
  const [extract, setExtract] = React.useState<ExtractMode>("none");
  const [validate, setValidate] = React.useState(false);
  const [gmailCanonical, setGmailCanonical] = React.useState(false);
  const [crlf, setCrlf] = React.useState(false);
  const [quotedCsv, setQuotedCsv] = React.useState(false);
  const report = React.useMemo(() => {
    if (!input.trim()) return null;
    const rawLines = input.split(/\r\n|\r|\n/);
    const extracted =
      extract === "emails"
        ? extractEmails(input)
        : extract === "urls"
          ? extractUrls(input)
          : extract === "domains"
            ? extractDomains(input)
            : rawLines;

    const cleaned = cleanLines(extracted, options);

    if (validate) {
      const validation = validateEmails(cleaned.lines);
      return {
        lines: validation.valid,
        invalid: validation.invalid,
        duplicates: validation.duplicates + cleaned.removedDuplicates,
        removedEmpty: cleaned.removedEmpty,
      };
    }

    if (gmailCanonical) {
      const seen = new Set<string>();
      const lines: string[] = [];
      for (const line of cleaned.lines) {
        const key = checkEmail(line).valid ? normalizeGmail(line) : line.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        lines.push(line);
      }
      return {
        lines,
        invalid: [] as { email: string; reason: string }[],
        duplicates: cleaned.removedDuplicates,
        removedEmpty: cleaned.removedEmpty,
      };
    }

    return {
      lines: cleaned.lines,
      invalid: [] as { email: string; reason: string }[],
      duplicates: cleaned.removedDuplicates,
      removedEmpty: cleaned.removedEmpty,
    };
  }, [input, options, extract, validate, gmailCanonical]);

  const output = React.useMemo(() => {
    if (!report) return "";
    if (quotedCsv) return toQuotedCsv(report.lines);
    if (crlf) return toCrlfList(report.lines);
    return toPlainList(report.lines);
  }, [report, crlf, quotedCsv]);

  const announce = report
    ? `${report.lines.length} lines out, ${report.duplicates} duplicates removed`
    : "";

  function download() {
    const blob = new Blob([output], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = quotedCsv ? "clean-list.csv" : "clean-list.txt";
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success("List downloaded");
  }

  const inputLineCount = input ? input.split(/\r\n|\r|\n/).length : 0;

  return (
    <div className="space-y-4">
      <div aria-live="polite" className="sr-only">{announce}</div>

      <p className="flex items-start gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
        Everything runs in your browser — your addresses never leave the page.
        Trim, de-duplicate, extract addresses from prose and check syntax before
        importing into your ESP.
      </p>

      <div className="flex flex-wrap items-end gap-x-5 gap-y-3 rounded-lg border bg-card p-3">
        <div>
          <p className="mb-1.5 text-[10px] uppercase tracking-wide text-muted-foreground">
            Steps
          </p>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setOptions({ ...options, trim: !options.trim })}
              aria-pressed={options.trim}
              className={cn(
                "rounded-full border px-2.5 py-1 text-[10px] transition-colors",
                options.trim
                  ? "border-primary bg-primary/10 text-foreground"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground",
              )}
            >
              1 Trim
            </button>
            <button
              type="button"
              onClick={() => setOptions({ ...options, dropEmpty: !options.dropEmpty })}
              aria-pressed={options.dropEmpty}
            className={cn(
                "rounded-full border px-2.5 py-1 text-[10px] transition-colors",
                options.dropEmpty
                  ? "border-primary bg-primary/10 text-foreground"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground",
              )}
            >
              2 Drop empty
            </button>
            <button
              type="button"
              onClick={() => setOptions({ ...options, dedupe: !options.dedupe })}
              aria-pressed={options.dedupe}
              className={cn(
                "rounded-full border px-2.5 py-1 text-[10px] transition-colors",
                options.dedupe
                  ? "border-primary bg-primary/10 text-foreground"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground",
              )}
            >
              3 De-dupe
            </button>
            <button
              type="button"
              onClick={() => setValidate(!validate)}
              aria-pressed={validate}
              className={cn(
                "rounded-full border px-2.5 py-1 text-[10px] transition-colors",
                validate
                  ? "border-primary bg-primary/10 text-foreground"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground",
              )}
            >
              4 Validate emails
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="lc-sort" className="text-xs text-muted-foreground">Sort</Label>
          <Select
            value={options.sort}
            onValueChange={(value) => setOptions({ ...options, sort: value as SortMode })}
          >
            <SelectTrigger id="lc-sort" size="sm" className="min-w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SORTS.map((item) => (
                <SelectItem key={item.id} value={item.id}>{item.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-2 pb-1.5">
          <Switch
            id="lc-gmail"
            checked={gmailCanonical}
            onCheckedChange={setGmailCanonical}
          />
          <Label htmlFor="lc-gmail" className="text-xs" title="an.ika+news@ and anika@ collapse to one inbox">
            Gmail dots/+tags
          </Label>
        </div>

        <div className="flex items-center gap-3 pb-1.5">
          <label className="flex items-center gap-2 text-xs" htmlFor="lc-crlf">
            <Input
              id="lc-crlf"
              type="checkbox"
              checked={crlf}
              onChange={(event) => setCrlf(event.target.checked)}
              className="size-4 accent-primary"
            />
            CRLF
          </label>
          <label className="flex items-center gap-2 text-xs" htmlFor="lc-csv">
            <Input
              id="lc-csv"
              type="checkbox"
              checked={quotedCsv}
              onChange={(event) => setQuotedCsv(event.target.checked)}
              className="size-4 accent-primary"
            />
            Quoted CSV
          </label>
        </div>
      </div>

      <PresetBar
        toolSlug="list-cleaner"
        onCapture={() => ({ options, extract, validate, gmailCanonical, crlf, quotedCsv })}
        onApply={(data) => {
          const d = (data ?? {}) as Record<string, unknown>;
          if (d.options && typeof d.options === "object" && !Array.isArray(d.options)) {
            setOptions({ ...DEFAULT_CLEAN_OPTIONS, ...(d.options as Partial<CleanOptions>) });
          }
          if (typeof d.extract === "string" && ["none", "emails", "urls", "domains"].includes(d.extract)) {
            setExtract(d.extract as ExtractMode);
          }
          if (typeof d.validate === "boolean") setValidate(d.validate);
          if (typeof d.gmailCanonical === "boolean") setGmailCanonical(d.gmailCanonical);
          if (typeof d.crlf === "boolean") setCrlf(d.crlf);
          if (typeof d.quotedCsv === "boolean") setQuotedCsv(d.quotedCsv);
        }}
        storageDetail="Saved fields: cleaning options and toggles — never the pasted list."
      />

      <div className="flex flex-wrap gap-1.5">
        {EXTRACTS.map((preset) => {
          const Icon = preset.icon;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => setExtract(preset.id)}
              className={cn(
                "flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] transition-colors",
                extract === preset.id
                  ? "border-primary bg-primary/10 text-foreground"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground",
              )}
            >
              <Icon className="size-3" aria-hidden />
              {preset.label}
            </button>
          );
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="flex flex-col rounded-xl border bg-card">
          <div className="flex items-center justify-between border-b px-3 py-2">
            <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Input · messy list
            </span>
            <div className="flex items-center gap-2">
              <FileTextLoader accept=".txt,.csv" onText={(text) => setInput(text)} />
              <span className="text-xs text-muted-foreground">
                {input ? `${inputLineCount} lines` : "—"}
              </span>
            </div>
          </div>
          <Textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={"Paste lines, prose or CSV…\n\nanika@example.com\n  ANIKA@example.com \nanika@example.com\ninfo@shop.nl, sales@shop.nl"}
            className="h-[420px] resize-none rounded-b-xl border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
            spellCheck={false}
          />
        </div>

        <div className="flex flex-col rounded-xl border bg-card">
          <div className="flex items-center justify-between border-b px-3 py-2">
            <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Output · clean list
            </span>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => setInput("")}
                disabled={!input}
                aria-label="Clear input"
              >
                <Eraser aria-hidden />
              </Button>
              <Button variant="outline" size="sm" onClick={download} disabled={!output}>
                <Download aria-hidden /> Download
              </Button>
              <CopyButton text={output} />
            </div>
          </div>
          <Textarea
            readOnly
            value={output}
            placeholder="The cleaned list appears here as you type…"
            className="h-[420px] resize-none rounded-b-xl border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
            spellCheck={false}
          />
        </div>
      </div>

      {report ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: "Lines out", value: String(report.lines.length), icon: Check },
            { label: "Duplicates", value: String(report.duplicates), icon: ListFilter },
            { label: "Empty removed", value: String(report.removedEmpty), icon: Eraser },
            { label: "Invalid", value: String(report.invalid.length), icon: TriangleAlert },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="rounded-lg border bg-muted/30 px-3 py-2">
                <p className="flex items-center gap-1 text-[10px] uppercase tracking-wide text-muted-foreground">
                  <Icon className="size-3" aria-hidden />
                  {item.label}
                </p>
                <p className="font-mono text-sm">{item.value}</p>
              </div>
            );
          })}
        </div>
      ) : null}

      {report && report.invalid.length > 0 ? (
        <div className="overflow-hidden rounded-xl border">
          <div className="border-b bg-destructive/10 px-4 py-2 text-xs font-medium text-destructive">
            Invalid addresses ({report.invalid.length})
          </div>
          <div className="max-h-56 overflow-auto">
            <table className="w-full text-xs">
              <tbody>
                {report.invalid.map((item, index) => (
                  <tr key={`${item.email}-${index}`} className="border-b last:border-0">
                    <td className="px-4 py-1.5 font-mono">{item.email || "(empty)"}</td>
                    <td className="px-4 py-1.5 text-muted-foreground">{item.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
}
