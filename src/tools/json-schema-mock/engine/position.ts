export interface SourcePosition {
  line: number;
  column: number;
}

export function positionFromOffset(text: string, offset: number): SourcePosition {
  const limit = Math.max(0, Math.min(text.length, Math.floor(offset)));
  let line = 1;
  let column = 1;
  for (let i = 0; i < limit; i += 1) {
    const code = text.charCodeAt(i);
    if (code === 10) {
      line += 1;
      column = 1;
    } else if (code === 13) {
      if (i + 1 < limit && text.charCodeAt(i + 1) === 10) {
        i += 1;
      }
      line += 1;
      column = 1;
    } else {
      column += 1;
    }
  }
  return { line, column };
}

export function parseJsonErrorPosition(text: string, message: string): SourcePosition {
  const lineColumnMatch = /line\s+(\d+)\s+column\s+(\d+)/i.exec(message);
  if (lineColumnMatch) {
    const line = Number(lineColumnMatch[1]);
    const column = Number(lineColumnMatch[2]);
    if (Number.isFinite(line) && Number.isFinite(column) && line >= 1 && column >= 1) {
      return { line, column };
    }
  }
  const positionMatch = /position\s+(\d+)/i.exec(message);
  if (positionMatch) {
    const offset = Number(positionMatch[1]);
    if (Number.isFinite(offset) && offset >= 0) {
      return positionFromOffset(text, offset);
    }
  }
  return positionFromOffset(text, fallbackErrorOffset(text));
}

function isWhitespace(code: number): boolean {
  return code === 32 || code === 9 || code === 10 || code === 13;
}

function fallbackErrorOffset(text: string): number {
  let i = 0;
  const length = text.length;
  while (i < length) {
    const code = text.charCodeAt(i);
    if (isWhitespace(code)) {
      i += 1;
      continue;
    }
    const ch = text[i];
    if (ch === "\"") {
      i += 1;
      let closed = false;
      while (i < length) {
        const inner = text[i];
        if (inner === "\\") {
          i += 2;
          continue;
        }
        if (inner === "\"") {
          i += 1;
          closed = true;
          break;
        }
        if (inner === "\n" || inner === "\r") {
          return i;
        }
        i += 1;
      }
      if (!closed) {
        return Math.min(length, i);
      }
      continue;
    }
    if (ch === "-" || (ch >= "0" && ch <= "9")) {
      const start = i;
      i += 1;
      while (i < length) {
        const next = text[i];
        if ((next >= "0" && next <= "9") || next === "." || next === "e" || next === "E" || next === "+" || next === "-") {
          i += 1;
        } else {
          break;
        }
      }
      if (i === start + 1 && text[start] === "-") {
        return start;
      }
      continue;
    }
    if (text.startsWith("true", i)) {
      i += 4;
      continue;
    }
    if (text.startsWith("false", i)) {
      i += 5;
      continue;
    }
    if (text.startsWith("null", i)) {
      i += 4;
      continue;
    }
    if (ch === "{" || ch === "}" || ch === "[" || ch === "]" || ch === "," || ch === ":") {
      i += 1;
      continue;
    }
    return i;
  }
  return length;
}