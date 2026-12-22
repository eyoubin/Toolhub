"use client";

import * as React from "react";
import {
  CheckCircle2,
  Download,
  Eraser,
  FileCheck2,
  FileUp,
  Hash,
  Loader2,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  ALGORITHMS,
  MAX_FILE_BYTES,
  checkFileSize,
  compareHash,
  computeHashes,
  formatBytes,
  normalizeExpected,
  type CompareResult,
  type HashAlgorithm,
  type HashResult,
} from "../engine/file-hash";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { CopyButton } from "@/components/shared/copy-button";
import { cn } from "cn";

const DEFAULT_ENABLED: Record<HashAlgorithm, boolean> = {
  "SHA-256": true,
  "SHA-512": true,
  "SHA-1": false,
};

const ALGORITHM_INPUT_IDS: Record<HashAlgorithm, string> = {
  "SHA-256": "fhv-sha256",
  "SHA-512": "fhv-sha512",
  "SHA-1": "fhv-sha1",
};

const ALGORITHM_LABELS: Record<HashAlgorithm, string> = {
  "SHA-256": "SHA-256 (recommended)",
  "SHA-512": "SHA-512",
  "SHA-1": "SHA-1 (legacy, optional)",
};

interface RowComparison {
  algorithm: HashAlgorithm;
  comparison: CompareResult;
}

