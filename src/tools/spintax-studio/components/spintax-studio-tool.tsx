"use client";

import * as React from "react";
import { Download, Shuffle, XCircle } from "lucide-react";
import { toast } from "sonner";
import { generateUnique } from "../engine/spintax";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CopyButton } from "@/components/shared/copy-button";
import { FileTextLoader } from "@/components/tools/file-text-loader";
import { PresetBar } from "@/components/tools/preset-bar";
import { cn } from "cn";

const SAMPLE = "Hi {there|dear} [username],\n\n{Get|Grab} your {free sample|starter kit} {\n today|this week} — {limited stock|while supplies last}!";

export default function SpintaxStudioTool() {
  const [input, setInput] = React.useState("");
  const [count, setCount] = React.useState("10");
  const [seed, setSeed] = React.useState(() => Math.floor(Math.random() * 1_000_000));
  const [result, setResult] = React.useState<ReturnType<typeof generateUnique> | null>(null);

  function generate() {
    const n = Math.max(1, Math.min(Number(count) || 10, 5000));
    const generated = generateUnique(input, n, seed);
    if (!generated.isSpintax && generated.errors.length === 0) {
      toast.error("No spintax found — wrap alternatives in {a|b}");
      return;
    }
    if (generated.errors.length > 0) {
      toast.error(`Spintax has ${generated.errors.length} error(s) — fix them below`);
      setResult(generated);
      return;
    }
    setResult(generated);
    if (generated.clampedTo !== null) {
      toast.warning(`Only ${generated.combinations} unique combinations exist — generated ${generated.versions.length}`);
    } else {
      toast.success(`Generated ${generated.versions.length} unique versions`);
    }
  }

  function downloadVersions() {
    if (!result || result.versions.length === 0) return;
    const blob = new Blob([result.versions.join("\n\n=====\n\n")], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "spintax-versions.txt";
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${result.versions.length} versions`);
  }

  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        <Shuffle className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span className="min-w-0 break-words">
          Nested spintax <code className="font-mono break-words">{"{a|b{c|d}}"}</code> — validate, count
          combinations and generate unique versions (seeded, reproducible). Token-safe:
          braces without a pipe like <code className="font-mono break-words">{"{a,12}"}</code> and square
          tokens like <code className="font-mono break-words">[username]</code> are never touched.
        </span>
      </p>

      <div className="rounded-xl border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
          <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Spintax source
          </span>
          <div className="flex gap-1.5">
            <FileTextLoader accept=".txt" onText={(text) => setInput(text)} />
            <Button variant="outline" size="sm" onClick={() => setInput(SAMPLE)} disabled={input.length > 0}>
              Sample
            </Button>
            <Button variant="outline" size="sm" onClick={() => { setInput(""); setResult(null); }} disabled={!input}>
              Clear
            </Button>
          </div>
        </div>
        <Textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={"{Hello|Hi} [username],\n\n{Get|Grab} your {free sample|starter kit} today!"}
          className="h-44 resize-y border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
          spellCheck={false}
        />
      </div>

      <div className="flex flex-wrap items-end gap-x-4 gap-y-3 rounded-lg border bg-card p-3">
        <div className="space-y-1.5">
          <Label htmlFor="spin-count" className="text-xs text-muted-foreground">
            Versions
          </Label>
          <Input
            id="spin-count"
            value={count}
            onChange={(e) => setCount(e.target.value.replace(/[^0-9]/g, ""))}
            className="h-8 w-24 font-mono text-xs"
            inputMode="numeric"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="spin-seed" className="text-xs text-muted-foreground">
            Seed (reproducible)
          </Label>
          <Input
            id="spin-seed"
            value={seed}
            onChange={(e) => setSeed(Number(e.target.value.replace(/[^0-9]/g, "")) || 0)}
            className="h-8 w-32 font-mono text-xs"
            inputMode="numeric"
          />
        </div>
        <Button onClick={generate} disabled={!input.trim()}>
          <Shuffle aria-hidden /> Generate unique versions
        </Button>
      </div>

      <PresetBar
        toolSlug="spintax-studio"
        onCapture={() => ({ input, seed, count })}
        onApply={(data) => {
          const d = (data ?? {}) as Record<string, unknown>;
          if (typeof d.input === "string") setInput(d.input);
          if (typeof d.seed === "number" && Number.isFinite(d.seed)) setSeed(Math.floor(d.seed));
          if (typeof d.count === "string") setCount(d.count.replace(/[^0-9]/g, ""));
        }}
        storageDetail="Saved fields: spintax source, versions count and seed — never generated output."
      />

      {result ? (
        <div className="space-y-4">
          {result.errors.length > 0 ? (
            <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
              {result.errors.map((e) => (
                <p key={`${e.message}-${e.position}`} className="flex items-start gap-1.5">
                  <XCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                  position {e.position}: {e.message}
                </p>
              ))}
            </div>
          ) : result.isSpintax ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4">
              <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs">
                <span className="text-muted-foreground">
                  combinations:{" "}
                  <span className="font-mono text-sm font-semibold text-foreground">
                    {result.combinations.toLocaleString("en-US")}
                  </span>
                </span>
                <span className="text-muted-foreground">
                  generated:{" "}
                  <span className="font-mono text-sm font-semibold text-foreground">
                    {result.versions.length}
                  </span>
                  {result.clampedTo !== null ? " (clamped — fewer combinations than requested)" : ""}
                </span>
                <span className="text-muted-foreground">
                  seed: <span className="font-mono">{seed}</span>
                </span>
              </div>
              <div className="flex gap-1.5">
                <CopyButton
                  text={result.versions.join("\n\n=====\n\n")}
                  label={`Copy ${result.versions.length}`}
                />
                <Button variant="outline" size="sm" onClick={downloadVersions} disabled={result.versions.length === 0}>
                  <Download aria-hidden /> TXT
                </Button>
              </div>
            </div>
          ) : null}

          {result.versions.length > 0 ? (
            <div className="space-y-2">
              {result.versions.map((version, index) => (
                <div key={index} className="rounded-lg border bg-card p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                      Version {index + 1}
                    </span>
                    <CopyButton text={version} label="Copy" />
                  </div>
                  <p className={cn("mt-1 whitespace-pre-wrap break-words text-xs leading-relaxed")}>
                    {version}
                  </p>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
