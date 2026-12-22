"use client";

import * as React from "react";
import { Eraser, Eye, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import {
  convertToTemplate,
  type TemplateMode,
} from "../engine/generator";
import { applyToHtmlTextNodes, isFullDocument } from "@/lib/html-text";
import { loadSetting, saveSetting } from "@/lib/storage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CopyButton } from "@/components/shared/copy-button";
import { DownloadButton } from "@/components/shared/download-button";
import { FileDropZone } from "@/components/shared/file-drop-zone";

interface PersistedSettings {
  mode: TemplateMode;
  randomizeNumbers: boolean;
}

const STORAGE_KEY = "toolhub.creative-to-template.v1";

export default function CreativeToTemplateTool() {
  const [initial] = React.useState(() =>
    loadSetting<Partial<PersistedSettings>>(STORAGE_KEY, {}),
  );
  const [mode, setMode] = React.useState<TemplateMode>(
    initial.mode === "lorem" ? "lorem" : "neutral",
  );
  const [randomizeNumbers, setRandomizeNumbers] = React.useState(
    initial.randomizeNumbers ?? true,
  );
  const [seedInput, setSeedInput] = React.useState("");

  const [input, setInput] = React.useState("");
  const [output, setOutput] = React.useState("");
  const [meta, setMeta] = React.useState<{ words: number; digits: number; seed: number | null; ms: number } | null>(null);
  const [previewOpen, setPreviewOpen] = React.useState(false);
  const [announce, setAnnounce] = React.useState("");

  React.useEffect(() => {
    saveSetting<PersistedSettings>(STORAGE_KEY, { mode, randomizeNumbers });
  }, [mode, randomizeNumbers]);

  // Instant, client-side, debounced — no server, no button needed.
  React.useEffect(() => {
    const timer = setTimeout(() => {
      if (!input.trim()) {
        setOutput("");
        setMeta(null);
        return;
      }
      try {
        const seed = seedInput.trim() ? Number(seedInput.trim()) : undefined;
        const started = performance.now();
        let words = 0;
        let digits = 0;
        const result = applyToHtmlTextNodes(input, (nodeText) => {
          const stats = convertToTemplate(nodeText, {
            mode,
            randomizeNumbers,
            seed,
          });
          words += stats.wordsReplaced;
          digits += stats.digitsReplaced;
          return stats.output;
        });
        setOutput(result);
        setMeta({
          words,
          digits,
          seed: seed ?? null,
          ms: performance.now() - started,
        });
        setAnnounce(`Template generated: ${words} words replaced`);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : String(err));
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [input, mode, randomizeNumbers, seedInput]);

  return (
    <div className="space-y-4">
      <div aria-live="polite" className="sr-only">{announce}</div>

      <p className="flex items-start gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
        Runs 100% in your browser — nothing is sent anywhere. Words become
        filter-safe random text of the same length (or lorem ipsum); tags,
        styles, links, images, digits (optionally) and your [tokens] / {"{a,x}"}{" "}
        macros stay exactly as they are.
      </p>

      {/* Controls */}
      <div className="flex flex-wrap items-end gap-x-5 gap-y-3 rounded-lg border bg-card p-3">
        <div className="space-y-1.5">
          <Label htmlFor="mode" className="text-xs text-muted-foreground">Word source</Label>
          <Select value={mode} onValueChange={(v) => setMode(v as TemplateMode)}>
            <SelectTrigger id="mode" size="sm" className="min-w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="neutral">Neutral words (length-matched)</SelectItem>
              <SelectItem value="lorem">Lorem ipsum</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-2 pb-1.5">
          <Switch
            id="numbers"
            checked={randomizeNumbers}
            onCheckedChange={setRandomizeNumbers}
          />
          <Label htmlFor="numbers" className="text-xs">Randomize digits (prices, phones)</Label>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="seed" className="text-xs text-muted-foreground">Seed (optional)</Label>
          <Input
            id="seed"
            value={seedInput}
            onChange={(e) => setSeedInput(e.target.value.replace(/[^0-9]/g, ""))}
            placeholder="random"
            className="h-8 w-28 font-mono text-xs"
            inputMode="numeric"
          />
        </div>

        <p className="ml-auto pb-1.5 text-xs text-muted-foreground">
          {meta
            ? `${meta.words.toLocaleString("en-US")} words · ${meta.digits.toLocaleString("en-US")} digits · seed ${meta.seed ?? "random"} · ${meta.ms.toFixed(1)} ms`
            : "Paste a creative to generate a template"}
        </p>
      </div>

      {/* Panes */}
      <div className="grid gap-4 lg:grid-cols-2">
        <FileDropZone className="" onText={(text) => setInput(text)}>
          <div className="flex h-full flex-col rounded-xl border bg-card">
            <div className="flex items-center justify-between border-b px-3 py-2">
              <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Input · Creative
              </span>
              <Button variant="ghost" size="icon-sm" onClick={() => setInput("")} disabled={!input} aria-label="Clear input">
                <Eraser aria-hidden />
              </Button>
            </div>
            <Textarea
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder={'Paste the full creative HTML — e.g.\n<div class="offer">\n  <h1>50% OFF today!</h1>\n  <p>Dear [username], claim your prize now.</p>\n</div>'}
              className="h-[440px] resize-none border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
              spellCheck={false}
            />
            <div className="flex items-center justify-between border-t px-3 py-1.5 text-xs text-muted-foreground">
              <span>{input.length.toLocaleString("en-US")} chars</span>
              <span>[tokens], {"{a,x}"} &amp; (Aa,x) macros are never touched</span>
            </div>
          </div>
        </FileDropZone>

        <div className="flex h-full flex-col rounded-xl border bg-card">
          <div className="flex items-center justify-between border-b px-3 py-2">
            <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Output · Test template
            </span>
            <div className="flex items-center gap-1">
              {output ? (
                <Button
                  variant={previewOpen ? "secondary" : "ghost"}
                  size="sm"
                  onClick={() => setPreviewOpen((v) => !v)}
                  aria-pressed={previewOpen}
                >
                  <Eye aria-hidden />
                  {previewOpen ? "HTML source" : "Preview"}
                </Button>
              ) : null}
              <CopyButton text={output} />
              <DownloadButton
                text={output}
                filename={isFullDocument(output) ? "test-template.html" : "test-template-fragment.html"}
              />
            </div>
          </div>

          {previewOpen && output ? (
            <iframe
              sandbox=""
              srcDoc={output}
              title="Template preview"
              className="h-[440px] w-full rounded-b-xl bg-white"
            />
          ) : (
            <Textarea
              readOnly
              value={output}
              placeholder="The neutral test template appears here as you type…"
              className="h-[440px] resize-none border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
              spellCheck={false}
            />
          )}

          <div className="flex items-center justify-between border-t px-3 py-1.5 text-xs text-muted-foreground">
            <span>{output.length.toLocaleString("en-US")} chars</span>
            <span>same layout, zero offer words</span>
          </div>
        </div>
      </div>
    </div>
  );
}
