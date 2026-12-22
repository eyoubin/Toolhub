"use client";

import * as React from "react";
import { Info, ScanSearch, ShieldCheck, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CopyButton } from "@/components/shared/copy-button";
import {
  inspectSocialUrl,
  MAX_URL_LENGTH,
  type SocialUrlInspection,
} from "../engine";

const SAMPLES = [
  { label: "X", url: "https://x.com/jack/status/20" },
  { label: "YouTube", url: "https://youtu.be/dQw4w9WgXcQ?si=demo" },
  {
    label: "Instagram",
    url: "https://www.instagram.com/p/CxYzAbCdEfG/?igsh=demo",
  },
] as const;

export default function SocialLinkInspectorTool() {
  const [input, setInput] = React.useState("");
  const [result, setResult] = React.useState<SocialUrlInspection | null>(null);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResult(inspectSocialUrl(input));
  }

  function applySample(url: string) {
    setInput(url);
    setResult(inspectSocialUrl(url));
  }

  function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
    setInput(event.target.value);
    if (result !== null) setResult(null);
  }

  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
        Parsing runs in your browser and inspects the URL text only. The tool
        never requests the post, its media, or redirects, and it cannot expand
        short links. Nothing is sent to ToolHub or any other service.
      </p>

      <form
        onSubmit={handleSubmit}
        className="space-y-2 rounded-xl border bg-card p-4"
      >
        <Label htmlFor="social-url-input">Social post URL</Label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            id="social-url-input"
            value={input}
            onChange={handleChange}
            maxLength={MAX_URL_LENGTH}
            placeholder="https://x.com/user/status/1234567890"
            className="font-mono text-xs sm:flex-1"
            spellCheck={false}
            autoComplete="off"
            inputMode="url"
            aria-describedby="social-url-help"
          />
          <Button type="submit" className="w-full sm:w-auto">
            <ScanSearch aria-hidden /> Inspect
          </Button>
        </div>
        <div
          id="social-url-help"
          className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground"
        >
          <span>
            X/Twitter, YouTube, Instagram, Facebook, and TikTok post links.
            Press Enter to inspect.
          </span>
          <span className="font-mono">
            {input.length.toLocaleString("en-US")} /{" "}
            {MAX_URL_LENGTH.toLocaleString("en-US")} characters
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-muted-foreground">
          <span>Try a sample:</span>
          {SAMPLES.map((sample) => (
            <Button
              key={sample.label}
              type="button"
              variant="outline"
              size="xs"
              onClick={() => applySample(sample.url)}
            >
              {sample.label}
            </Button>
          ))}
        </div>
      </form>

      {result && result.ok ? (
        <section
          aria-live="polite"
          aria-label="Inspection result"
          className="space-y-4 rounded-xl border bg-card p-4"
        >
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">{result.platformLabel}</Badge>
            <Badge variant="outline" className="font-mono">
              {result.kind}
            </Badge>
            {!result.resolved ? (
              <Badge variant="destructive">Unresolved short link</Badge>
            ) : null}
          </div>

          {!result.resolved ? (
            <p className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-900 dark:text-amber-200">
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
              This is a short link. Short links cannot be expanded offline
              because expanding them requires visiting the site and following
              redirects. The fields below describe the link text only.
            </p>
          ) : null}

          <dl className="grid gap-3 text-xs sm:grid-cols-2">
            <div className="space-y-1">
              <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">
                Kind
              </dt>
              <dd className="font-mono">{result.kind}</dd>
            </div>
            <div className="space-y-1">
              <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">
                ID
              </dt>
              <dd className="break-all font-mono">{result.id}</dd>
            </div>
            {result.handle ? (
              <div className="space-y-1">
                <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">
                  Handle
                </dt>
                <dd className="break-all font-mono">@{result.handle}</dd>
              </div>
            ) : null}
          </dl>

          <div className="space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] uppercase tracking-wide text-muted-foreground">
                Canonical URL
              </span>
              <CopyButton text={result.canonicalUrl} label="Copy canonical" />
            </div>
            <p className="break-all rounded-lg border bg-muted/40 px-3 py-2 font-mono text-xs">
              {result.canonicalUrl}
            </p>
          </div>

          <div className="space-y-1">
            <span className="text-[11px] uppercase tracking-wide text-muted-foreground">
              Original URL
            </span>
            <p className="break-all rounded-lg border bg-muted/20 px-3 py-2 font-mono text-xs text-muted-foreground">
              {result.originalUrl}
            </p>
          </div>

          <div className="space-y-1">
            <span className="text-[11px] uppercase tracking-wide text-muted-foreground">
              Warnings
            </span>
            {result.warnings.length > 0 ? (
              <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
                {result.warnings.map((warning, index) => (
                  <li key={`${index}-${warning}`}>{warning}</li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-muted-foreground">
                No warnings. The URL already matches the canonical shape.
              </p>
            )}
          </div>
        </section>
      ) : null}

      {result && !result.ok ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-3"
        >
          <TriangleAlert
            className="mt-0.5 size-4 shrink-0 text-destructive"
            aria-hidden
          />
          <div className="space-y-1">
            <p className="text-sm font-medium text-destructive">
              Could not inspect this link
            </p>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {result.message}
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
