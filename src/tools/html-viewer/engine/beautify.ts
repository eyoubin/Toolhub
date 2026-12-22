/** Dependency-free HTML beautifier and minifier for the HTML Viewer tool. */

const VOID_TAGS = new Set([
  "area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta",
  "param", "source", "track", "wbr",
]);

const RAW_TAGS = new Set(["script", "style", "pre", "textarea"]);

const INLINE_TAGS = new Set([
  "a", "abbr", "b", "bdi", "bdo", "big", "button", "cite", "code", "del", "dfn",
  "em", "font", "i", "ins", "kbd", "label", "mark", "q", "s", "samp", "small",
  "span", "strong", "sub", "sup", "time", "tt", "u", "var",
]);

interface Token {
  kind: "open" | "close" | "text" | "comment" | "raw";
  name: string;
  raw: string;
  /** Raw content for script/style/pre/textarea elements. */
  content?: string;
}

function tokenize(html: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  let textStart = 0;

  const pushText = (end: number) => {
    if (end > textStart) {
      tokens.push({ kind: "text", name: "", raw: html.slice(textStart, end) });
    }
  };

  while (i < html.length) {
    const lt = html.indexOf("<", i);
    if (lt === -1) break;
    pushText(lt);
    textStart = lt;

    if (html.startsWith("<!--", lt)) {
      const end = html.indexOf("-->", lt);
      const stop = end === -1 ? html.length : end + 3;
      tokens.push({ kind: "comment", name: "", raw: html.slice(lt, stop) });
      i = stop;
      textStart = stop;
      continue;
    }

    const gt = findTagEnd(html, lt);
    if (gt === -1) break; // malformed trailing "<"
    const rawTag = html.slice(lt, gt + 1);
    const nameMatch = /^<\s*\/?\s*([a-zA-Z][a-zA-Z0-9-]*)/.exec(rawTag);
    const name = (nameMatch?.[1] ?? "").toLowerCase();
    const isClose = rawTag.startsWith("</");

    if (!isClose && RAW_TAGS.has(name) && !/\/\s*>$/.test(rawTag)) {
      // Raw element: emit the open tag, its content verbatim, and the close tag.
      const closeIdx = html.toLowerCase().indexOf(`</${name}`, gt + 1);
      const contentEnd = closeIdx === -1 ? html.length : closeIdx;
      tokens.push({ kind: "open", name, raw: rawTag });
      if (contentEnd > gt + 1) {
        tokens.push({
          kind: "raw",
          name,
          raw: html.slice(gt + 1, contentEnd),
        });
      }
      const closeEnd = html.indexOf(">", closeIdx);
      const closeStop = closeEnd === -1 ? html.length : closeEnd + 1;
      if (closeIdx !== -1) {
        tokens.push({
          kind: "close",
          name,
          raw: html.slice(closeIdx, closeStop),
        });
      }
      i = closeStop;
      textStart = stop(i);
      continue;
    }

    tokens.push({
      kind: isClose ? "close" : "open",
      name,
      raw: rawTag,
    });
    i = gt + 1;
    textStart = i;
  }
  pushText(html.length);

  function stop(next: number): number {
    return next;
  }

  // drop trailing non-consumed marker
  if (textStart < html.length && i >= html.length) {
    pushText(html.length);
  }
  return tokens;
}

/** Index of the ">" closing a tag, honoring quoted attribute values. */
function findTagEnd(html: string, from: number): number {
  let quote: string | null = null;
  for (let i = from + 1; i < html.length; i++) {
    const ch = html[i];
    if (quote) {
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === ">") {
      return i;
    }
  }
  return -1;
}

/**
 * If the element opened at openIdx contains only text and inline tags,
 * returns the index of its matching close tag (element stays on one line).
 */
function findInlineSpanClose(tokens: Token[], openIdx: number): number | null {
  const name = tokens[openIdx] as Token;
  let count = 1;
  for (let j = openIdx + 1; j < tokens.length; j++) {
    const token = tokens[j] as Token;
    if (token.kind === "open" && token.name === name.name) {
      count += 1;
      continue;
    }
    if (token.kind === "close" && token.name === name.name) {
      count -= 1;
      if (count === 0) return j;
      continue;
    }
    if (token.kind === "open" || token.kind === "close") {
      if (!INLINE_TAGS.has(token.name)) return null;
      continue;
    }
    if (token.kind === "comment" || token.kind === "raw") return null;
  }
  return null;
}