export default function FileHashVerifierTool() {
  const [file, setFile] = React.useState<File | null>(null);
  const [enabled, setEnabled] = React.useState<Record<HashAlgorithm, boolean>>(() => ({
    ...DEFAULT_ENABLED,
  }));
  const [expected, setExpected] = React.useState("");
  const [showBase64, setShowBase64] = React.useState(false);
  const [results, setResults] = React.useState<HashResult[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [dragActive, setDragActive] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const runRef = React.useRef(0);

  const sizeError = file ? checkFileSize(file.size) : null;
  const selectedAlgorithms = React.useMemo(
    () => ALGORITHMS.filter((algorithm) => enabled[algorithm]),
    [enabled],
  );
  const expectedTrimmed = expected.trim();
  const expectedNormalized = React.useMemo(() => normalizeExpected(expected), [expected]);
  const expectedState: "empty" | "invalid" | "valid" =
    expectedTrimmed.length === 0 ? "empty" : expectedNormalized.length === 0 ? "invalid" : "valid";

  const comparisons = React.useMemo<RowComparison[]>(() => {
    if (results.length === 0 || expectedState !== "valid") return [];
    return results.map((row) => ({
      algorithm: row.algorithm,
      comparison: compareHash(expected, row.hex),
    }));
  }, [results, expected, expectedState]);

  const comparisonByAlgorithm = React.useMemo(() => {
    const map = new Map<HashAlgorithm, CompareResult>();
    for (const item of comparisons) map.set(item.algorithm, item.comparison);
    return map;
  }, [comparisons]);

  const matchingAlgorithms = comparisons
    .filter((item) => item.comparison.status === "match")
    .map((item) => item.algorithm);

  const displayError = sizeError ?? error;
  const canCompute = file !== null && sizeError === null && !busy && selectedAlgorithms.length > 0;

  function selectFile(next: File) {
    runRef.current += 1;
    setFile(next);
    setResults([]);
    setError(null);
    setBusy(false);
    setDragActive(false);
  }

  function clearFile() {
    runRef.current += 1;
    setFile(null);
    setResults([]);
    setError(null);
    setBusy(false);
    setDragActive(false);
    if (inputRef.current) inputRef.current.value = "";
  }

  function handleInputChange(event: React.ChangeEvent<HTMLInputElement>) {
    const next = event.target.files?.[0];
    if (next) selectFile(next);
  }

  function handleDragEnter(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragActive(true);
  }

  function handleDragOver(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    setDragActive(true);
  }

  function handleDragLeave(event: React.DragEvent<HTMLDivElement>) {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
    setDragActive(false);
  }

  function handleDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    setDragActive(false);
    const dropped = event.dataTransfer.files?.[0];
    if (dropped) selectFile(dropped);
  }

  function toggleAlgorithm(algorithm: HashAlgorithm, checked: boolean) {
    setEnabled((current) => ({ ...current, [algorithm]: checked }));
  }

  async function runHash() {
    if (!file) return;
    const algorithms = ALGORITHMS.filter((algorithm) => enabled[algorithm]);
    if (algorithms.length === 0) {
      setError("Select at least one algorithm to compute.");
      return;
    }
    const sizeProblem = checkFileSize(file.size);
    if (sizeProblem) {
      setError(sizeProblem);
      return;
    }
    const runId = runRef.current + 1;
    runRef.current = runId;
    setBusy(true);
    setError(null);
    setResults([]);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const computed = await computeHashes(bytes, algorithms);
      if (runRef.current !== runId) return;
      setResults(computed);
    } catch (caught) {
      if (runRef.current !== runId) return;
      setResults([]);
      setError(
        caught instanceof Error
          ? `Could not hash this file: ${caught.message}`
          : "Could not read or hash this file.",
      );
    } finally {
      if (runRef.current === runId) setBusy(false);
    }
  }

  function buildTextReport(): string {
    if (!file || results.length === 0) return "";
    const lines: string[] = [
      `File: ${file.name}`,
      `Size: ${formatBytes(file.size)} (${file.size.toLocaleString("en-US")} bytes)`,
      "",
    ];
    for (const row of results) {
      lines.push(`${row.algorithm}:`);
      lines.push(`  hex: ${row.hex}`);
      lines.push(`  base64: ${row.base64}`);
      lines.push("");
    }
    if (expectedState === "valid") {
      lines.push(`Expected checksum: ${expectedNormalized}`);
      lines.push(
        matchingAlgorithms.length > 0
          ? `Verification: match (${matchingAlgorithms.join(", ")})`
          : "Verification: mismatch (no computed algorithm matched)",
      );
    } else if (expectedState === "invalid") {
      lines.push("Verification: invalid expected checksum");
    }
    return lines.join("\n").trimEnd();
  }

  function buildJsonReport(): string {
    if (!file || results.length === 0) return "";
    return JSON.stringify(
      {
        file: { name: file.name, size: file.size },
        hashes: results.map((row) => ({
          algorithm: row.algorithm,
          hex: row.hex,
          base64: row.base64,
        })),
        expected:
          expectedState === "empty"
            ? null
            : {
                input: expectedTrimmed,
                normalized: expectedState === "valid" ? expectedNormalized : null,
                status:
                  expectedState === "invalid"
                    ? "invalid-expected"
                    : matchingAlgorithms.length > 0
                      ? "match"
                      : "mismatch",
                matchedAlgorithms: matchingAlgorithms,
              },
      },
      null,
      2,
    );
  }

  function downloadReport(kind: "txt" | "json") {
    if (!file || results.length === 0) return;
    const contents = kind === "txt" ? buildTextReport() : buildJsonReport();
    const mime = kind === "txt" ? "text/plain" : "application/json";
    const filename = `${file.name}.hashes.${kind}`;
    const blob = new Blob([contents], { type: `${mime};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success(`Saved ${filename}`);
  }

  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          File hashing runs in your browser with Web Crypto. The selected file is read locally on your
          device and never leaves it; there are no network requests. Files are read whole into memory,
          up to {formatBytes(MAX_FILE_BYTES)} per file, so very large files can temporarily use
          significant memory.
        </span>
      </p>

      {displayError ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {displayError}
        </p>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <section className="overflow-hidden rounded-xl border bg-card">
            <div className="border-b px-3 py-2">
              <span className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                <FileCheck2 className="size-3.5" aria-hidden />
                File
              </span>
            </div>
            <div
              className={cn(
                "space-y-3 p-3 transition-colors",
                dragActive ? "bg-primary/5 ring-2 ring-inset ring-primary/40" : "",
              )}
              onDragEnter={handleDragEnter}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
            >
              <div className="rounded-lg border border-dashed p-3">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                  <div className="min-w-0 space-y-1">
                    <Label htmlFor="fhv-file" className="flex items-center gap-1.5 text-xs font-medium">
                      <FileUp className="size-3.5" aria-hidden />
                      Choose a file or drop it here
                    </Label>
                    <p id="fhv-file-hint" className="text-[11px] text-muted-foreground">
                      Any file type. Up to 100 MB. Hashing runs in your browser.
                    </p>
                  </div>
                  <Input
                    ref={inputRef}
                    id="fhv-file"
                    type="file"
                    onChange={handleInputChange}
                    aria-describedby="fhv-file-hint"
                    className="min-w-0 cursor-pointer text-xs sm:max-w-64"
                  />
                </div>
                {dragActive ? (
                  <p className="mt-2 text-[11px] font-medium text-primary">Drop the file to select it.</p>
                ) : null}
              </div>
              {file ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/40 px-3 py-2">
                  <div className="min-w-0 space-y-0.5">
                    <p className="break-all font-mono text-[11px]">{file.name}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {formatBytes(file.size)} ({file.size.toLocaleString("en-US")} bytes)
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={clearFile}
                    aria-label="Clear selected file"
                  >
                    <Eraser aria-hidden /> Clear
                  </Button>
                </div>
              ) : null}
            </div>
          </section>

          <section className="overflow-hidden rounded-xl border bg-card">
            <div className="border-b px-3 py-2">
              <span className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                <Hash className="size-3.5" aria-hidden />
                Algorithms and verification
              </span>
            </div>
            <div className="space-y-4 p-3">
              <fieldset className="space-y-2">
                <legend className="text-xs font-medium text-muted-foreground">Algorithms</legend>
                <div className="flex flex-wrap gap-x-5 gap-y-2">
                  {ALGORITHMS.map((algorithm) => {
                    const id = ALGORITHM_INPUT_IDS[algorithm];
                    return (
                      <div key={algorithm} className="flex items-center gap-2">
                        <Switch
                          id={id}
                          checked={enabled[algorithm]}
                          onCheckedChange={(checked) => toggleAlgorithm(algorithm, checked)}
                          disabled={busy}
                        />
                        <Label htmlFor={id} className="text-xs">
                          {ALGORITHM_LABELS[algorithm]}
                        </Label>
                      </div>
                    );
                  })}
                </div>
                {selectedAlgorithms.length === 0 ? (
                  <p className="text-[11px] text-destructive">Select at least one algorithm.</p>
                ) : null}
              </fieldset>

              <div className="space-y-1.5">
                <Label htmlFor="fhv-expected" className="text-xs font-medium text-muted-foreground">
                  Expected checksum (optional)
                </Label>
                <Input
                  id="fhv-expected"
                  value={expected}
                  onChange={(event) => setExpected(event.target.value)}
                  placeholder="Paste a hex digest, e.g. sha256:ba7816bf..."
                  className="font-mono text-xs"
                  spellCheck={false}
                  autoComplete="off"
                  aria-describedby="fhv-expected-hint"
                />
                <p id="fhv-expected-hint" className="text-[11px] text-muted-foreground">
                  Compared against every computed hash. Case-insensitive; spaces and optional sha256:,
                  sha512:, sha1:, or 0x prefixes are ignored.
                </p>
                {expectedState === "invalid" ? (
                  <div className="flex flex-wrap items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-2.5 py-2 text-[11px] text-destructive">
                    <Badge variant="destructive">
                      <XCircle aria-hidden /> Invalid expected checksum
                    </Badge>
                    <span>Use hex characters only (0-9, a-f) after any optional prefix.</span>
                  </div>
                ) : null}
                {expectedState === "valid" && results.length > 0 && matchingAlgorithms.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-2 text-[11px] text-emerald-800 dark:text-emerald-300">
                    <Badge
                      variant="outline"
                      className="border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                    >
                      <CheckCircle2 aria-hidden /> Match
                    </Badge>
                    <span>Expected checksum matches {matchingAlgorithms.join(", ")}.</span>
                  </div>
                ) : null}
                {expectedState === "valid" && results.length > 0 && matchingAlgorithms.length === 0 ? (
                  <div className="flex flex-wrap items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-2.5 py-2 text-[11px] text-destructive">
                    <Badge variant="destructive">
                      <XCircle aria-hidden /> Mismatch
                    </Badge>
                    <span>No match: the expected checksum did not match any computed algorithm.</span>
                  </div>
                ) : null}
                {expectedState === "valid" && results.length === 0 ? (
                  <p className="text-[11px] text-muted-foreground">
                    Compute hashes to compare this checksum against every selected algorithm.
                  </p>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" onClick={() => void runHash()} disabled={!canCompute}>
                  {busy ? (
                    <Loader2 className="animate-spin" aria-hidden />
                  ) : (
                    <Hash aria-hidden />
                  )}
                  {busy ? "Computing..." : "Compute hashes"}
                </Button>
                <span className="text-[11px] text-muted-foreground">
                  Up to {formatBytes(MAX_FILE_BYTES)} per file; the whole file is read into memory at
                  once.
                </span>
              </div>
            </div>
          </section>
        </div>

        <section className="overflow-hidden rounded-xl border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
            <span className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              <Hash className="size-3.5" aria-hidden />
              Results
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5">
                <Switch
                  id="fhv-base64"
                  size="sm"
                  checked={showBase64}
                  onCheckedChange={setShowBase64}
                />
                <Label htmlFor="fhv-base64" className="text-[11px]">
                  Show Base64
                </Label>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => downloadReport("txt")}
                disabled={results.length === 0}
              >
                <Download aria-hidden /> .txt
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => downloadReport("json")}
                disabled={results.length === 0}
              >
                <Download aria-hidden /> .json
              </Button>
            </div>
          </div>
          <div className="space-y-3 p-3">
            {busy ? (
              <div role="status" aria-live="polite" className="space-y-3 py-4">
                <p className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
                  <Loader2 className="size-3.5 animate-spin" aria-hidden />
                  Reading file and computing hashes...
                </p>
                <div
                  role="progressbar"
                  aria-label="Computing file hashes"
                  aria-valuetext="In progress"
                  className="mx-auto h-1.5 w-full max-w-64 overflow-hidden rounded-full bg-muted"
                >
                  <div className="h-full w-1/3 animate-pulse rounded-full bg-primary" />
                </div>
              </div>
            ) : results.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">
                Select a file, choose algorithms, and compute hashes. Digests appear here.
              </p>
            ) : (
              results.map((row) => {
                const comparison = comparisonByAlgorithm.get(row.algorithm);
                return (
                  <div key={row.algorithm} className="space-y-1.5 rounded-lg border bg-muted/20 p-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold">{row.algorithm}</span>
                        {comparison?.status === "match" ? (
                          <Badge
                            variant="outline"
                            className="border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                          >
                            <CheckCircle2 aria-hidden /> Match
                          </Badge>
                        ) : null}
                        {comparison?.status === "mismatch" ? (
                          <Badge variant="destructive">
                            <XCircle aria-hidden /> Mismatch
                          </Badge>
                        ) : null}
                      </div>
                      <CopyButton text={row.hex} label="Copy hex" />
                    </div>
                    <p className="break-all rounded-md bg-muted/40 px-2 py-1.5 font-mono text-[11px]">
                      {row.hex}
                    </p>
                    {showBase64 ? (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                            Base64
                          </span>
                          <CopyButton text={row.base64} label="Copy Base64" />
                        </div>
                        <p className="break-all rounded-md bg-muted/40 px-2 py-1.5 font-mono text-[11px]">
                          {row.base64}
                        </p>
                      </div>
                    ) : null}
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
