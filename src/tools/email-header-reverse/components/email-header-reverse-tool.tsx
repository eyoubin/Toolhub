"use client";

import * as React from "react";
import { ShieldCheck } from "lucide-react";
import { reverseHeaders } from "../engine/reverse";
import { loadSetting, saveSetting } from "@/lib/storage";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { CopyButton } from "@/components/shared/copy-button";
import { DownloadButton } from "@/components/shared/download-button";
import { FileDropZone } from "@/components/shared/file-drop-zone";

interface PersistedSettings {
  dateTag: boolean;
  toTag: boolean;
  subjectMacros: boolean;
  minAtomLength: number;
}

const STORAGE_KEY = "toolhub.email-header-reverse.v1";

export default function EmailHeaderReverseTool() {
  const [initial] = React.useState(() =>
    loadSetting<Partial<PersistedSettings>>(STORAGE_KEY, {}),
  );
  const [dateTag, setDateTag] = React.useState(initial.dateTag ?? true);
  const [toTag, setToTag] = React.useState(initial.toTag ?? true);
  const [subjectMacros, setSubjectMacros] = React.useState(
    initial.subjectMacros ?? true,
  );
  const [minAtomLength, setMinAtomLength] = React.useState(
    String(initial.minAtomLength ?? 5),
  );

  const [input, setInput] = React.useState("");
  const [output, setOutput] = React.useState("");
  const [meta, setMeta] = React.useState<{ headers: number; macros: number; ms: number } | null>(null);
  const [announce, setAnnounce] = React.useState("");

  React.useEffect(() => {
    saveSetting<PersistedSettings>(STORAGE_KEY, {
      dateTag,
      toTag,
      subjectMacros,
      minAtomLength: Number(minAtomLength) || 5,
    });
  }, [dateTag, toTag, subjectMacros, minAtomLength]);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      if (!input.trim()) {
        setOutput("");
        setMeta(null);
        return;
      }
      try {
        const result = reverseHeaders(input, {
          dateTag,
          toTag,
          subjectMacros,
          minAtomLength: Number(minAtomLength) || 5,
        });
        setOutput(result.output);
        setMeta({ headers: result.headers, macros: result.macros, ms: result.ms });
        setAnnounce(
          `Reversed ${result.headers} headers into ${result.macros} tags and macros`,
        );
      } catch {
        setOutput("");
        setMeta(null);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [input, dateTag, toTag, subjectMacros, minAtomLength]);

  return (
    <div className="space-y-4">
      <div aria-live="polite" className="sr-only">{announce}</div>

      <p className="flex items-start gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
        Runs 100% in your browser — nothing is sent anywhere. Variable atoms
        become your macros: {"{a,x}"} lowercase · {"{A,x}"} uppercase · {"{n,x}"}{" "}
        digits · {"{an,x}"} / {"{An,x}"} / {"{aAn,x}"} mixed. Domains after @ and
        atoms shorter than the cutoff stay literal.
      </p>

      {/* Controls */}
      <div className="flex flex-wrap items-end gap-x-5 gap-y-3 rounded-lg border bg-card p-3">
        <div className="flex items-center gap-2">
          <Switch id="dateTag" checked={dateTag} onCheckedChange={setDateTag} />
          <Label htmlFor="dateTag" className="text-xs">Date → [smtp_date]</Label>
        </div>
        <div className="flex items-center gap-2">
          <Switch id="toTag" checked={toTag} onCheckedChange={setToTag} />
          <Label htmlFor="toTag" className="text-xs">To → [to]</Label>
        </div>
        <div className="flex items-center gap-2">
          <Switch
            id="subjectMacros"
            checked={subjectMacros}
            onCheckedChange={setSubjectMacros}
          />
          <Label htmlFor="subjectMacros" className="text-xs">Subject → macros</Label>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="minlen" className="text-xs text-muted-foreground">
            Min atom length
          </Label>
          <Input
            id="minlen"
            value={minAtomLength}
            onChange={(e) => setMinAtomLength(e.target.value.replace(/[^0-9]/g, ""))}
            className="h-8 w-16 font-mono text-xs"
            inputMode="numeric"
          />
        </div>
        <p className="ml-auto pb-1.5 text-xs text-muted-foreground">
          {meta
            ? `${meta.headers} headers · ${meta.macros} tags+macros · ${meta.ms.toFixed(1)} ms`
            : "Paste a real header block to reverse"}
        </p>
      </div>

      {/* Panes */}
      <div className="grid gap-4 lg:grid-cols-2">
        <FileDropZone className="" onText={(text) => setInput(text)}>
          <div className="flex h-full flex-col rounded-xl border bg-card">
            <div className="flex items-center justify-between border-b px-3 py-2">
              <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Input · Real header
              </span>
            </div>
            <Textarea
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder={"Paste the raw header block — e.g.\nFrom: Sender Name <mail@example.com>\nMessage-Id: <abc.123@newsletter.help.nl>\nDate: Sun, 2 Nov 2025 20:50:14 +0530\nTo: user@xtra.co.nz\nSubject: some subject"}
              className="h-[440px] resize-none border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
              spellCheck={false}
            />
            <div className="flex items-center justify-between border-t px-3 py-1.5 text-xs text-muted-foreground">
              <span>{input.length.toLocaleString("en-US")} chars</span>
              <span>folded continuation lines are handled</span>
            </div>
          </div>
        </FileDropZone>

        <div className="flex h-full flex-col rounded-xl border bg-card">
          <div className="flex items-center justify-between border-b px-3 py-2">
            <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Output · Pattern template
            </span>
            <div className="flex items-center gap-1">
              <CopyButton text={output} label="Copy Output" />
              <DownloadButton text={output} filename="pattern-template.txt" label="Download" />
            </div>
          </div>
          <Textarea
            readOnly
            value={output}
            placeholder={"The pattern template appears here as you type…\ne.g.\nFrom: {aAn,12} <{an,10}@example.com>\nDate: [smtp_date]\nTo: [to]"}
            className="h-[440px] resize-none border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
            spellCheck={false}
          />
          <div className="flex items-center justify-between border-t px-3 py-1.5 text-xs text-muted-foreground">
            <span>{output.length.toLocaleString("en-US")} chars</span>
            <span>domains &amp; short atoms stay literal</span>
          </div>
        </div>
      </div>
    </div>
  );
}
