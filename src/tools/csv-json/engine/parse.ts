/** Delimited-text helpers: delimiter detection + RFC 4180 parsing. */

export type Delimiter = "," | ";" | "\t" | "|";

export interface ParseOptions {
  delimiter?: Delimiter;
  header?: boolean;
  trim?: boolean;
  skipEmpty?: boolean;
}

export interface Table {
  header: string[];
  rows: string[][];
  delimiter: Delimiter;
  raggedRows: number;
}

const DELIMS: Delimiter[] = [",", ";", "\t", "|"];

export function detectDelimiter(text: string): Delimiter {
  const sample = text.split(/\r\n|\r|\n/).slice(0, 12).join("\n");
  const counts: Record<Delimiter, number> = { ",": 0, ";": 0, "\t": 0, "|": 0 };
  let quoted = false;
  for (const ch of sample) {
    if (ch === '"') quoted = !quoted;
    if (quoted) continue;
    if (DELIMS.includes(ch as Delimiter)) counts[ch as Delimiter] += 1;
  }
  const ordered = DELIMS.slice().sort((a, b) => counts[b] - counts[a]);
  const best = ordered[0] as Delimiter;
  return counts[best] > 0 ? best : ",";
}

export function parseRecords(text: string, delimiter: Delimiter): string[][] {
  const records: string[][] = [];
  let record: string[] = [];
  let field = "";
  let inQuotes = false;
  let fieldStart = true;
  let first = true;
  let i = 0;

  while (i < text.length) {
    const ch = text[i] as string;
    i += 1;
    if (first) {
      first = false;
      if (ch === "\uFEFF") continue;
    }

    if (inQuotes) {
      if (ch === '"') {
        if (text[i] === '"') {
          field += '"';
          i += 1;
          continue;
        }
        inQuotes = false;
        continue;
      }
      field += ch;
      continue;
    }

    if (ch === '"' && fieldStart) {
      inQuotes = true;
      fieldStart = false;
      continue;
    }
    if (ch === delimiter) {
      record.push(field);
      field = "";
      fieldStart = true;
      continue;
    }
    if (ch === "\r" || ch === "\n") {
      record.push(field);
      records.push(record);
      record = [];
      field = "";
      fieldStart = true;
      if (ch === "\r" && text[i] === "\n") i += 1;
      continue;
    }
    field += ch;
    fieldStart = false;
  }

  record.push(field);
  if (record.length > 1 || (record[0] ?? "") !== "") records.push(record);

  while (records.length > 0) {
    const last = records[records.length - 1] as string[];
    if (last.length === 1 && (last[0] ?? "") === "") records.pop();
    else break;
  }
  return records;
}
