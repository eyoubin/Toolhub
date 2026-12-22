"use client";

import * as React from "react";
import { AlertTriangle, CheckCircle2, Clock, Eraser, ShieldAlert } from "lucide-react";
import { decodeJwt, type DecodedJwt } from "../engine/jwt";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { CopyButton } from "@/components/shared/copy-button";
import { cn } from "cn";

const SAMPLE =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyLTQyIiwibmFtZSI6IkFuaWthIiwiaWF0IjoxNzkzNTAwMDAwLCJleHAiOjQxMDI0NDQ4MDB9.signature";

function formatRelative(seconds: number): string {
  const abs = Math.abs(seconds);
  const units: [string, number][] = [
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
    ["second", 1],
  ];
  for (const [name, size] of units) {
    if (abs >= size || name === "second") {
      const count = Math.floor(abs / size);
      const label = `${count} ${name}${count === 1 ? "" : "s"}`;
      return seconds >= 0 ? `in ${label}` : `${label} ago`;
    }
  }
  return "now";
}

function ClaimStatus({ decoded }: { decoded: DecodedJwt }) {
  if (decoded.expiresAt === null) {
    return (
      <p className="flex items-center gap-2 text-xs text-muted-foreground">
        <Clock className="size-3.5" aria-hidden /> No exp claim — this token does not expire.
      </p>
    );
  }
  const expiry = decoded.expiresAt.toLocaleString();
  if (decoded.expired) {
    return (
      <p className="flex items-center gap-2 text-xs text-destructive">
        <AlertTriangle className="size-3.5" aria-hidden />
        Expired {formatRelative(decoded.expiresInSeconds ?? 0)} ({expiry})
      </p>
    );
  }
  return (
    <p className="flex items-center gap-2 text-xs text-emerald-600 dark:text-emerald-400">
      <CheckCircle2 className="size-3.5" aria-hidden />
      Valid until {expiry} · expires {formatRelative(decoded.expiresInSeconds ?? 0)}
    </p>
  );
}

export default function JwtDecoderTool() {
  const [token, setToken] = React.useState("");

  const result = React.useMemo<{ decoded: DecodedJwt | null; error: string | null }>(() => {
    if (!token.trim()) return { decoded: null, error: null };
    try {
      return { decoded: decodeJwt(token), error: null };
    } catch (caught) {
      return {
        decoded: null,
        error: caught instanceof Error ? caught.message : "This does not look like a JWT.",
      };
    }
  }, [token]);

  const { decoded, error } = result;
  const headerJson = decoded ? JSON.stringify(decoded.header, null, 2) : "";
  const payloadJson = decoded ? JSON.stringify(decoded.payload, null, 2) : "";

  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
        <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
        Decoding is not verification. This tool reads the header and claims but cannot confirm
        the signature, so never trust a token&apos;s contents based on this view alone.
      </p>

      <div className="rounded-xl border bg-card">
        <div className="flex items-center justify-between border-b px-3 py-2">
          <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Encoded token</span>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" onClick={() => setToken(SAMPLE)}>Load sample</Button>
            <Button variant="ghost" size="icon-sm" onClick={() => setToken("")} disabled={!token} aria-label="Clear token">
              <Eraser aria-hidden />
            </Button>
          </div>
        </div>
        <Textarea
          value={token}
          onChange={(event) => setToken(event.target.value)}
          placeholder="Paste a JWT (header.payload.signature)…"
          className="h-28 resize-none rounded-b-xl border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
          spellCheck={false}
        />
      </div>

      {error ? (
        <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {error}
        </p>
      ) : null}

      {decoded ? (
        <>
          <div className="rounded-lg border bg-muted/30 px-3 py-2 space-y-1.5">
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Claims</p>
            <ClaimStatus decoded={decoded} />
            {decoded.notYetValid ? (
              <p className="flex items-center gap-2 text-xs text-amber-600 dark:text-amber-400">
                <Clock className="size-3.5" aria-hidden />
                Not valid before {decoded.notBefore?.toLocaleString()}
              </p>
            ) : null}
            {decoded.issuedAt ? (
              <p className="text-xs text-muted-foreground">Issued {decoded.issuedAt.toLocaleString()}</p>
            ) : null}
            <p className="text-xs text-muted-foreground">
              Algorithm: <span className="font-mono">{decoded.algorithm ?? "not set"}</span>
              {decoded.algorithm === "none" ? " — unsigned token, reject it server-side" : null}
            </p>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            {[
              { label: "Header", json: headerJson, className: "" },
              { label: "Payload", json: payloadJson, className: "" },
              { label: "Signature (not verified)", json: decoded.signature, className: "break-all" },
            ].map((part) => (
              <div key={part.label} className="flex flex-col rounded-xl border bg-card">
                <div className="flex items-center justify-between border-b px-3 py-2">
                  <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{part.label}</span>
                  <CopyButton text={part.json} />
                </div>
                <pre className={cn("max-h-80 overflow-auto p-3 font-mono text-xs whitespace-pre-wrap", part.className)}>
                  {part.json}
                </pre>
              </div>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
