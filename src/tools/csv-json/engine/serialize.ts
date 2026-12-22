import type { Delimiter, Table } from "./parse";

export type JsonShape = "objects" | "arrays";

export interface JsonOptions {
  shape: JsonShape;
  pretty: boolean;
}

/** Table -> JSON text. "objects" keys each row by its header. */
export function tableToJson(table: Table, options: JsonOptions): string {
  const value =
    options.shape === "objects"
      ? table.rows.map((row) => {
          const record: Record<string, string> = {};
          table.header.forEach((name, index) => {
            record[name] = row[index] ?? "";
          });
          return record;
        })
      : table.rows;
  return JSON.stringify(value, null, options.pretty ? 2 : 0);
}

/** Quote a single CSV field only when it needs it (RFC 4180). */
export function csvField(value: string, delimiter: Delimiter): string {
  const needsQuotes =
    value.includes(delimiter) ||
    value.includes('"') ||
    value.includes("\n") ||
    value.includes("\r") ||
    value !== value.trim();
  return needsQuotes ? `"${value.replace(/"/g, '""')}"` : value;
}

/** Table -> delimited text with CRLF record endings. */
export function tableToDelimited(table: Table, delimiter: Delimiter): string {
  const lines = [table.header, ...table.rows].map((row) =>
    row.map((cell) => csvField(cell, delimiter)).join(delimiter),
  );
  return lines.join("\r\n");
}

/** JSON text -> table. Accepts an array of objects or an array of arrays. */
export function jsonToTable(text: string): Table {
  const data: unknown = JSON.parse(text);
  if (!Array.isArray(data)) {
    throw new Error("JSON must be an array of objects or an array of arrays.");
  }
  if (data.length === 0) {
    return { header: [], rows: [], delimiter: ",", raggedRows: 0 };
  }

  if (data.every((item) => Array.isArray(item))) {
    const rows = (data as unknown[][]).map((row) => row.map(stringify));
    const width = Math.max(...rows.map((row) => row.length));
    const header = Array.from({ length: width }, (_, i) => `column_${i + 1}`);
    return { header, rows, delimiter: ",", raggedRows: 0 };
  }

  if (data.every(isPlainObject)) {
    const keys: string[] = [];
    const seen = new Set<string>();
    for (const item of data as Record<string, unknown>[]) {
      for (const key of Object.keys(item)) {
        if (!seen.has(key)) {
          seen.add(key);
          keys.push(key);
        }
      }
    }
    const rows = (data as Record<string, unknown>[]).map((item) =>
      keys.map((key) => stringify(item[key])),
    );
    return { header: keys, rows, delimiter: ",", raggedRows: 0 };
  }

  throw new Error("Every item must be an object, or every item an array.");
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringify(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}
