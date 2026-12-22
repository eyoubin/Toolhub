export interface ReverseOptions {
  /** Date: → [smtp_date] */
  dateTag: boolean;
  /** To: → [to] */
  toTag: boolean;
  /** Subject: → per-atom macros instead of keeping text */
  subjectMacros: boolean;
  /** Atoms shorter than this stay literal (your sample: 2046, lis, aBcD). */
  minAtomLength: number;
}

export interface ReverseResult {
  output: string;
  headers: number;
  macros: number;
  ms: number;
}

const HEADER_LINE = /^([A-Za-z0-9-]+):(.*)$/;
const DOMAIN_SPAN = /@[A-Za-z0-9.-]+/g;
const ATOM = /[A-Za-z0-9]+/g;

/** Technical headers whose values must stay literal (MIME parameters etc.). */
const LITERAL_HEADERS = new Set([
  "mime-version",
  "content-type",
  "content-transfer-encoding",
  "content-disposition",
  "content-description",
  "content-id",
]);

/** Classify an alnum atom into your macro syntax, or null if it stays literal. */
function classifyAtom(atom: string, minLength: number): string | null {
  if (atom.length < minLength) return null;
  if (/^\d+$/.test(atom)) return `{n,${atom.length}}`;
  if (/^[a-z]+$/.test(atom)) return `{a,${atom.length}}`;
  if (/^[A-Z]+$/.test(atom)) return `{A,${atom.length}}`;
  if (/^[a-z0-9]+$/.test(atom)) return `{an,${atom.length}}`;
  if (/^[A-Z0-9]+$/.test(atom)) return `{An,${atom.length}}`;
  return `{aAn,${atom.length}}`;
}

/** Ranges (the @ through the whole domain) that must stay literal. */
function domainRanges(value: string): { start: number; end: number }[] {
  const ranges: { start: number; end: number }[] = [];
  const re = new RegExp(DOMAIN_SPAN.source, "g");
  let match: RegExpExecArray | null;
  while ((match = re.exec(value)) !== null) {
    ranges.push({ start: match.index, end: match.index + match[0].length });
  }
  return ranges;
}

function convertAtoms(value: string, options: ReverseOptions): { text: string; macros: number } {
  if (!value.trim()) return { text: value, macros: 0 };
  const ranges = domainRanges(value);
  let macros = 0;
  let output = "";
  let last = 0;
  let match: RegExpExecArray | null;
  const re = new RegExp(ATOM.source, "g");
  while ((match = re.exec(value)) !== null) {
    const start = match.index;
    const end = start + match[0].length;
    const protectedHere = ranges.some(
      (range) => range.start < end && range.end > start,
    );
    output += value.slice(last, start);
    if (protectedHere) {
      output += match[0];
    } else {
      const macro = classifyAtom(match[0], options.minAtomLength);
      if (macro) {
        output += macro;
        macros += 1;
      } else {
        output += match[0];
      }
    }
    last = end;
  }
  output += value.slice(last);
  return { text: output, macros };
}

/**
 * Reverses a real email header block into your app's pattern-template
 * syntax: [smtp_date] / [to] tags, and {a,x} / {n,x} / {an,x} / {aAn,x}
 * macros for variable atoms. Domains and short atoms stay literal.
 */
export function reverseHeaders(text: string, options: ReverseOptions): ReverseResult {
  const started = performance.now();
  const lines = text.split(/\r?\n/);
  const out: string[] = [];
  let headers = 0;
  let macros = 0;
  let insideHeaderBlock = false;

  for (const line of lines) {
    const match = HEADER_LINE.exec(line);
    const isContinuation = /^[ \t]/.test(line) && line.trim().length > 0;

    if (match) {
      insideHeaderBlock = true;
      headers += 1;
      const name = match[1];
      const rawValue = match[2];
      const lower = name.toLowerCase();

      if (options.dateTag && lower === "date") {
        out.push(`${name}: [smtp_date]`);
        macros += 1;
        continue;
      }
      if (options.toTag && lower === "to") {
        out.push(`${name}: [to]`);
        macros += 1;
        continue;
      }
      if (lower === "subject" && !options.subjectMacros) {
        out.push(line);
        continue;
      }
      if (LITERAL_HEADERS.has(lower)) {
        out.push(line);
        continue;
      }
      const converted = convertAtoms(rawValue, options);
      macros += converted.macros;
      out.push(`${name}:${converted.text}`);
      continue;
    }

    if (insideHeaderBlock && (isContinuation || line.trim().length > 0)) {
      // Folded or un-indented continuation of the previous header value
      // (e.g. the X-CMAE-Envelope blob) — same atom rules.
      const converted = convertAtoms(line, options);
      macros += converted.macros;
      out.push(converted.text);
      continue;
    }

    // Blank line (or pre-header garbage): header block ends here.
    if (line.trim().length === 0) insideHeaderBlock = false;
    out.push(line);
  }

  return {
    output: out.join("\n"),
    headers,
    macros,
    ms: performance.now() - started,
  };
}
