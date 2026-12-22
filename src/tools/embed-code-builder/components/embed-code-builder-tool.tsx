"use client";

import * as React from "react";
import { CircleAlert, CodeXml, Download, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import {
  buildEmbed,
  MAX_CAPTION_LENGTH,
  MAX_URL_LENGTH,
  type EmbedErrorKind,
  type EmbedResult,
} from "../engine";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { CopyButton } from "@/components/shared/copy-button";

const ERROR_LABELS: Record<EmbedErrorKind, string> = {
  "empty-input": "Empty input",
  "too-long": "Input too long",
  "invalid-url": "Invalid URL",
  "unsupported-host": "Unsupported host",
  "not-a-post-url": "Not a post URL",
  "unresolved-short-link": "Short link needs the full URL",
};

export default function EmbedCodeBuilderTool() {
  const [url, setUrl] = React.useState("");
  const [privacyEnhanced, setPrivacyEnhanced] = React.useState(true);
  const [widthInput, setWidthInput] = React.useState("560");
  const [caption, setCaption] = React.useState("View post");
  const [result, setResult] = React.useState<EmbedResult | null>(null);
  const [announce, setAnnounce] = React.useState("");

  const generate = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedWidth = widthInput.trim();
    const parsedWidth =
      trimmedWidth === "" ? undefined : Number(trimmedWidth);
    const usableWidth =
      parsedWidth !== undefined && Number.isFinite(parsedWidth)
        ? parsedWidth
        : undefined;

    const next = buildEmbed(url, {
      youtubePrivacyEnhanced: privacyEnhanced,
      width: usableWidth,
      caption,
    });
    setResult(next);
    setAnnounce(
      next.ok
        ? `${next.platformLabel} embed snippet generated as text.`
        : `Error: ${next.message}`,
    );
  };

  const downloadHtml = () => {
    if (!result || !result.ok) {
      return;
    }
    const filename = `embed-${result.platform}-${result.id}.html`;
    const blob = new Blob([result.code], { type: "text/html;charset=utf-8" });
    const blobUrl = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = blobUrl;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(blobUrl);
    toast.success(`Saved ${filename}`);
  };

  return (
    <div className="min-w-0 space-y-4">
      <div aria-live="polite" className="sr-only">
        {announce}
      </div>

      <p className="flex items-start gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          Runs in your browser. The link is parsed locally and the embed snippet is
          assembled as plain text. ToolHub never requests the URL, loads platform
          scripts, or renders the snippet; any platform frame or script only loads
          after you paste the snippet into your own site.
        </span>
      </p>

      <form
        onSubmit={generate}
        className="min-w-0 space-y-4 rounded-xl border bg-card p-4"
      >
        <div className="min-w-0 space-y-1.5">
          <Label htmlFor="embed-url" className="text-xs">
            Post or video URL
          </Label>
          <div className="flex min-w-0 flex-col gap-2 sm:flex-row">
            <Input
              id="embed-url"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              maxLength={MAX_URL_LENGTH}
              placeholder="https://www.youtube.com/watch?v=..."
              className="min-w-0 font-mono text-xs"
              spellCheck={false}
              autoComplete="off"
              aria-describedby="embed-url-hint"
            />
            <Button type="submit" className="sm:shrink-0">
              <CodeXml aria-hidden />
              Generate
            </Button>
          </div>
          <p
            id="embed-url-hint"
            className="text-xs leading-relaxed text-muted-foreground"
          >
            Supports YouTube, X/Twitter, Instagram, Facebook video links, and TikTok
            video links. URL input is capped at{" "}
            {MAX_URL_LENGTH.toLocaleString("en-US")} characters (
            {url.length.toLocaleString("en-US")} used).
          </p>
        </div>

        <div className="flex min-w-0 flex-wrap items-end gap-x-5 gap-y-3">
          <div className="flex max-w-full items-center gap-2 pb-1">
            <Switch
              id="privacy-enhanced"
              checked={privacyEnhanced}
              onCheckedChange={setPrivacyEnhanced}
            />
            <Label
              htmlFor="privacy-enhanced"
              className="text-xs leading-snug whitespace-normal"
            >
              Use privacy-enhanced YouTube domain (youtube-nocookie.com)
            </Label>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="embed-width" className="text-xs text-muted-foreground">
              Width (px)
            </Label>
            <Input
              id="embed-width"
              type="number"
              inputMode="numeric"
              min={200}
              max={1200}
              step={10}
              value={widthInput}
              onChange={(event) => setWidthInput(event.target.value)}
              placeholder="560"
              className="h-8 w-28 font-mono text-xs"
              aria-describedby="embed-width-hint"
            />
          </div>

          <div className="min-w-0 flex-1 space-y-1.5 basis-56">
            <Label htmlFor="embed-caption" className="text-xs text-muted-foreground">
              Caption (link text)
            </Label>
            <Input
              id="embed-caption"
              value={caption}
              onChange={(event) =>
                setCaption(event.target.value.slice(0, MAX_CAPTION_LENGTH))
              }
              maxLength={MAX_CAPTION_LENGTH}
              placeholder="View post"
              className="h-8 min-w-0 text-xs"
            />
          </div>
        </div>

        <p
          id="embed-width-hint"
          className="text-xs leading-relaxed text-muted-foreground"
        >
          Width applies to the YouTube and Facebook iframes and is clamped to
          200-1200. Default is 560 for both when left as-is; clear the field for
          per-platform defaults (YouTube 560, Facebook 500). Heights default to 315
          for YouTube and 280 for Facebook. Captions are limited to{" "}
          {MAX_CAPTION_LENGTH} characters and are HTML-escaped in the snippet.
        </p>
      </form>

      {result && !result.ok ? (
        <div
          role="alert"
          className="rounded-xl border border-destructive/40 bg-destructive/5 p-4"
        >
          <div className="flex items-start gap-2">
            <CircleAlert
              className="mt-0.5 size-4 shrink-0 text-destructive"
              aria-hidden
            />
            <div className="min-w-0 space-y-1">
              <p className="text-sm font-medium text-destructive">
                {ERROR_LABELS[result.kind]}
              </p>
              <p className="text-sm leading-relaxed break-words text-muted-foreground">
                {result.message}
              </p>
            </div>
          </div>
        </div>
      ) : null}

      {result && result.ok ? (
        <div className="min-w-0 space-y-4">
          <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full border bg-muted px-2 py-0.5 font-medium">
              {result.platformLabel}
            </span>
            <span className="rounded-full border bg-muted px-2 py-0.5">
              {result.kind}
            </span>
            <span className="min-w-0 break-all font-mono text-muted-foreground">
              {result.canonicalUrl}
            </span>
          </div>

          <div className="min-w-0 overflow-hidden rounded-xl border bg-card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
              <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Embed snippet (HTML text)
              </span>
              <div className="flex flex-wrap items-center gap-1">
                <CopyButton text={result.code} label="Copy HTML" />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={downloadHtml}
                  aria-label="Download embed snippet as HTML"
                >
                  <Download aria-hidden />
                  Download .html
                </Button>
              </div>
            </div>
            <div className="min-w-0 max-w-full overflow-x-auto">
              <pre
                className="w-max min-w-full whitespace-pre p-3 font-mono text-xs leading-relaxed"
                tabIndex={0}
                aria-label="Generated embed HTML snippet"
              >
                {result.code}
              </pre>
            </div>
            <div className="border-t px-3 py-1.5 text-xs text-muted-foreground">
              {result.code.length.toLocaleString("en-US")} characters | shown as
              text only, never rendered here
            </div>
          </div>

          <section
            className="min-w-0 rounded-xl border bg-card p-4"
            aria-label="Embed notes"
          >
            <h3 className="text-sm font-medium">Before you paste this snippet</h3>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-muted-foreground">
              {result.notes.map((note) => (
                <li key={note} className="break-words">
                  {note}
                </li>
              ))}
            </ul>
          </section>
        </div>
      ) : null}
    </div>
  );
}