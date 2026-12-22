interface ParsedSegment {
  text: string;
  x: number;
  y: number;
  height: number;
  positioned: boolean;
  breakBefore: boolean;
  breakAfter: boolean;
}

interface MarkdownLine {
  text: string;
  y: number;
  height: number;
  positioned: boolean;
}

export interface PageAssembly {
  markdown: string;
  characterCount: number;
}

function finiteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function splitItemText(raw: string): string[] {
  return raw
    .split(/\r\n|\r|\n/)
    .map((part) => part.replace(/[\t\u00a0]+/g, " ").replace(/ {2,}/g, " ").trim());
}

function segmentsFromItem(item: unknown): ParsedSegment[] {
  if (typeof item !== "object" || item === null) return [];
  const record = item as {
    str?: unknown;
    transform?: unknown;
    height?: unknown;
    hasEOL?: unknown;
  };
  const str = typeof record.str === "string" ? record.str : "";
  const hasEOL = record.hasEOL === true;

  let x = 0;
  let y = 0;
  let scale = 0;
  let positioned = false;
  const transform = record.transform;
  if (Array.isArray(transform) && transform.length >= 6) {
    const values = transform.slice(0, 6).map(finiteNumber);
    if (values.every((value) => value !== null)) {
      const [a, , , d, tx, ty] = values as number[];
      x = tx;
      y = ty;
      scale = Math.max(Math.abs(a), Math.abs(d));
      positioned = true;
    }
  }

  const reportedHeight = finiteNumber(record.height);
  const height = reportedHeight !== null && reportedHeight > 0 ? reportedHeight : scale;
  const parts = str === "" ? [] : splitItemText(str);

  if (parts.length === 0) {
    if (!hasEOL) return [];
    return [
      {
        text: "",
        x,
        y,
        height,
        positioned,
        breakBefore: false,
        breakAfter: true,
      },
    ];
  }

  return parts.map((part, index) => ({
    text: part,
    x,
    y,
    height,
    positioned,
    breakBefore: index > 0,
    breakAfter: index === parts.length - 1 ? hasEOL : false,
  }));
}

function joinLineTexts(parts: string[]): string {
  let output = "";
  for (const part of parts) {
    if (part === "") continue;
    if (output === "") {
      output = part;
      continue;
    }
    const lead = part.charAt(0);
    if (/[.,;:!?%)\]}'"]/.test(lead) || /\s$/.test(output)) {
      output += part;
    } else {
      output += " " + part;
    }
  }
  return output.replace(/ {2,}/g, " ").trim();
}

function finalizeLine(segments: ParsedSegment[]): MarkdownLine | null {
  if (segments.length === 0) return null;
  const positioned = segments.every((segment) => segment.positioned);
  const ordered = positioned
    ? [...segments].sort((left, right) => left.x - right.x)
    : segments;
  const text = joinLineTexts(ordered.map((segment) => segment.text));
  if (text === "") return null;
  let y = 0;
  let height = 0;
  for (const segment of segments) {
    y = Math.max(y, segment.y);
    height = Math.max(height, segment.height);
  }
  return { text, y, height, positioned };
}

export function assemblePageMarkdown(items: readonly unknown[]): PageAssembly {
  const lines: MarkdownLine[] = [];
  let current: ParsedSegment[] = [];

  function flush(): void {
    const line = finalizeLine(current);
    if (line) lines.push(line);
    current = [];
  }

  function currentHasPosition(): boolean {
    return current.some((segment) => segment.positioned);
  }

  function currentAnchor(): ParsedSegment | null {
    for (const segment of current) {
      if (segment.positioned) return segment;
    }
    return null;
  }

  for (const item of items) {
    for (const segment of segmentsFromItem(item)) {
      if (segment.breakBefore && current.length > 0) flush();

      if (segment.text === "") {
        if (segment.breakAfter) flush();
        continue;
      }

      if (segment.positioned && current.length > 0 && currentHasPosition()) {
        const anchor = currentAnchor();
        if (anchor) {
          const reference = Math.max(anchor.height, segment.height, 1);
          if (Math.abs(segment.y - anchor.y) > reference * 0.4) flush();
        }
      }

      current.push(segment);
      if (segment.breakAfter) flush();
    }
  }
  flush();

  const chunks: string[] = [];
  let block: string[] = [];
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (index > 0) {
      const previous = lines[index - 1];
      if (previous.positioned && line.positioned) {
        const gap = previous.y - line.y;
        const reference = Math.max(previous.height, line.height, 10);
        if (gap > reference * 1.6) {
          chunks.push(block.join("\n"));
          block = [];
        }
      }
    }
    block.push(line.text);
  }
  if (block.length > 0) chunks.push(block.join("\n"));

  const markdown = chunks
    .map((chunk) => chunk.trim())
    .filter((chunk) => chunk !== "")
    .join("\n\n");

  if (markdown === "") return { markdown: "", characterCount: 0 };

  let characterCount = 0;
  for (const line of lines) characterCount += line.text.length;
  characterCount += Math.max(0, lines.length - 1);

  return { markdown, characterCount };
}