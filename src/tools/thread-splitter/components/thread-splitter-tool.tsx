"use client";

import * as React from "react";
import { Eraser, Info, Rows3, Split } from "lucide-react";
import { PLATFORM_PRESETS, type ThreadPlatform } from "../engine/presets";
import { splitThread, type SplitNumbering } from "../engine/split";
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
import { Textarea } from "@/components/ui/textarea";
import { CopyButton } from "@/components/shared/copy-button";
import { DownloadButton } from "@/components/shared/download-button";
import { FileTextLoader } from "@/components/tools/file-text-loader";

type PlatformChoice = ThreadPlatform | "custom";

const PLATFORM_OPTIONS: readonly { value: PlatformChoice; label: string }[] = [
  { value: "x", label: `X (${PLATFORM_PRESETS.x})` },
  { value: "bluesky", label: `Bluesky (${PLATFORM_PRESETS.bluesky})` },
  { value: "mastodon", label: `Mastodon (${PLATFORM_PRESETS.mastodon})` },
  { value: "linkedin", label: `LinkedIn (${PLATFORM_PRESETS.linkedin})` },
  { value: "custom", label: "Custom limit" },
];

const NUMBERING_OPTIONS: readonly { value: SplitNumbering; label: string }[] = [
  { value: "1/n", label: "1/n" },
  { value: "bracket", label: "[1/n]" },
  { value: "dot", label: "1." },
  { value: "none", label: "No numbering" },
];

const SAMPLE = [
  "We shipped a new workspace today: a local thread splitter for long drafts. It runs entirely in the browser, so the draft never leaves the device.",
  "Use a platform preset or a custom limit, choose a numbering style, and review each boundary before publishing. The splitter prefers paragraph and sentence breaks, but links and emoji can still need manual adjustment.",
  "No post is sent to a social network. Copy the sequence, check the counts, and publish from your own client when it is ready.",
].join("\n\n");

