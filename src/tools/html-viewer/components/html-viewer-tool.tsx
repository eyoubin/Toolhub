"use client";

import * as React from "react";
import {
  ArrowLeft,
  CaseSensitive,
  Maximize2,
  Megaphone,
  Minus,
  Minimize2,
  Pencil,
  Plus,
  Replace,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { beautifyHtml, looksLikeHtml, minifyHtml } from "../engine/beautify";
import {
  buildPreviewSrcDoc,
  PREVIEW_IFRAME_SANDBOX,
  serializePreviewDocument,
} from "../engine/preview";
import { countMatches, findAndReplace } from "../engine/find-replace";
import {
  applyCampaign,
  DEFAULT_CAMPAIGN_URLS,
  migrateCampaignUrls,
  type CampaignUrls,
} from "../engine/campaign";
import {
  detectUnsubAnchors,
  UNSUB_LANGUAGES,
} from "../engine/unsub-dictionary";
import { isFullDocument } from "@/lib/html-text";
import { loadSetting, saveSetting } from "@/lib/storage";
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
import { FileDropZone } from "@/components/shared/file-drop-zone";
import { FileTextLoader } from "@/components/tools/file-text-loader";
import { cn } from "cn";

const CAMPAIGN_KEY = "toolhub.html-viewer.campaign.v1";
const UNSUB_SETTING_KEY = "toolhub.html-viewer.unsub.v1";

interface UnsubSetting {
  language: string | null;
  phrase: string | null;
  insertIfMissing: boolean;
}

const DEFAULT_UNSUB_SETTING: UnsubSetting = {
  language: null,
  phrase: null,
  insertIfMissing: false,
};

const SAMPLE = [
  "<!DOCTYPE html>",
  "<html><head><title>Demo</title></head>",
  '<body><div class="card"><h1>Hello</h1>',
  '<p>Some <b>bold</b> text and a <a href="https://example.com">link</a>.</p>',
  "<!-- a comment -->",
  '<ul><li>one</li><li>two</li></ul></div>',
  '<div class="hero" style="background:#f5f7fa;padding:24px;border-radius:8px">',
  '  <h2 style="color:#1d2a35;margin:0 0 8px">Creative preview</h2>',
  '  <p style="color:#444;margin:0">Zoom in, edit me directly, or open a big window.</p>',
  "</div>",
  "</body></html>",
].join("\n");

const HEIGHTS: { label: string; px: number | string }[] = [
  { label: "S", px: 440 },
  { label: "M", px: 620 },
  { label: "L", px: 800 },
  { label: "Max", px: "calc(100vh - 14rem)" },
];

export default function HtmlViewerTool() {
  const [input, setInput] = React.useState("");
  const [output, setOutput] = React.useState("");
  const [paneMode, setPaneMode] = React.useState<"preview" | "source">("preview");
  const [zoom, setZoom] = React.useState(100);
  const [height, setHeight] = React.useState<number | string>(620);
  const [liveEdit, setLiveEdit] = React.useState(false);
  const [announce, setAnnounce] = React.useState("");
  const [isFullscreen, setIsFullscreen] = React.useState(false);

  // Track fullscreen so the preview can fill the whole screen.
  React.useEffect(() => {
    const onChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  // Find & replace state
  const [frobOpen, setFrobOpen] = React.useState(false);
  const [findText, setFindText] = React.useState("");
  const [replaceText, setReplaceText] = React.useState("");
  const [caseSensitive, setCaseSensitive] = React.useState(false);
  const searchTarget = paneMode === "preview" ? input : output;

  // Campaign tracking URLs — persisted across sessions.
  const [campaign, setCampaign] = React.useState<CampaignUrls>(() =>
    migrateCampaignUrls(loadSetting<CampaignUrls>(CAMPAIGN_KEY, DEFAULT_CAMPAIGN_URLS)),
  );
  const [campaignOpen, setCampaignOpen] = React.useState(false);
  const [unsubSetting, setUnsubSetting] = React.useState<UnsubSetting>(() =>
    loadSetting<UnsubSetting>(UNSUB_SETTING_KEY, DEFAULT_UNSUB_SETTING),
  );
  React.useEffect(() => {
    saveSetting(CAMPAIGN_KEY, campaign);
  }, [campaign]);
  React.useEffect(() => {
    saveSetting(UNSUB_SETTING_KEY, unsubSetting);
  }, [unsubSetting]);

  const foundUnsubs = React.useMemo(
    () => (campaignOpen && input.trim() ? detectUnsubAnchors(input) : []),
    [campaignOpen, input],
  );

  const activeUnsubLanguage = unsubSetting.language
    ? (UNSUB_LANGUAGES.find((l) => l.code === unsubSetting.language) ?? null)
    : null;

  function applyCampaignLinks() {
    if (!input.trim()) {
      toast.error("Paste a creative first");
      return;
    }
    const result = applyCampaign(input, campaign, {
      unsubLanguage: unsubSetting.language,
      unsubPhrase: unsubSetting.phrase,
      insertIfMissing: unsubSetting.insertIfMissing,
    });
    setInput(result.html);
    const parts = [
      `${result.clickCount} click`,
      `${result.unsubCount} unsub`,
    ];
    if (result.relabeledCount > 0) {
      parts.push(`${result.relabeledCount} relabeled`);
    }
    if (result.insertedBlock) parts.push("footer unsub block inserted");
    parts.push(`pixel ${result.added ? "added" : "already there"}`);
    setAnnounce(`Campaign applied: ${parts.join(", ")}`);
    toast.success(parts.join(" · "));
  }

  const matches = React.useMemo(
    () => countMatches(searchTarget, { find: findText, replace: replaceText, caseSensitive }),
    [searchTarget, findText, replaceText, caseSensitive],
  );

  const previewSrc = React.useMemo(
    () => (input.trim() ? buildPreviewSrcDoc(input, zoom, liveEdit) : ""),
    [input, zoom, liveEdit],
  );

  function replaceInTarget(scope: "all" | "one") {
    if (!findText) return;
    const result = findAndReplace(searchTarget, { find: findText, replace: replaceText, caseSensitive }, scope);
    if (result.matches === 0) {
      toast.warning("No matches found");
      return;
    }
    if (paneMode === "preview") setInput(result.output);
    else setOutput(result.output);
    toast.success(`Replaced ${result.matches} occurrence${result.matches === 1 ? "" : "s"}`);
  }

  function toggleFullscreen() {
    const el = paneRef.current;
    if (!el) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void el.requestFullscreen().catch(() => toast.error("Fullscreen was blocked"));
  }

  /** Pull the (possibly live-edited) document back from the iframe. */
  function syncFromPreview() {
    const frame = frameRef.current;
    if (!frame || !liveEdit) return;
    try {
      const doc = frame.contentDocument;
      if (!doc) return;
      doc.querySelectorAll("style[data-toolhub-view], style[data-toolhub-edit]").forEach((el) => el.remove());
      const body = doc.body;
      if (body) body.removeAttribute("contenteditable");
      const wasFull = isFullDocument(input);
      const html = serializePreviewDocument(doc, wasFull);
      setInput(html);
      setAnnounce("Edits synced from the preview into the source");
      toast.success("Preview edits synced to source");
    } catch {
      toast.error("Could not read the preview document");
    }
  }

  const paneRef = React.useRef<HTMLDivElement | null>(null);
  const frameRef = React.useRef<HTMLIFrameElement | null>(null);

  // Fullscreen preview fills the screen; otherwise the chosen height applies.
  const paneHeightStyle: number | string = isFullscreen ? "100%" : height;

  // In live-edit mode, sync edits back after the user stops typing in the frame.
  React.useEffect(() => {
    const frame = frameRef.current;
    if (!frame || !liveEdit) return;
    const doc = frame.contentDocument;
    if (!doc) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const onInput = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        try {
          const d = frame.contentDocument;
          if (!d) return;
          const wasFull = isFullDocument(input);
          setInput(serializePreviewDocument(d, wasFull));
        } catch {
          /* cross-origin guard — same-origin only, never expected */
        }
      }, 600);
    };
    doc.addEventListener("input", onInput);
    return () => {
      doc.removeEventListener("input", onInput);
      if (timer) clearTimeout(timer);
    };
  }, [liveEdit, previewSrc, input]);

  const isHtml = looksLikeHtml(input);

  return (
    <div className="space-y-4">
      <div aria-live="polite" className="sr-only">{announce}</div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-lg border bg-card p-3">
        <Button
          size="sm"
          onClick={() => {
            setOutput(beautifyHtml(input));
            setPaneMode("source");
            setAnnounce("HTML beautified");
            toast.success("Beautified");
          }}
          disabled={!input.trim()}
        >
          <Sparkles aria-hidden /> Beautify
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setOutput(minifyHtml(input));
            setPaneMode("source");
            setAnnounce("HTML minified");
            toast.success("Minified");
          }}
          disabled={!input.trim()}
        >
          <Minimize2 aria-hidden /> Minify
        </Button>
        <Button
          variant={paneMode === "preview" ? "secondary" : "outline"}
          size="sm"
          onClick={() => setPaneMode(paneMode === "preview" ? "source" : "preview")}
          disabled={!input.trim()}
          aria-pressed={paneMode === "preview"}
        >
          {paneMode === "preview" ? <Search aria-hidden /> : <Pencil aria-hidden />}
          {paneMode === "preview" ? "Source view" : "Preview"}
        </Button>

        <div className="mx-1 h-6 w-px bg-border" aria-hidden />

        {/* Live edit */}
        <Button
          variant={liveEdit ? "secondary" : "outline"}
          size="sm"
          onClick={() => {
            if (liveEdit) syncFromPreview();
            setLiveEdit(!liveEdit);
          }}
          disabled={paneMode !== "preview" || !input.trim()}
          aria-pressed={liveEdit}
          title="Click and type directly inside the preview — edits sync back to the source"
        >
          <Pencil aria-hidden /> {liveEdit ? "Editing (click to end)" : "Live Edit"}
        </Button>

        {/* Zoom */}
        <div className="flex items-center gap-0.5 rounded-lg border p-0.5">
          <Button variant="ghost" size="icon-sm" onClick={() => setZoom((z) => Math.max(25, z - 10))} aria-label="Zoom out">
            <Minus aria-hidden />
          </Button>
          <span className="min-w-12 text-center font-mono text-xs tabular-nums" aria-live="polite">
            {zoom}%
          </span>
          <Button variant="ghost" size="icon-sm" onClick={() => setZoom((z) => Math.min(300, z + 10))} aria-label="Zoom in">
            <Plus aria-hidden />
          </Button>
        </div>
        <Button variant="outline" size="sm" onClick={() => setZoom(100)} disabled={zoom === 100}>
          Reset
        </Button>

        {/* Height */}
        <div className="flex items-center gap-0.5 rounded-lg border p-0.5" title="Preview area height">
          {HEIGHTS.map((h) => (
            <button
              key={h.label}
              type="button"
              onClick={() => setHeight(h.px)}
              aria-pressed={height === h.px}
              className={cn(
                "rounded px-2 py-1 text-xs font-medium",
                height === h.px ? "bg-secondary text-secondary-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {h.label}
            </button>
          ))}
        </div>

        <div className="flex w-full flex-wrap items-center gap-1.5 sm:ml-auto sm:w-auto">
          <Button variant="outline" size="sm" onClick={toggleFullscreen} disabled={paneMode !== "preview" || !input.trim()}>
            <Maximize2 aria-hidden /> Fullscreen
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCampaignOpen((v) => !v)}
            aria-pressed={campaignOpen}
            title="Replace links and add the open-tracking pixel"
          >
            <Megaphone aria-hidden /> Campaign
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setFrobOpen((v) => !v)}
            aria-pressed={frobOpen}
            title="Find and replace in the active pane"
          >
            <Replace aria-hidden /> Find & Replace
          </Button>
          <CopyButton text={paneMode === "preview" ? input : output} label="Copy" />
          <DownloadButton
            text={paneMode === "preview" ? input : output}
            filename={paneMode === "preview" ? "input.html" : "formatted.html"}
            label="Download"
          />
        </div>
      </div>

      {/* Find & Replace bar */}
      {frobOpen ? (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-card p-3">
          <Replace className="size-4 text-muted-foreground" aria-hidden />
          <Input
            value={findText}
            onChange={(e) => setFindText(e.target.value)}
            placeholder="Find…"
            className="h-8 w-48 font-mono text-xs"
            aria-label="Find text"
          />
          <Input
            value={replaceText}
            onChange={(e) => setReplaceText(e.target.value)}
            placeholder="Replace with…"
            className="h-8 w-48 font-mono text-xs"
            aria-label="Replace with"
          />
          <Button
            variant={caseSensitive ? "secondary" : "outline"}
            size="sm"
            onClick={() => setCaseSensitive((v) => !v)}
            aria-pressed={caseSensitive}
            title="Match case"
          >
            <CaseSensitive aria-hidden /> Aa
          </Button>
          <span className="text-xs text-muted-foreground tabular-nums">
            {findText ? `${matches} match${matches === 1 ? "" : "es"}` : "in " + (paneMode === "preview" ? "input" : "output")}
          </span>
          <Button variant="outline" size="sm" onClick={() => replaceInTarget("one")} disabled={!findText || matches === 0}>
            Replace
          </Button>
          <Button size="sm" onClick={() => replaceInTarget("all")} disabled={!findText || matches === 0}>
            Replace all
          </Button>
          <Button variant="ghost" size="icon-sm" onClick={() => setFrobOpen(false)} aria-label="Close find and replace">
            <X aria-hidden />
          </Button>
        </div>
      ) : null}

      {/* Campaign tracking bar */}
      {campaignOpen ? (
        <div className="space-y-2 rounded-lg border bg-card p-3">
          <div className="flex flex-wrap items-center gap-2">
            <Megaphone className="size-4 text-muted-foreground" aria-hidden />
            <span className="text-xs font-medium">Campaign tracking</span>
            <span className="text-[10px] text-muted-foreground">
              unsub links are detected by href/text (unsub, afmeld, abmelden…); the pixel is inserted before &lt;/body&gt;
            </span>
          </div>
          <div className="grid gap-2 md:grid-cols-3">
            <div className="space-y-1">
              <Label htmlFor="camp-click" className="text-[10px] uppercase tracking-wide text-muted-foreground">
                Click URL (all links)
              </Label>
              <Input
                id="camp-click"
                value={campaign.click}
                onChange={(e) => setCampaign({ ...campaign, click: e.target.value })}
                className="h-8 font-mono text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="camp-unsub" className="text-[10px] uppercase tracking-wide text-muted-foreground">
                Unsub URL (detected links)
              </Label>
              <Input
                id="camp-unsub"
                value={campaign.unsub}
                onChange={(e) => setCampaign({ ...campaign, unsub: e.target.value })}
                className="h-8 font-mono text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="camp-pixel" className="text-[10px] uppercase tracking-wide text-muted-foreground">
                Tracking image URL
              </Label>
              <Input
                id="camp-pixel"
                value={campaign.trackingImg}
                onChange={(e) => setCampaign({ ...campaign, trackingImg: e.target.value })}
                className="h-8 font-mono text-xs"
              />
            </div>
          </div>
          <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
            <div className="space-y-1">
              <Label htmlFor="camp-unsub-lang" className="text-[10px] uppercase tracking-wide text-muted-foreground">
                Unsub text language
              </Label>
              <Select
                value={unsubSetting.language ?? "keep"}
                onValueChange={(value) =>
                  setUnsubSetting({
                    ...unsubSetting,
                    language: value === "keep" ? null : value,
                    phrase: null,
                  })
                }
              >
                <SelectTrigger id="camp-unsub-lang" size="sm" className="min-w-44">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="keep">Keep original text</SelectItem>
                  {UNSUB_LANGUAGES.map((language) => (
                    <SelectItem key={language.code} value={language.code}>
                      {language.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-2 pb-1.5">
              <Input
                id="camp-unsub-insert"
                type="checkbox"
                checked={unsubSetting.insertIfMissing}
                onChange={(e) => setUnsubSetting({ ...unsubSetting, insertIfMissing: e.target.checked })}
                className="size-4 accent-primary"
              />
              <Label htmlFor="camp-unsub-insert" className="text-xs text-muted-foreground">
                Insert footer unsub block when none found
              </Label>
            </div>
          </div>
          {activeUnsubLanguage ? (
            <div className="space-y-1">
              <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
                Link text — {activeUnsubLanguage.name}
              </p>
              <div className="flex flex-wrap gap-1">
                {activeUnsubLanguage.linkTexts.map((phrase) => (
                  <button
                    key={phrase}
                    type="button"
                    onClick={() => setUnsubSetting({ ...unsubSetting, phrase })}
                    className={cn(
                      "rounded-full border px-2 py-0.5 text-[10px] transition-colors",
                      (unsubSetting.phrase ?? activeUnsubLanguage.linkTexts[0]) === phrase
                        ? "border-primary bg-primary/10 text-foreground"
                        : "text-muted-foreground hover:bg-accent hover:text-foreground",
                    )}
                  >
                    {phrase}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          {foundUnsubs.length > 0 ? (
            <div className="space-y-1">
              <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
                Detected unsubscribe links ({foundUnsubs.length})
              </p>
              <div className="flex flex-wrap gap-1">
                {foundUnsubs.map((anchor, i) => (
                  <span
                    key={`${anchor.text}-${i}`}
                    title={anchor.href || "no href"}
                    className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[10px] text-emerald-700 dark:text-emerald-400"
                  >
                    ✓ {anchor.text || "(empty text)"}
                  </span>
                ))}
              </div>
            </div>
          ) : input.trim() && campaignOpen ? (
            <p className="text-[10px] text-amber-600 dark:text-amber-400">
              No unsubscribe link detected{unsubSetting.insertIfMissing && unsubSetting.language ? " — a footer block will be inserted" : ""}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center gap-1.5">
            <Button size="sm" onClick={applyCampaignLinks} disabled={!input.trim()}>
              Apply to creative
            </Button>
            <span className="text-[10px] text-muted-foreground">
              applied to the input — the preview updates instantly
            </span>
          </div>
        </div>
      ) : null}

      {!isHtml && input.trim() ? (
        <p className="text-xs text-amber-600 dark:text-amber-400">
          No HTML tags detected yet — paste markup like{" "}
          <code className="font-mono"><div>…</div></code> to use the viewer.
        </p>
      ) : null}

      {/* Panes */}
      <div className="grid gap-4 lg:grid-cols-2">
        <FileDropZone className="" onText={(text) => setInput(text)}>
          <div className="flex h-full flex-col rounded-xl border bg-card">
            <div className="flex items-center justify-between border-b px-3 py-2">
              <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Input · HTML source
              </span>
              <span className="text-xs text-muted-foreground">
                {input.split("\n").length} lines · {input.length.toLocaleString("en-US")} chars
              </span>
            </div>
            <Textarea
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder={"Paste your HTML here, drop a .html file, or load the sample…"}
              className="resize-none border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
              style={{ height: paneHeightStyle }}
              spellCheck={false}
            />
            <div className="flex items-center justify-between border-t px-3 py-1.5">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setInput(SAMPLE)}
                className="text-xs text-muted-foreground"
              >
                Load sample
              </Button>
              <span className="text-xs text-muted-foreground">or open a file:</span>
              <FileTextLoader accept=".html,.htm,.txt" onText={(text) => setInput(text)} />
            </div>
          </div>
        </FileDropZone>

        <div ref={paneRef} className="flex h-full flex-col rounded-xl border bg-card">
          <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
            <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {paneMode === "preview" ? (liveEdit ? "Rendered preview · live editing" : "Rendered preview") : "Formatted output"}
            </span>
            <div className="flex items-center gap-2">
              {paneMode === "preview" ? (
                liveEdit ? (
                  <>
                    <span className="text-[10px] font-medium text-amber-600 dark:text-amber-400">
                      edits sync back automatically
                    </span>
                    <Button variant="ghost" size="sm" onClick={syncFromPreview} className="h-6 text-xs">
                      <ArrowLeft aria-hidden /> Sync now
                    </Button>
                  </>
                ) : (
                  <span
                    className="inline-flex items-center gap-1 text-[10px] text-muted-foreground"
                    title="Scripts, forms, popups, navigation, and network/remote resources are blocked in the preview"
                  >
                    <ShieldCheck className="size-3" aria-hidden />
                    sandboxed
                  </span>
                )
              ) : (
                <span className="text-xs text-muted-foreground">
                  {output.split("\n").length} lines · {output.length.toLocaleString("en-US")} chars
                </span>
              )}
            </div>
          </div>
          {paneMode === "preview" ? (
            input.trim() ? (
              <iframe
                ref={frameRef}
                sandbox={PREVIEW_IFRAME_SANDBOX}
                srcDoc={previewSrc}
                title="HTML preview"
                className="w-full rounded-b-xl bg-white"
                style={{ height: paneHeightStyle }}
              />
            ) : (
              <div
                className="flex items-center justify-center text-sm text-muted-foreground"
                style={{ height: paneHeightStyle }}
              >
                Preview appears here
              </div>
            )
          ) : (
            <Textarea
              readOnly
              value={output}
              placeholder={"Beautified / minified source appears here."}
              className="resize-none border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
              style={{ height: paneHeightStyle }}
              spellCheck={false}
            />
          )}
        </div>
      </div>
    </div>
  );
}
