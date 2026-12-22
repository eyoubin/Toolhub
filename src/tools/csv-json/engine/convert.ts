import {
  detectDelimiter,
  parseRecords,
  type Delimiter,
  type ParseOptions,
  type Table,
} from "./parse";

export type JsonShape = "objects" | "arrays";

export interface ConvertOptions extends ParseOptions {
  shape?: JsonShape;
  fieldType?: "string" | "number" | "auto";
  pretty?: boolean;
}

export interface ConvertResult {
  ok: boolean;
  output: string;
  error: string | null;
  table: Table | null;
  rowCount: number;
  columnCount: number;
  raggedRows: number;
  delimiter: Delimiter;
}

/** Make header names unique and non-empty: "name" -> "name", "name" -> "name_2". */
function uniqueHeaders(raw: string[], width: number): { names: string[]; duplicates: string[] } {
  const names: string[] = [];
  const seen = new Map<string, number>();
  const duplicates: string[] = [];
  for (let i = 0; i < width; i++) {
    const base = (raw[i] ?? "").trim() || `column_${i + 1}`;
    const count = seen.get(base) ?? 0;
    if (count > 0) {
      duplicates.push(base);
      names.push(`${base}_${count + 1}`);
    } else {
      names.push(base);
    }
    seen.set(base, count + 1);
  }
  return { names, duplicates };
}

export interface TableResult {
  table: Table;
  duplicates: string[];
}

/** Parse CSV-like text into a table. Throws a message safe unfamiliar to show. */
export function parseTable(text: string, options: ParseOptions = {}): TableResult {
  if (!text.trim()) throw new Error("Nothing to parse — paste some delimited text.");
  const delimiter = options.delimiter ?? detectDelimiter(text);
  const records = parseRecords(text, delimiter);
  if (records.length === 0) throw new Error("No records found.");

  const width = Math.max(...records.map((record) => record.length));
  const normalized = records.map((record) => {
    const copy = record.slice();
    while (copy.length < width) copy.push("");
    return copy;
  });

  const hasHeader = options.header ?? true;
  const headerSource = hasHeader ? (normalized.shift() ?? []) : [];
  const { names, duplicates } = uniqueHeaders(headerSource, width);
  const finalHeader = hasHeader
    ? names
    : Array.from({ length: width }, (_, i) => `column_${i + 1}`);

  // Count short/long records from the source, before padding.
  let raggedRows = 0;
  for (const record of records) {
    if (record.length !== width) raggedRows += 1;
  }

  return {
    table: { header: finalHeader, rows: normalized, delimiter, raggedRows },
    duplicates,
  };
}
