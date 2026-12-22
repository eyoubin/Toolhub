"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/shared/copy-button";
import { PresetBar } from "@/components/tools/preset-bar";
import { FLAG_CHARS, findMatches, highlightSegments, replaceText, type FlagChar } from "../engine/regex";

const FLAG_LABELS: Record<FlagChar, string> = {
  g: "Global (g)",
  i: "Ignore case (i)",
  m: "Multiline (m)",
  s: "Dot matches newline (s)",
  u: "Unicode (u)",
};

const EMAIL_PRESET = {
  label: "Email",
  pattern: "[\\w.+-]+@[\\w-]+\\.[\\w.-]+",
  flags: "g",
  text: "Contact sales@example.com or support+billing@mail.example.org today.",
};

const PRESETS = [
  EMAIL_PRESET,
  {
    label: "ISO date",
    pattern: "(?<year>\\d{4})-(?<month>\\d{2})-(?<day>\\d{2})",
    flags: "g",
    text: "Released 2026-11-14 and updated 2026-12-01.",
  },
  {
    label: "IPv4",
    pattern: "\\b(?:\\d{1,3}\\.){3}\\d{1,3}\\b",
    flags: "g",
    text: "Hosts 10.0.0.1, 192.168.1.254 and 8.8.8.8 responded.",
  },
  {
    label: "Hex colour",
    pattern: "#(?:[0-9a-f]{3}){1,2}\\b",
    flags: "gi",
    text: "Brand #1A2B3C, accent #fff and background #F0F0F0.",
  },
];

const MAX_TEXT_LENGTH = 200_000;

