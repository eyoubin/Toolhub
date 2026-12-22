/**
 * Markdown -> HTML, hand-written subset (no dependency).
 * Supported: ATX headings, paragraphs, **bold**, *italic*, ~~strike~~,
 * `code`, fenced code blocks, links, images, blockquotes, one level of
 * ordered / unordered lists, horizontal rules and GFM pipe tables.
 * All source text is HTML-escaped, so raw tags in the input are shown as text.
 */

const ESC: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (ch) => ESC[ch] ?? ch);
}

/** Neutralise script-capable URL schemes; the input is already escaped. */
function safeUrl(escaped: string): string {
  return /^(javascript|vbscript|data):/i.test(escaped.trim()) ? "#" : escaped.trim();
}

function inline(text: string): string {
  const codes: string[] = [];
  // Pull code spans out first so their contents are never formatted.
  let out = text.replace(/`([^`]+)`/g, (_, code: string) => {
    codes.push(`<code>${escapeHtml(code)}</code>`);
    return `\uE000${codes.length - 1}\uE001`;
  });
  out = escapeHtml(out);
  out = out.replace(
    /!\[([^\]]*)\]\(([^)\s]+)\)/g,
    (_, alt: string, src: string) => `<img src="${safeUrl(src)}" alt="${alt}">`,
  );
  out = out.replace(
    /\[([^\]]+)\]\(([^)\s]+)\)/g,
    (_, label: string, href: string) => `<a href="${safeUrl(href)}">${label}</a>`,
  );
  out = out.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/__(.+?)__/g, "<strong>$1</strong>");
  out = out.replace(/~~(.+?)~~/g, "<del>$1</del>");
  out = out.replace(/\*([^*\s][^*]*?)\*/g, "<em>$1</em>");
  out = out.replace(/(^|[^\w])_([^_\s][^_]*?)_(?!\w)/g, "$1<em>$2</em>");
  return out.replace(/\uE000(\d+)\uE001/g, (_, index: string) => codes[Number(index)] ?? "");
}

const HR = /^\s*([-*_])(\s*\1){2,}\s*$/;
const HEADING = /^(#{1,6})\s+(.*?)(?:\s+#+)?\s*$/;
const FENCE = /^```\s*([\w+-]*)\s*$/;
const UL_ITEM = /^\s*[-*+]\s+(.*)$/;
const OL_ITEM = /^\s*\d+[.)]\s+(.*)$/;
const TABLE_RULE = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;

function isBlockStart(line: string): boolean {
  return (
    FENCE.test(line) ||
    HEADING.test(line) ||
    HR.test(line) ||
    /^\s*>/.test(line) ||
    UL_ITEM.test(line) ||
    OL_ITEM.test(line)
  );
}

function splitRow(line: string): string[] {
  const body = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return body.split(/(?<!\\)\|/).map((cell) => cell.trim().replace(/\\\|/g, "|"));
}

function alignOf(cell: string): string {
  const left = cell.startsWith(":");
  const right = cell.endsWith(":");
  if (left && right) return ' style="text-align:center"';
  if (right) return ' style="text-align:right"';
  if (left) return ' style="text-align:left"';
  return "";
}

export function markdownToHtml(source: string): string {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const out: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i] ?? "";

    const fence = FENCE.exec(line);
    if (fence) {
      const body: string[] = [];
      i += 1;
      while (i < lines.length && !/^```\s*$/.test(lines[i] ?? "")) {
        body.push(lines[i] ?? "");
        i += 1;
      }
      i += 1;
      const lang = fence[1] ? ` class="language-${escapeHtml(fence[1])}"` : "";
      out.push(`<pre><code${lang}>${escapeHtml(body.join("\n"))}</code></pre>`);
      continue;
    }

    if (!line.trim()) {
      i += 1;
      continue;
    }

    const heading = HEADING.exec(line);
    if (heading) {
      const level = (heading[1] ?? "#").length;
      out.push(`<h${level}>${inline(heading[2] ?? "")}</h${level}>`);
      i += 1;
      continue;
    }

    if (HR.test(line)) {
      out.push("<hr>");
      i += 1;
      continue;
    }

    if (/^\s*>/.test(line)) {
      const quoted: string[] = [];
      while (i < lines.length && /^\s*>/.test(lines[i] ?? "")) {
        quoted.push((lines[i] ?? "").replace(/^\s*>\s?/, ""));
        i += 1;
      }
      out.push(`<blockquote>${markdownToHtml(quoted.join("\n"))}</blockquote>`);
      continue;
    }

    const ordered = OL_ITEM.test(line);
    const itemPattern = ordered ? OL_ITEM : UL_ITEM;
    if (itemPattern.test(line)) {
      const items: string[] = [];
      while (i < lines.length && itemPattern.test(lines[i] ?? "")) {
        items.push(`<li>${inline((lines[i] ?? "").replace(itemPattern, "$1"))}</li>`);
        i += 1;
      }
      const tag = ordered ? "ol" : "ul";
      out.push(`<${tag}>${items.join("")}</${tag}>`);
      continue;
    }

    if (
      line.includes("|") &&
      TABLE_RULE.test(lines[i + 1] ?? "") &&
      splitRow(lines[i + 1] ?? "").length === splitRow(line).length
    ) {
      const head = splitRow(line);
      const rules = splitRow(lines[i + 1] ?? "");
      const align = rules.map(alignOf);
      i += 2;
      const cellTag = (cell: string, index: number, tag: string) =>
        `<${tag}${align[index] ?? ""}>${inline(cell)}</${tag}>`;
      const body: string[] = [];
      while (i < lines.length && (lines[i] ?? "").includes("|") && (lines[i] ?? "").trim()) {
        const cells = splitRow(lines[i] ?? "");
        body.push(`<tr>${cells.map((cell, index) => cellTag(cell, index, "td")).join("")}</tr>`);
        i += 1;
      }
      const thead = `<thead><tr>${head.map((cell, index) => cellTag(cell, index, "th")).join("")}</tr></thead>`;
      out.push(`<table>${thead}<tbody>${body.join("")}</tbody></table>`);
      continue;
    }

    const paragraph: string[] = [];
    while (i < lines.length && (lines[i] ?? "").trim() && !isBlockStart(lines[i] ?? "")) {
      const current = lines[i] ?? "";
      const hardBreak = /\s{2,}$/.test(current) ? "<br>" : "";
      paragraph.push(inline(current.trimEnd()) + hardBreak);
      i += 1;
    }
    out.push(`<p>${paragraph.join("\n")}</p>`);
  }

  return out.join("\n");
}
