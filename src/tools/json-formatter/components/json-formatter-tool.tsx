"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { CopyButton } from "@/components/shared/copy-button";
import { DownloadButton } from "@/components/shared/download-button";
import { FileTextLoader } from "@/components/tools/file-text-loader";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatJson, minifyJson, parseJson, queryPath } from "../engine/json";

const SAMPLE = `{
  "name": "ToolHub",
  "version": 2,
  "tags": ["json", "formatter"],
  "store": {
    "books": [
      { "title": "Dune", "price": 9.5 },
      { "title": "Neuromancer", "price": 7 }
    ]
  },
  "active": true
}`;

type Indent = "2" | "4" | "tab";

export default function JsonFormatterTool() {
  const [input, setInput] = React.useState(SAMPLE);
  const [indent, setIndent] = React.useState<Indent>("2");
  const [sortKeys, setSortKeys] = React.useState(false);
  const [query, setQuery] = React.useState("$.store.books[*].title");

  const parsed = React.useMemo(() => parseJson(input), [input]);

  const output = React.useMemo(() => {
    if (!parsed.ok) return "";
    return formatJson(parsed.value, {
      indent: indent === "tab" ? "tab" : indent === "4" ? 4 : 2,
      sortKeys,
    });
  }, [parsed, indent, sortKeys]);

  const minified = React.useMemo(() => {
    if (!parsed.ok) return "";
    return minifyJson(parsed.value, { sortKeys });
  }, [parsed, sortKeys]);

  const queryResult = React.useMemo(() => {
    if (!parsed.ok || query.trim() === "") return null;
    return queryPath(parsed.value, query);
  }, [parsed, query]);

  function formatInput() {
    if (parsed.ok) setInput(output);
  }

  function minifyInput() {
    if (parsed.ok) setInput(minified);
  }

  return (
    <div className="space-y-4">
      <p className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        JSON is parsed and formatted in your browser. Nothing is uploaded.
      </p>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-3">
        <div className="flex items-center gap-2">
          <Label htmlFor="json-indent" className="text-xs text-muted-foreground">Indent</Label>
          <Select value={indent} onValueChange={(value) => setIndent(value as Indent)}>
            <SelectTrigger id="json-indent" size="sm" className="min-w-24">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="2">2 spaces</SelectItem>
              <SelectItem value="4">4 spaces</SelectItem>
              <SelectItem value="tab">Tab</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-2">
          <Switch id="json-sort" checked={sortKeys} onCheckedChange={setSortKeys} />
          <Label htmlFor="json-sort" className="text-xs">Sort keys A–Z</Label>
        </div>
        <div className="ml-auto flex flex-wrap gap-2">
          <FileTextLoader accept=".json,.txt" onText={(text) => setInput(text)} />
          <Button size="sm" variant="outline" onClick={formatInput} disabled={!parsed.ok}>
            Format input
          </Button>
          <Button size="sm" variant="outline" onClick={minifyInput} disabled={!parsed.ok}>
            Minify input
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setInput("")}>
            Clear
          </Button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="json-input" className="text-xs text-muted-foreground">Input</Label>
          <Textarea
            id="json-input"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            spellCheck={false}
            className="min-h-72 font-mono text-xs"
            aria-invalid={!parsed.ok && input.trim() !== ""}
          />
          {!parsed.ok && input.trim() !== "" ? (
            <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              Line {parsed.line}, column {parsed.column}: {parsed.message}
            </p>
          ) : parsed.ok ? (
            <p className="text-xs text-emerald-700 dark:text-emerald-400">Valid JSON.</p>
          ) : null}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="json-output" className="text-xs text-muted-foreground">Formatted</Label>
            <div className="flex gap-1.5">
              <CopyButton text={output} />
              <DownloadButton text={output} filename="formatted.json" />
            </div>
          </div>
          <Textarea
            id="json-output"
            readOnly
            value={output}
            spellCheck={false}
            className="min-h-72 font-mono text-xs"
          />
          {parsed.ok ? (
            <p className="text-[11px] text-muted-foreground">
              Minified: {minified.length.toLocaleString("en-US")} characters
            </p>
          ) : null}
        </div>
      </div>

      <div className="space-y-2 rounded-xl border bg-card p-3">
        <Label htmlFor="json-query" className="text-xs text-muted-foreground">
          Query (e.g. $.store.books[*].title, $[&quot;first name&quot;], $.items[0])
        </Label>
        <input
          id="json-query"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="w-full rounded-lg border bg-background px-3 py-2 font-mono text-xs"
          spellCheck={false}
        />
        {queryResult === null && query.trim() !== "" && parsed.ok ? (
          <p className="text-xs text-destructive">Unsupported path. Use $, dot keys, [index], [&quot;quoted key&quot;] and [*].</p>
        ) : null}
        {queryResult ? (
          <div className="space-y-2">
            <p className="text-[11px] text-muted-foreground">
              {queryResult.length} match{queryResult.length === 1 ? "" : "es"}
              {queryResult.length >= 1000 ? " (capped at 1000)" : ""}
            </p>
            <pre className="max-h-64 overflow-auto rounded-lg border bg-muted/30 p-3 font-mono text-xs">
              {JSON.stringify(queryResult, null, 2)}
            </pre>
          </div>
        ) : null}
      </div>
    </div>
  );
}