export function beautifyHtml(html: string, indentSize = 2): string {
  const tokens = tokenize(html);
  const pad = " ".repeat(indentSize);
  const lines: string[] = [];
  let depth = 0;
  const stack: string[] = [];
  let inlineOpen = false;

  const newLine = (content: string) => {
    lines.push(pad.repeat(Math.max(0, depth)) + content);
    inlineOpen = false;
  };
  const append = (content: string) => {
    if (lines.length === 0) {
      lines.push(pad.repeat(Math.max(0, depth)) + content);
    } else {
      lines[lines.length - 1] += content;
    }
  };

  for (let t = 0; t < tokens.length; t++) {
    const token = tokens[t] as Token;
    switch (token.kind) {
      case "text": {
        const collapsed = token.raw.replace(/\s+/g, " ").trim();
        if (!collapsed) break;
        if (inlineOpen) {
          append(collapsed);
        } else {
          newLine(collapsed);
        }
        break;
      }
      case "comment": {
        newLine(token.raw.replace(/\s+/g, " "));
        break;
      }
      case "raw": {
        lines.push(token.raw); // verbatim: script/style/pre/textarea content
        break;
      }
      case "open": {
        if (RAW_TAGS.has(token.name)) {
          newLine(token.raw);
          stack.push(token.name);
          depth += 1;
          inlineOpen = false;
          break;
        }
        // Element whose content is only text + inline tags stays on one line.
        if (!VOID_TAGS.has(token.name) && !/\/\s*>$/.test(token.raw)) {
          const closeIdx = findInlineSpanClose(tokens, t);
          if (closeIdx !== null && closeIdx > t + 1) {
            const inner = tokens
              .slice(t + 1, closeIdx)
              .map((tk) =>
                tk.kind === "text" ? tk.raw.replace(/\s+/g, " ") : tk.raw,
              )
              .join("")
              .replace(/\s+/g, " ")
              .trim();
            newLine(token.raw + inner + (tokens[closeIdx] as Token).raw);
            t = closeIdx;
            break;
          }
        }
        if (INLINE_TAGS.has(token.name) || VOID_TAGS.has(token.name)) {
          append(token.raw);
          if (INLINE_TAGS.has(token.name) && !VOID_TAGS.has(token.name)) {
            stack.push(token.name);
            inlineOpen = true;
          }
          break;
        }
        newLine(token.raw);
        if (!VOID_TAGS.has(token.name) && !/\/\s*>$/.test(token.raw)) {
          stack.push(token.name);
          depth += 1;
        }
        break;
      }
      case "close": {
        if (RAW_TAGS.has(token.name)) {
          depth = Math.max(0, depth - 1);
          newLine(token.raw);
          stack.pop();
          break;
        }
        if (INLINE_TAGS.has(token.name) && inlineOpen) {
          append(token.raw);
          const idx = stack.lastIndexOf(token.name);
          if (idx !== -1) stack.splice(idx, 1);
          break;
        }
        depth = Math.max(0, depth - 1);
        newLine(token.raw);
        const idx = stack.lastIndexOf(token.name);
        if (idx !== -1) stack.splice(idx, 1);
        break;
      }
    }
  }

  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

export function minifyHtml(html: string): string {
  const tokens = tokenize(html);
  let out = "";
  for (const token of tokens) {
    switch (token.kind) {
      case "text":
        if (token.raw.trim() === "") break; // inter-tag whitespace dropped
        out += token.raw.replace(/\s+/g, " ");
        break;
      case "comment":
        break; // comments dropped
      case "raw":
        out += token.raw;
        break;
      default:
        out += token.raw;
    }
  }
  return out.trim();
}

/** Loose HTML sanity check used by the viewer to warn on broken input. */
export function looksLikeHtml(html: string): boolean {
  return /<[a-z!][^>]*>/i.test(html);
}
