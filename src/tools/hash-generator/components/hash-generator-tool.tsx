"use client";

import * as React from "react";
import { Eraser, FileUp, Hash, KeyRound } from "lucide-react";
import { ALGORITHMS, digest, encodeText, hmac, type HashAlgorithm } from "../engine/hash";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { CopyButton } from "@/components/shared/copy-button";

type Source = "text" | "file";

interface Row {
  algorithm: HashAlgorithm;
  value: string;
}

export default function HashGeneratorTool() {
  const [source, setSource] = React.useState<Source>("text");
  const [text, setText] = React.useState("");
  const [file, setFile] = React.useState<File | null>(null);
  const [key, setKey] = React.useState("");
  const [useHmac, setUseHmac] = React.useState(false);
  const [uppercase, setUppercase] = React.useState(false);
  const [rows, setRows] = React.useState<Row[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const hasInput = source === "text" ? text.length > 0 : file !== null;

  React.useEffect(() => {
    let cancelled = false;
    async function run() {
      setError(null);
      if (!hasInput) {
        setRows([]);
        return;
      }
      setBusy(true);
      try {
        const bytes =
          source === "text" ? encodeText(text) : new Uint8Array(await (file as File).arrayBuffer());
        const keyBytes = encodeText(key);
        const results: Row[] = [];
        for (const algorithm of ALGORITHMS) {
          if (useHmac) {
            if (algorithm === "MD5") continue;
            results.push({ algorithm, value: await hmac(algorithm, keyBytes, bytes) });
          } else {
            results.push({ algorithm, value: await digest(algorithm, bytes) });
          }
        }
        if (!cancelled) setRows(results);
      } catch (caught) {
        if (!cancelled) {
          setRows([]);
          setError(caught instanceof Error ? caught.message : "Hashing failed.");
        }
      } finally {
        if (!cancelled) setBusy(false);
      }
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, [source, text, file, key, useHmac, hasInput]);

  const format = (value: string) => (uppercase ? value.toUpperCase() : value);
  const allText = rows.map((row) => `${row.algorithm}: ${format(row.value)}`).join("\n");

  return (
    <div className="space-y-4">
      <p className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        Hashed locally with the Web Crypto API. Files are read into memory on your device and never uploaded.
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant={source === "text" ? "default" : "outline"}
          size="sm"
          onClick={() => setSource("text")}
        >
          Text
        </Button>
        <Button
          variant={source === "file" ? "default" : "outline"}
          size="sm"
          onClick={() => setSource("file")}
        >
          <FileUp aria-hidden /> File
        </Button>
        <div className="ml-auto flex items-center gap-2">
          <Switch id="hg-hmac" checked={useHmac} onCheckedChange={setUseHmac} />
          <Label htmlFor="hg-hmac" className="text-xs">HMAC with key</Label>
          <Switch id="hg-upper" checked={uppercase} onCheckedChange={setUppercase} />
          <Label htmlFor="hg-upper" className="text-xs">Uppercase</Label>
        </div>
      </div>

      {useHmac ? (
        <div className="space-y-1.5 rounded-lg border bg-card p-3">
          <Label htmlFor="hg-key" className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <KeyRound className="size-3" aria-hidden /> Secret key (UTF-8)
          </Label>
          <Input
            id="hg-key"
            type="password"
            autoComplete="off"
            value={key}
            onChange={(event) => setKey(event.target.value)}
            placeholder="Shared secret"
          />
          <p className="text-[10px] text-muted-foreground">
            MD5 is hidden in HMAC mode: the browser has no HMAC-MD5.
          </p>
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border bg-card">
          <div className="border-b px-3 py-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Input
          </div>
          {source === "text" ? (
            <Textarea
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="Type or paste text to hash…"
              className="h-72 resize-none rounded-b-xl border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
              spellCheck={false}
            />
          ) : (
            <div className="space-y-3 p-3">
              <Input
                type="file"
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                className="cursor-pointer"
              />
              {file ? (
                <p className="font-mono text-[11px] text-muted-foreground">
                  {file.name} · {file.size.toLocaleString()} bytes
                </p>
              ) : null}
              <div className="flex justify-end">
                <Button variant="ghost" size="sm" onClick={() => setFile(null)} disabled={!file}>
                  <Eraser aria-hidden /> Clear file
                </Button>
              </div>
            </div>
          )}
        </div>

        <div className="rounded-xl border bg-card">
          <div className="flex items-center justify-between border-b px-3 py-2">
            <span className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              <Hash className="size-3" aria-hidden />
              {useHmac ? "HMAC digests" : "Digests"}
            </span>
            <CopyButton text={allText} />
          </div>
          <div className="space-y-3 p-3">
            {error ? (
              <p role="alert" className="text-xs text-destructive">{error}</p>
            ) : null}
            {!hasInput ? (
              <p className="py-8 text-center text-xs text-muted-foreground">Hashes appear here as you type.</p>
            ) : busy && rows.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">Hashing…</p>
            ) : (
              rows.map((row) => (
                <div key={row.algorithm} className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                      {useHmac ? `HMAC-${row.algorithm}` : row.algorithm}
                    </span>
                    <CopyButton text={format(row.value)} />
                  </div>
                  <p className="break-all rounded-md bg-muted/40 px-2 py-1.5 font-mono text-[11px]">
                    {format(row.value)}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
