"use client";

import { TriangleAlert } from "lucide-react";
import type { AnalysisResult } from "../engine/detector";
import { ScriptBreakdownBar } from "@/components/shared/script-breakdown-bar";

export function AnalysisPanel({
  analysis,
  showMixedWords,
}: {
  analysis: AnalysisResult;
  showMixedWords: boolean;
}) {
  return (
    <div className="space-y-4">
      {analysis.anomaly.level === "warning" ? (
        <div
          role="alert"
          className="flex gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-4"
        >
          <TriangleAlert className="mt-0.5 size-5 shrink-0 text-amber-600 dark:text-amber-500" aria-hidden />
          <div className="space-y-1">
            <p className="text-sm font-semibold">{analysis.anomaly.title}</p>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {analysis.anomaly.description}
            </p>
          </div>
        </div>
      ) : null}

      <ScriptBreakdownBar
        breakdown={{
          latin: analysis.stats.latin,
          cyrillic: analysis.stats.cyrillic,
          other: analysis.stats.other,
        }}
      />

      {showMixedWords && analysis.mixedWords.length > 0 ? (
        <div className="space-y-2">
          <p className="text-sm font-medium">
            Mixed-alphabet words
            <span className="ml-2 text-xs font-normal text-muted-foreground">
              showing {analysis.mixedWords.length} of{" "}
              {analysis.mixedWords.length} detected (cap 200)
            </span>
          </p>
          <div className="flex flex-wrap gap-1.5">
            {analysis.mixedWords.map((word) => (
              <code
                key={`${word.index}-${word.word}`}
                className="rounded border bg-muted/50 px-1.5 py-0.5 font-mono text-xs"
              >
                {word.word}
              </code>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