export default function RegexTesterTool() {
  const [pattern, setPattern] = React.useState(EMAIL_PRESET.pattern);
  const [flags, setFlags] = React.useState(EMAIL_PRESET.flags);
  const [text, setText] = React.useState(EMAIL_PRESET.text);
  const [replacement, setReplacement] = React.useState("<$&>");

  const tooLong = text.length > MAX_TEXT_LENGTH;

  const result = React.useMemo(
    () => (tooLong ? null : findMatches(pattern, flags, text)),
    [pattern, flags, text, tooLong],
  );

  const replaced = React.useMemo(
    () => (tooLong || pattern === "" ? null : replaceText(pattern, flags, text, replacement)),
    [pattern, flags, text, replacement, tooLong],
  );

  function toggleFlag(flag: FlagChar) {
    setFlags((current) => (current.includes(flag) ? current.replace(flag, "") : current + flag));
  }

  function loadPreset(preset: (typeof PRESETS)[number]) {
    setPattern(preset.pattern);
    setFlags(preset.flags);
    setText(preset.text);
  }

  const matchLines = result && result.ok
    ? result.matches.map((match) => `${match.index}\t${match.text}`)
    : [];

  return (
    <div className="space-y-4">
      <p className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        Patterns run in your browser using JavaScript RegExp syntax. Nothing is uploaded. A very
        expensive pattern can slow the tab, so keep test text short.
      </p>

      <div className="flex flex-wrap gap-1.5">
        {PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => loadPreset(preset)}
            className="rounded-full border px-2.5 py-1 text-[11px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            {preset.label}
          </button>
        ))}
      </div>

      <PresetBar
        toolSlug="regex-tester"
        onCapture={() => ({ pattern, flags, text, replacement })}
        onApply={(data) => {
          const d = (data ?? {}) as Record<string, unknown>;
          if (typeof d.pattern === "string") setPattern(d.pattern);
          if (typeof d.flags === "string") setFlags(d.flags);
          if (typeof d.text === "string") setText(d.text);
          if (typeof d.replacement === "string") setReplacement(d.replacement);
        }}
        storageDetail="Saved fields: pattern, flags, test text and replacement."
      />

      <div className="space-y-3 rounded-xl border bg-card p-3">
        <div className="space-y-1.5">
          <Label htmlFor="rx-pattern" className="text-xs text-muted-foreground">Pattern</Label>
          <div className="flex items-center gap-2 font-mono text-sm">
            <span className="text-muted-foreground">/</span>
            <Input
              id="rx-pattern"
              value={pattern}
              onChange={(event) => setPattern(event.target.value)}
              className="font-mono"
              spellCheck={false}
              autoComplete="off"
            />
            <span className="text-muted-foreground">/{flags}</span>
          </div>
          {result && !result.ok ? (
            <p role="alert" className="text-xs text-destructive">{result.message}</p>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Flags">
          {FLAG_CHARS.map((flag) => {
            const active = flags.includes(flag);
            return (
              <button
                key={flag}
                type="button"
                aria-pressed={active}
                onClick={() => toggleFlag(flag)}
                className={
                  active
                    ? "rounded-md border border-primary bg-primary px-2.5 py-1 text-xs text-primary-foreground"
                    : "rounded-md border bg-background px-2.5 py-1 text-xs hover:bg-accent"
                }
              >
                {FLAG_LABELS[flag]}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="rx-text" className="text-xs text-muted-foreground">Test text</Label>
        <Textarea
          id="rx-text"
          value={text}
          onChange={(event) => setText(event.target.value)}
          spellCheck={false}
          className="min-h-32 font-mono text-xs"
        />
        {tooLong ? (
          <p role="alert" className="text-xs text-destructive">
            Test text is over {MAX_TEXT_LENGTH.toLocaleString("en-US")} characters. Shorten it to test here.
          </p>
        ) : null}
      </div>

      {result && result.ok ? (
        <div className="space-y-3 rounded-xl border bg-card p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium">
              {result.count.toLocaleString("en-US")} match{result.count === 1 ? "" : "es"}
              {result.truncated ? (
                <span className="ml-2 text-xs font-normal text-muted-foreground">showing first {result.matches.length}</span>
              ) : null}
            </p>
            {matchLines.length > 0 ? <CopyButton text={matchLines.join("\n")} label="Copy matches" /> : null}
          </div>

          <p className="whitespace-pre-wrap break-words rounded-lg border bg-muted/30 p-3 font-mono text-xs">
            {highlightSegments(text, result.matches).map((segment, index) =>
              segment.hit ? (
                <mark key={index} className="rounded bg-amber-300/70 px-0.5 text-foreground dark:bg-amber-500/50">
                  {segment.text}
                </mark>
              ) : (
                <span key={index}>{segment.text}</span>
              ),
            )}
          </p>

          {result.matches.length > 0 ? (
            <div className="max-h-72 overflow-auto rounded-lg border">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-muted text-left text-[10px] uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-3 py-1.5">#</th>
                    <th className="px-3 py-1.5">Index</th>
                    <th className="px-3 py-1.5">Match</th>
                    <th className="px-3 py-1.5">Groups</th>
                  </tr>
                </thead>
                <tbody>
                  {result.matches.map((match, index) => {
                    const named = Object.entries(match.named);
                    return (
                      <tr key={`${match.index}-${index}`} className="border-t align-top">
                        <td className="px-3 py-1 text-muted-foreground">{index + 1}</td>
                        <td className="px-3 py-1 font-mono">{match.index}</td>
                        <td className="break-all px-3 py-1 font-mono">{match.text === "" ? "(empty)" : match.text}</td>
                        <td className="px-3 py-1 font-mono">
                          {match.groups.length === 0 && named.length === 0 ? (
                            <span className="text-muted-foreground">none</span>
                          ) : (
                            <>
                              {match.groups.map((group, groupIndex) => (
                                <div key={groupIndex}>
                                  ${groupIndex + 1}: {group ?? <span className="text-muted-foreground">undefined</span>}
                                </div>
                              ))}
                              {named.map(([name, value]) => (
                                <div key={name}>
                                  {name}: {value ?? <span className="text-muted-foreground">undefined</span>}
                                </div>
                              ))}
                            </>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : null}

          <div className="space-y-2 border-t pt-3">
            <Label htmlFor="rx-replacement" className="text-xs text-muted-foreground">
              Replace with (supports $1, $&lt;name&gt;, $&amp;)
            </Label>
            <div className="flex gap-2">
              <Input
                id="rx-replacement"
                value={replacement}
                onChange={(event) => setReplacement(event.target.value)}
                className="font-mono"
                spellCheck={false}
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => setReplacement("")}
                disabled={replacement === ""}
              >
                Clear
              </Button>
            </div>
            {replaced && replaced.ok ? (
              <div className="space-y-1.5">
                <div className="flex justify-end">
                  <CopyButton text={replaced.output} label="Copy result" />
                </div>
                <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-lg border bg-muted/30 p-3 font-mono text-xs">
                  {replaced.output}
                </pre>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