export default function ThreadSplitterTool() {
  const [input, setInput] = React.useState("");
  const [platform, setPlatform] = React.useState<PlatformChoice>("x");
  const [customLimit, setCustomLimit] = React.useState("280");
  const [numbering, setNumbering] = React.useState<SplitNumbering>("1/n");

  const limit =
    platform === "custom" ? Number(customLimit) : PLATFORM_PRESETS[platform];

  const result = React.useMemo(
    () =>
      input.trim() === ""
        ? null
        : splitThread(input, {
            limit,
            numbering,
          }),
    [input, limit, numbering],
  );

  const fullSequence = result?.ok
    ? result.posts.map((post) => post.text).join("\n\n")
    : "";

  const summary = React.useMemo(() => {
    if (!result) return "";
    const lines = [
      "Thread splitter sequence",
      `Platform: ${platform === "custom" ? "Custom" : PLATFORM_PRESETS[platform]} characters`,
      `Limit: ${Number.isFinite(limit) ? limit : customLimit}`,
      `Numbering: ${numbering === "none" ? "none" : numbering}`,
    ];
    if (result.ok) {
      lines.push(`Posts: ${result.total}`);
      if (result.warnings.length > 0) lines.push(`Warnings: ${result.warnings.join("; ")}`);
      if (fullSequence) lines.push("", fullSequence);
    } else {
      lines.push(`Issue: ${result.error}`);
    }
    return lines.join("\n");
  }, [customLimit, fullSequence, limit, numbering, platform, result]);

  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        <Split className="mt-0.5 size-4 shrink-0" aria-hidden />
        The draft is split locally in this browser. Nothing is published, scheduled, or sent to a
        social network. Review the boundaries and counts before copying a sequence into a publishing
        tool.
      </p>

      <section className="rounded-2xl border bg-card p-4">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div className="space-y-1.5">
            <Label htmlFor="thread-platform" className="text-xs text-muted-foreground">
              Destination
            </Label>
            <Select
              value={platform}
              onValueChange={(value) => setPlatform(value as PlatformChoice)}
            >
              <SelectTrigger id="thread-platform" className="h-9 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PLATFORM_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="thread-limit" className="text-xs text-muted-foreground">
              Character limit
            </Label>
            {platform === "custom" ? (
              <Input
                id="thread-limit"
                type="number"
                min={10}
                step={1}
                value={customLimit}
                onChange={(event) => setCustomLimit(event.target.value)}
                className="h-9 font-mono text-xs"
              />
            ) : (
              <div
                id="thread-limit"
                className="flex h-9 items-center rounded-lg border bg-muted/30 px-2.5 font-mono text-xs"
              >
                {PLATFORM_PRESETS[platform]} characters
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="thread-numbering" className="text-xs text-muted-foreground">
              Numbering
            </Label>
            <Select
              value={numbering}
              onValueChange={(value) => setNumbering(value as SplitNumbering)}
            >
              <SelectTrigger id="thread-numbering" className="h-9 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {NUMBERING_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-end gap-2 md:pt-5">
            <FileTextLoader accept=".txt,.md,.markdown" onText={setInput} />
            <Button type="button" variant="ghost" size="sm" onClick={() => setInput(SAMPLE)}>
              Load sample
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => setInput("")}
              disabled={!input}
              aria-label="Clear draft"
            >
              <Eraser aria-hidden />
            </Button>
          </div>
        </div>
      </section>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <section className="overflow-hidden rounded-2xl border bg-card">
          <div className="flex items-center justify-between border-b px-4 py-3">
            <Label htmlFor="thread-input" className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Long draft
            </Label>
            <span className="font-mono text-[11px] text-muted-foreground">
              {Array.from(input).length.toLocaleString("en-US")} code points
            </span>
          </div>
          <Textarea
            id="thread-input"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Paste the long draft here..."
            className="min-h-[460px] resize-y rounded-none border-0 text-sm shadow-none focus-visible:ring-0 dark:bg-transparent"
            spellCheck
          />
        </section>

        <section className="flex min-h-[420px] flex-col rounded-2xl border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
            <div>
              <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Numbered sequence
              </h2>
              <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                {result?.ok
                  ? `${result.total} post${result.total === 1 ? "" : "s"} / limit ${Number.isFinite(limit) ? limit : customLimit}`
                  : "Nothing to split yet"}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <CopyButton text={fullSequence} label="Copy sequence" />
              <DownloadButton text={fullSequence} filename="thread.txt" label="Download .txt" />
            </div>
          </div>

          <div className="flex-1 space-y-3 overflow-auto p-4">
            {!result ? (
              <p className="text-xs leading-relaxed text-muted-foreground">
                Paste a draft to see numbered posts, counts, and any hard-split warnings.
              </p>
            ) : result.ok ? (
              result.posts.length === 0 ? (
                <p className="text-xs leading-relaxed text-muted-foreground">
                  The draft contains only whitespace, so there are no posts to show.
                </p>
              ) : (
                result.posts.map((post) => (
                  <article key={post.index} className="rounded-xl border bg-background p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                          <Rows3 className="size-3" aria-hidden />
                          Post {post.index} of {post.total}
                        </span>
                        <span className="rounded-full border bg-muted/30 px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
                          {post.charCount} / {Number.isFinite(limit) ? limit : customLimit}
                        </span>
                        {post.hardSplit ? (
                          <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-800 dark:text-amber-300">
                            Hard split
                          </span>
                        ) : null}
                      </div>
                      <CopyButton text={post.text} label={`Copy post ${post.index}`} />
                    </div>
                    <div className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed">
                      {post.text}
                    </div>
                  </article>
                ))
              )
            ) : (
              <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs leading-relaxed text-destructive">
                {result.error}
              </p>
            )}

            {result?.ok && result.warnings.length > 0 ? (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
                <p className="font-medium">Split notes</p>
                <ul className="mt-1 space-y-1">
                  {result.warnings.map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>

          <div className="border-t px-4 py-3">
            <p className="flex items-start gap-2 text-[11px] leading-relaxed text-muted-foreground">
              <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              Counts use Unicode code points, not each network&#39;s exact weighted length. Links,
              emoji, and long tokens may need manual adjustment.
            </p>
            <p className="mt-1 font-mono text-[11px] text-muted-foreground">
              {summary ? "Summary ready to copy." : "Add a draft to build a sequence."}
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}