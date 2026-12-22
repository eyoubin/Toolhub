"use client";

import { classifyChar } from "../engine/detector";
import { cn } from "cn";

const SCRIPT_CLASS = {
  latin: "text-blue-600 dark:text-blue-400",
  cyrillic: "text-amber-600 dark:text-amber-400",
  other: "",
} as const;

const MAX_HIGHLIGHT_CHARS = 200_000;

interface Run {
  script: "latin" | "cyrillic" | "other";
  swapped: boolean;
  text: string;
}

/**
 * Colors every character by script (Latin blue, Cyrillic amber, other muted)
 * and — when the caller supplies per-character swap flags (1:1 modes) —
 * marks exactly the letters that were converted between scripts.
 */
export function ScriptHighlightedText({
  text,
  swapped,
}: {
  text: string;
  swapped?: boolean[] | null;
}) {
  if (text.length > MAX_HIGHLIGHT_CHARS) {
    return (
      <div className="h-full overflow-auto p-3 font-mono text-sm whitespace-pre-wrap">
        {text}
      </div>
    );
  }

  const chars = Array.from(text);
  const runs: Run[] = [];
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i] as string;
    const script = classifyChar(ch);
    const isSwapped = swapped?.[i] === true;
    const last = runs[runs.length - 1];
    if (last && last.script === script && last.swapped === isSwapped) {
      last.text += ch;
    } else {
      runs.push({ script, swapped: isSwapped, text: ch });
    }
  }

  return (
    <div className="h-full overflow-auto p-3 font-mono text-sm leading-relaxed break-words whitespace-pre-wrap">
      {runs.map((run, i) => (
        <span
          key={i}
          className={cn(
            SCRIPT_CLASS[run.script],
            run.swapped &&
              "rounded-sm bg-amber-500/25 underline decoration-amber-500/70 underline-offset-4",
          )}
        >
          {run.text}
        </span>
      ))}
    </div>
  );
}
