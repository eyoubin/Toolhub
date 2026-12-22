"use client";

import * as React from "react";
import { Loader2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CopyButton } from "@/components/shared/copy-button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatAnswer } from "../engine/format";
import { RECORD_TYPES, type RecordType } from "../engine/validate";

interface LookupResponse {
  name: string;
  type: RecordType;
  status: "ok" | "nodata" | "nxdomain";
  answers: unknown[];
  ms: number;
}

const STATUS_TEXT: Record<Exclude<LookupResponse["status"], "ok">, string> = {
  nodata: "No records of this type exist for this name.",
  nxdomain: "This name does not exist (NXDOMAIN).",
};

export default function DnsLookupTool() {
  const [name, setName] = React.useState("example.com");
  const [type, setType] = React.useState<RecordType>("A");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<LookupResponse | null>(null);

  async function runLookup(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/tools/dns-lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, type }),
      });
      const data = (await response.json()) as LookupResponse | { error: string };
      if (!response.ok || "error" in data) {
        setResult(null);
        setError("error" in data ? data.error : "Lookup failed.");
        return;
      }
      setResult(data);
    } catch {
      setResult(null);
      setError("Could not reach the lookup service. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  const lines = result ? result.answers.map((answer) => formatAnswer(result.type, answer)) : [];

  return (
    <div className="space-y-4">
      <form onSubmit={runLookup} className="space-y-3 rounded-xl border bg-card p-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1 space-y-1.5">
            <Label htmlFor="dns-name" className="text-xs text-muted-foreground">
              Hostname
            </Label>
            <Input
              id="dns-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="example.com"
              className="font-mono"
              spellCheck={false}
              autoComplete="off"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="dns-type" className="text-xs text-muted-foreground">
              Record type
            </Label>
            <Select value={type} onValueChange={(value) => setType(value as RecordType)}>
              <SelectTrigger id="dns-type" size="sm" className="min-w-28">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {RECORD_TYPES.map((recordType) => (
                  <SelectItem key={recordType} value={recordType}>
                    {recordType}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button type="submit" disabled={loading || !name.trim()}>
            {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Search className="size-4" aria-hidden />}
            Lookup
          </Button>
        </div>
      </form>

      {error ? (
        <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {error}
        </p>
      ) : null}

      {result ? (
        <div className="space-y-3 rounded-xl border bg-card p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-mono text-sm">
              {result.type} · {result.name}
              <span className="ml-2 text-xs text-muted-foreground">{result.ms} ms</span>
            </p>
            {lines.length > 0 ? <CopyButton text={lines.join("\n")} /> : null}
          </div>

          {result.status !== "ok" ? (
            <p className="text-sm text-muted-foreground">{STATUS_TEXT[result.status]}</p>
          ) : (
            <ul className="divide-y rounded-lg border">
              {lines.map((line, index) => (
                <li key={`${index}-${line}`} className="break-all px-3 py-2 font-mono text-xs">
                  {line}
                </li>
              ))}
            </ul>
          )}

          <p className="text-[11px] leading-relaxed text-muted-foreground">
            Answers come from this server&apos;s resolver. TTLs and cached answers from your own network are not shown.
          </p>
        </div>
      ) : null}
    </div>
  );
}
