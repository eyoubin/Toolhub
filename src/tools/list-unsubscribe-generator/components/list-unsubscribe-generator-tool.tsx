"use client";

import * as React from "react";
import { MailX } from "lucide-react";
import { buildListUnsubscribe } from "../engine/build";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CopyButton } from "@/components/shared/copy-button";
import { cn } from "cn";

const SAMPLE = ["mailto:unsubscribe@example.com", "https://example.com/unsubscribe?u=123"];

export default function ListUnsubscribeGeneratorTool() {
  const [input, setInput] = React.useState("");

  const result = React.useMemo(() => buildListUnsubscribe(input.split(/\n+/)), [input]);
  const hasUris = input.trim() !== "";

  const postLine = result.listUnsubscribePost
    ? `List-Unsubscribe-Post: ${result.listUnsubscribePost}`
    : "";

  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        <MailX className="mt-0.5 size-4 shrink-0" aria-hidden />
        Header values are assembled locally in your browser — nothing is sent, pinged, or
        verified online. ToolHub cannot check that an endpoint actually honors one-click
        unsubscription; test it with a real message.
      </p>

      <div className="rounded-xl border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
          <Label htmlFor="lu-input" className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Unsubscribe URIs (one per line)
          </Label>
          <div className="flex gap-1.5">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setInput(SAMPLE.join("\n"))}
              disabled={input.length > 0}
            >
              Sample
            </Button>
            <Button variant="outline" size="sm" onClick={() => setInput("")} disabled={!input}>
              Clear
            </Button>
          </div>
        </div>
        <Textarea
          id="lu-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={"mailto:unsubscribe@example.com\nhttps://example.com/unsubscribe?u=123"}
          className="h-28 resize-y border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
          spellCheck={false}
        />
      </div>

      {hasUris ? (
        <>
          <div className="rounded-xl border bg-card">
            <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
              <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Header values (RFC 8058)
              </span>
              <CopyButton
                text={[`List-Unsubscribe: ${result.listUnsubscribe}`, postLine].filter(Boolean).join("\n")}
                label="Copy headers"
              />
            </div>
            <div className="space-y-2 px-3 py-3">
              <p className="font-mono text-xs leading-relaxed break-all whitespace-pre-wrap">
                List-Unsubscribe: {result.listUnsubscribe || "(no valid URI)"}
              </p>
              {postLine ? (
                <p className="font-mono text-xs leading-relaxed break-all whitespace-pre-wrap">
                  {postLine}
                </p>
              ) : null}
            </div>
          </div>

          <ul className="space-y-1 text-xs leading-relaxed">
            {result.checks.map((check, index) => (
              <li key={`${check.uri}-${index}`} className="flex items-start gap-2">
                <span
                  className={cn(
                    "mt-1 size-1.5 shrink-0 rounded-full",
                    check.kind === "https" && "bg-emerald-500",
                    check.kind === "mailto" && "bg-blue-500",
                    check.kind === "http" && "bg-amber-500",
                    check.kind === "invalid" && "bg-destructive",
                  )}
                  aria-hidden
                />
                <span className="font-mono break-all">{check.uri || "(empty line)"}</span>
                <span className="text-muted-foreground">
                  {check.kind === "https" && "— https: one-click capable"}
                  {check.kind === "mailto" && "— mailto: no one-click"}
                  {check.kind === "http" && `— ${check.reason}`}
                  {check.kind === "invalid" && `— ${check.reason}`}
                </span>
              </li>
            ))}
          </ul>

          {result.errors.length > 0 ? (
            <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs leading-relaxed text-destructive">
              {result.errors.map((error) => (
                <p key={error}>{error}</p>
              ))}
            </div>
          ) : null}
          {result.warnings.length > 0 ? (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
              {result.warnings.map((warning) => (
                <p key={warning}>{warning}</p>
              ))}
            </div>
          ) : null}
        </>
      ) : (
        <p className="rounded-xl border bg-card px-3 py-6 text-center text-xs text-muted-foreground">
          Paste at least one mailto: address or https:// URL — the headers appear as you type.
        </p>
      )}
    </div>
  );
}
