import type { ExtractedTable, FormatOptions, TableFormat } from "./types";

export function escapeCsvField(value: string): string {
  return /[",\r\n]/.test(value) ? '"' + value.replace(/"/g, '""') + '"' : value;
}

export function escapeMarkdownCell(value: string): string {
  return value.replace(/\|/g, "\\|").replace(/\r\n|\r|\n/g, "<br>");
}

export function normalizeRows(rows: readonly (readonly string[])[]): string[][] {
  const width = rows.reduce((max, row) => Math.max(max, row.length), 0);
  return rows.map((row) => {
    const copy = row.slice();
    while (copy.length < width) copy.push("");
    return copy;
  });
}

export function uniqueHeaderNames(rawHeaders: readonly string[]): string[] {
  const names: string[] = [];
  const used = new Set<string>();
  const baseCount = new Map<string, number>();
  for (let i = 0; i < rawHeaders.length; i += 1) {
    const base = (rawHeaders[i] ?? "").trim() || "column_" + (i + 1);
    let count = (baseCount.get(base) ?? 0) + 1;
    let name = count === 1 ? base : base + "_" + count;
    while (used.has(name)) {
      count += 1;
      name = base + "_" + count;
    }
    baseCount.set(base, count);
    used.add(name);
    names.push(name);
  }
  return names;
}

export function tableToCsv(rows: readonly (readonly string[])[]): string {
  const normalized = normalizeRows(rows);
  return normalized
    .map((row) => row.map((cell) => escapeCsvField(cell)).join(","))
    .join("\r\n");
}

export function tableToMarkdown(
  rows: readonly (readonly string[])[],
  firstRowIsHeader: boolean,
): string {
  const normalized = normalizeRows(rows);
  if (normalized.length === 0) return "";
  const width = normalized[0]?.length ?? 0;
  if (width === 0) return "";
  const header = firstRowIsHeader
    ? (normalized[0] as string[])
    : Array.from({ length: width }, (_, i) => "Column " + (i + 1));
  const body = firstRowIsHeader ? normalized.slice(1) : normalized;
  const line = (cells: readonly string[]): string =>
    "| " + cells.map((cell) => escapeMarkdownCell(cell)).join(" | ") + " |";
  const separator =
    "| " + Array.from({ length: width }, () => "---").join(" | ") + " |";
  return [line(header), separator, ...body.map((row) => line(row))].join("\n");
}

export function tableToJson(
  rows: readonly (readonly string[])[],
  firstRowIsHeader: boolean,
): string {
  const normalized = normalizeRows(rows);
  if (!firstRowIsHeader) {
    return JSON.stringify(normalized, null, 2);
  }
  if (normalized.length === 0) {
    return JSON.stringify([], null, 2);
  }
  const headers = uniqueHeaderNames(normalized[0] as string[]);
  const dataRows = normalized.slice(1);
  const objects = dataRows.map((row) => {
    const record: Record<string, string> = {};
    headers.forEach((name, index) => {
      record[name] = row[index] ?? "";
    });
    return record;
  });
  return JSON.stringify(objects, null, 2);
}

export function formatTable(
  table: Pick<ExtractedTable, "rows">,
  format: TableFormat,
  options: FormatOptions,
): string {
  switch (format) {
    case "csv":
      return tableToCsv(table.rows);
    case "markdown":
      return tableToMarkdown(table.rows, options.firstRowIsHeader);
    case "json":
      return tableToJson(table.rows, options.firstRowIsHeader);
  }
}