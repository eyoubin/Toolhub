"use client";

import * as React from "react";
import { Download, Eraser, Eye, Code2 } from "lucide-react";
import { toast } from "sonner";
import { markdownToHtml } from "../engine/markdown";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { CopyButton } from "@/components/shared/copy-button";
import { FileTextLoader } from "@/components/tools/file-text-loader";
import { cn } from "cn";

const SAMPLE = `# Weekly update

Hello **team**, here is what changed this week:

- Shipped the *new* onboarding flow
- Fixed the ~~broken~~ invoice export
- Read the [release notes](https://example.com/notes)

| Metric | Value |
|:-------|------:|
| Opens  | 4,210 |
| Clicks |   318 |

\`\`\`js
const greeting = "hello";
\`\`\`
`;

type View = "preview" | "html";

export default function MarkdownToHtmlTool() {
  const [input, setInput] = React.useState("");
  const [view, setView] = React.useState<View>("preview");

  const html = React.useMemo(() => markdownToHtml(input), [input]);

  function download() {
    const page = `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>Converted</title>\n</head>\n<body>\n${html}\n</body>\n</html>\n`;
    const blob = new Blob([page], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = window.document.createElement("a");
    anchor.href = url;
    anchor.download = "converted.html";
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success("Downloaded converted.html");
  }

  return (
    <div className="space-y-4">
      <p className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        Rendered in your browser. Raw HTML inside your Markdown is escaped, so it shows as text and never runs.
      </p>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="flex flex-col rounded-xl border bg-card">
          <div className="flex items-center justify-between border-b px-3 py-2">
            <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Input · Markdown
            </span>
            <div className="flex items-center gap-1">
              <FileTextLoader accept=".md,.markdown,.txt" onText={(text) => setInput(text)} />
              <Button variant="ghost" size="sm" onClick={() => setInput(SAMPLE)}>Load sample</Button>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => setInput("")}
                disabled={!input}
                aria-label="Clear input"
              >
                <Eraser aria-hidden />
              </Button>
            </div>
          </div>
          <Textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="# Start typing Markdown…"
            className="h-[480px] resize-none rounded-b-xl border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
            spellCheck={false}
          />
        </div>

        <div className="flex flex-col rounded-xl border bg-card">
          <div className="flex items-center justify-between border-b px-3 py-2">
            <div className="flex items-center gap-1" role="tablist" aria-label="Output view">
              {(
                [
                  { id: "preview", label: "Preview", icon: Eye },
                  { id: "html", label: "HTML", icon: Code2 },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={view === tab.id}
                    onClick={() => setView(tab.id)}
                    className={cn(
                      "flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs transition-colors",
                      view === tab.id
                        ? "bg-accent text-foreground"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <Icon className="size-3" aria-hidden />
                    {tab.label}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-1">
              <Button variant="outline" size="sm" onClick={download} disabled={!input.trim()}>
                <Download aria-hidden /> Download
              </Button>
              <CopyButton text={html} />
            </div>
          </div>

          {view === "preview" ? (
            <div
              className="prose prose-sm dark:prose-invert h-[480px] max-w-none overflow-auto rounded-b-xl p-4"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          ) : (
            <Textarea
              readOnly
              value={html}
              placeholder="The HTML output appears here…"
              className="h-[480px] resize-none rounded-b-xl border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
              spellCheck={false}
            />
          )}
        </div>
      </div>
    </div>
  );
}
