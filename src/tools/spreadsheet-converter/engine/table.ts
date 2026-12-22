/** Pure grid -> table -> CSV/JSON serialization for spreadsheet conversion. */

export interface CellTable {
  header: string[];
  rows: string[][];
}

/** Make header names unique and non-empty: "name", "name_2", "column_3". */
export function uniqueHeaders(raw: string[], width: number): {
  names: string[];
  duplicates: string[];
} {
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

export interface GridTableResult {
  table: CellTable;
  duplicates: string[];
}

/** Normalize a raw cell grid into a table, using the first row as header when asked. */
export function gridToTable(
  grid: string[][],
  options: { header?: boolean } = {},
): GridTableResult {
  if (grid.length === 0) {
    return {
      table: { header: [], rows: [] },
      duplicates: [],
    };
  }

  const width = Math.max(...grid.map((row) => row.length));
  const normalized = grid.map((row) => {
    const copy = row.slice();
    while (copy.length < width) copy.push("");
    return copy;
  });

  const hasHeader = options.header ?? true;
  const headerSource = hasHeader ? (normalized.shift() ?? []) : [];
  const { names, duplicates } = uniqueHeaders(headerSource, width);
  const finalHeader = hasHeader
    ? names
    : Array.from({ length: width }, (_, i) => `column_${i + 1}`);

  return {
    table: { header: finalHeader, rows: normalized },
    duplicates,
  };
}

/** Quote a single CSV field only when it needs it (RFC 4180). */
export function csvField(value: string): string {
  const needsQuotes =
    value.includes(",") ||
    value.includes('"') ||
    value.includes("\n") ||
    value.includes("\r") ||
    value !== value.trim();
  return needsQuotes ? `"${value.replace(/"/g, '""')}"` : value;
}

/** Table -> comma-delimited CSV text with CRLF record endings. */
export function tableToCsv(table: CellTable): string {
  const lines = [table.header, ...table.rows].map((row) =>
    row.map((cell) => csvField(cell)).join(","),
  );
  return lines.join("\r\n");
}

/** Table -> JSON array of objects; every value stays a string. */
export function tableToJson(table: CellTable): string {
  const value = table.rows.map((row) => {
    const record: Record<string, string> = {};
    table.header.forEach((name, index) => {
      record[name] = row[index] ?? "";
    });
    return record;
  });
  return JSON.stringify(value, null, 2);
}
