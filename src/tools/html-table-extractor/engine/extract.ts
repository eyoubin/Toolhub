import {
  MAX_CELLS,
  MAX_COLUMNS,
  MAX_HTML_BYTES,
  MAX_ROWS,
  SPAN_LIMIT,
  type ExtractedTable,
  type ExtractTablesResult,
  type TableExtractionOptions,
} from "./types";

interface ResolvedLimits {
  maxBytes: number;
  maxRows: number;
  maxColumns: number;
  maxCells: number;
}

interface ActiveSpan {
  endRow: number;
  start: number;
  end: number;
}

function positiveInt(value: number | undefined, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 1) {
    return fallback;
  }
  return Math.floor(value);
}

function cellText(cell: Element): string {
  let raw = "";
  const walk = (node: Node): void => {
    if (node.nodeType === 3) {
      raw += node.nodeValue ?? "";
      return;
    }
    if (node.nodeType !== 1) return;
    const element = node as Element;
    const tag = element.tagName.toLowerCase();
    if (tag === "br") {
      raw += " ";
      return;
    }
    for (let i = 0; i < element.childNodes.length; i += 1) {
      walk(element.childNodes[i] as Node);
    }
  };
  for (let i = 0; i < cell.childNodes.length; i += 1) {
    walk(cell.childNodes[i] as Node);
  }
  return raw.replace(/\s+/g, " ").trim();
}

function closestTableAncestor(element: Element): Element | null {
  let parent = element.parentElement;
  while (parent) {
    if (parent.tagName.toLowerCase() === "table") return parent;
    parent = parent.parentElement;
  }
  return null;
}

function tableRows(table: Element): Element[] {
  return Array.from(table.querySelectorAll("tr")).filter(
    (row) => closestTableAncestor(row) === table,
  );
}

function rowCells(row: Element): Element[] {
  return Array.from(row.children).filter((child) => {
    const tag = child.tagName.toLowerCase();
    return tag === "th" || tag === "td";
  });
}

function readSpan(
  element: Element,
  attribute: "colspan" | "rowspan",
  remainingRows: number | null,
): { value: number; capped: boolean } {
  const raw = element.getAttribute(attribute);
  if (raw === null) return { value: 1, capped: false };
  const match = /^\s*(\d+)/.exec(raw);
  if (!match) return { value: 1, capped: false };
  const parsed = Number.parseInt(match[1] ?? "1", 10);
  if (!Number.isFinite(parsed) || parsed < 1) return { value: 1, capped: false };
  let value = parsed;
  let capped = false;
  if (value > SPAN_LIMIT) {
    value = SPAN_LIMIT;
    capped = true;
  }
  if (remainingRows !== null && value > remainingRows) {
    value = Math.max(1, remainingRows);
    capped = true;
  }
  return { value, capped };
}

function firstFreeColumn(cursor: number, intervals: readonly [number, number][]): number {
  let c = cursor;
  let moved = true;
  while (moved) {
    moved = false;
    for (const [start, end] of intervals) {
      if (c >= start && c < end) {
        c = end;
        moved = true;
        break;
      }
    }
  }
  return c;
}

function mergeIntervals(spans: readonly ActiveSpan[]): [number, number][] {
  if (spans.length === 0) return [];
  const sorted = spans
    .map((span) => [span.start, span.end] as [number, number])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const merged: [number, number][] = [];
  for (const [start, end] of sorted) {
    const last = merged[merged.length - 1];
    if (last && start <= last[1]) {
      if (end > last[1]) last[1] = end;
    } else {
      merged.push([start, end]);
    }
  }
  return merged;
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

function extractTableElement(
  table: Element,
  index: number,
  limits: ResolvedLimits,
): ExtractedTable {
  const rowElements = tableRows(table);
  const trueRows = rowElements.length;
  const warnings: string[] = [];

  const storedRows: (Map<number, string> | null)[] = [];
  const rowWidths: number[] = new Array<number>(trueRows).fill(0);
  const active: ActiveSpan[] = [];

  let trueColumns = 0;
  let spanUsed = false;
  let spanCapped = false;
  let anyCell = false;

  for (let r = 0; r < trueRows; r += 1) {
    const rowElement = rowElements[r] as Element;
    for (let i = active.length - 1; i >= 0; i -= 1) {
      if ((active[i] as ActiveSpan).endRow <= r) active.splice(i, 1);
    }
    const intervals = mergeIntervals(active);
    let occupiedEnd = 0;
    for (const [, end] of intervals) {
      if (end > occupiedEnd) occupiedEnd = end;
    }

    const cells = rowCells(rowElement);
    if (cells.length > 0) anyCell = true;
    const store = r < limits.maxRows ? new Map<number, string>() : null;
    if (r < limits.maxRows) storedRows[r] = store;

    let cursor = 0;
    for (const cellElement of cells) {
      cursor = firstFreeColumn(cursor, intervals);
      const text = cellText(cellElement);
      const colSpan = readSpan(cellElement, "colspan", null);
      const rowSpan = readSpan(cellElement, "rowspan", trueRows - r);
      if (colSpan.capped || rowSpan.capped) spanCapped = true;
      if (colSpan.value > 1 || rowSpan.value > 1) spanUsed = true;

      if (store && cursor < limits.maxColumns) {
        store.set(cursor, text);
      }

      const endColumn = cursor + colSpan.value;
      if (rowSpan.value > 1) {
        active.push({ endRow: r + rowSpan.value, start: cursor, end: endColumn });
      }
      cursor = endColumn;
    }

    const rowWidth = Math.max(cursor, occupiedEnd);
    rowWidths[r] = rowWidth;
    if (rowWidth > trueColumns) trueColumns = rowWidth;
  }

  if (trueRows === 0) {
    warnings.push(`Table ${index}: table has no rows.`);
  } else if (!anyCell) {
    warnings.push(`Table ${index}: table has no cells.`);
  } else {
    const firstWidth = rowWidths[0] ?? 0;
    const shortRows = rowWidths.filter((width) => width < trueColumns).length;
    if (shortRows > 0) {
      warnings.push(
        `Table ${index}: ${plural(shortRows, "short row")} padded to ${plural(trueColumns, "column")}.`,
      );
    }
    const widerRows = rowWidths.filter((width) => width > firstWidth).length;
    if (widerRows > 0 && trueColumns > 0) {
      warnings.push(
        `Table ${index}: ${plural(widerRows, "row")} had extra cells beyond the first row; grid widened from ${firstWidth} to ${trueColumns} columns.`,
      );
    }
  }

  if (spanUsed) {
    warnings.push(
      `Table ${index}: colspan/rowspan spans were expanded into the grid with empty continuation cells.`,
    );
  }
  if (spanCapped) {
    warnings.push(
      `Table ${index}: oversized or out-of-range span values were capped at ${SPAN_LIMIT} or the table edge.`,
    );
  }

  const rowCapKept = Math.min(trueRows, limits.maxRows);
  const columnCapKept = Math.min(trueColumns, limits.maxColumns);
  let keptRows = rowCapKept;
  let keptColumns = columnCapKept;
  let cellCapApplied = false;

  if (keptRows * keptColumns > limits.maxCells) {
    cellCapApplied = true;
    if (keptColumns > limits.maxCells) keptColumns = limits.maxCells;
    if (keptColumns === 0) {
      keptRows = 0;
    } else {
      keptRows = Math.min(keptRows, Math.floor(limits.maxCells / keptColumns));
    }
  }

  if (trueRows > limits.maxRows) {
    warnings.push(
      `Table ${index}: row cap reached; kept ${rowCapKept} of ${trueRows} rows (${trueRows - rowCapKept} omitted, limit ${limits.maxRows}).`,
    );
  }
  if (trueColumns > limits.maxColumns) {
    warnings.push(
      `Table ${index}: column cap reached; kept ${columnCapKept} of ${trueColumns} columns (${trueColumns - columnCapKept} omitted, limit ${limits.maxColumns}).`,
    );
  }
  if (cellCapApplied) {
    warnings.push(
      `Table ${index}: total-cell cap reached; kept ${keptRows * keptColumns} of ${trueRows * trueColumns} cells (limit ${limits.maxCells}).`,
    );
  }

  const rows: string[][] = [];
  for (let r = 0; r < keptRows; r += 1) {
    const row = new Array<string>(keptColumns).fill("");
    const store = storedRows[r];
    if (store) {
      for (const [column, text] of store) {
        if (column < keptColumns) row[column] = text;
      }
    }
    rows.push(row);
  }

  return {
    index,
    rows,
    rowCount: trueRows,
    columnCount: trueColumns,
    keptRows,
    keptColumns,
    truncatedRows: keptRows < trueRows,
    truncatedColumns: keptColumns < trueColumns,
    warnings,
  };
}

export function extractTables(
  html: string,
  options: TableExtractionOptions = {},
): ExtractTablesResult {
  const limits: ResolvedLimits = {
    maxBytes: positiveInt(options.maxBytes, MAX_HTML_BYTES),
    maxRows: positiveInt(options.maxRows, MAX_ROWS),
    maxColumns: positiveInt(options.maxColumns, MAX_COLUMNS),
    maxCells: positiveInt(options.maxCells, MAX_CELLS),
  };

  if (typeof html !== "string" || html.trim().length === 0) {
    return {
      status: "empty-input",
      message: "Paste or open an HTML document to extract tables.",
    };
  }

  const byteLength = new TextEncoder().encode(html).length;
  if (byteLength > limits.maxBytes) {
    return {
      status: "too-large",
      byteLength,
      maxBytes: limits.maxBytes,
      message:
        "HTML is " +
        byteLength +
        " bytes, which exceeds the " +
        limits.maxBytes +
        "-byte limit. Nothing was parsed.",
    };
  }

  if (typeof DOMParser === "undefined") {
    return {
      status: "no-tables",
      message: "DOMParser is not available in this environment.",
      warnings: [],
    };
  }

  let document: Document;
  try {
    document = new DOMParser().parseFromString(html, "text/html");
  } catch {
    return {
      status: "no-tables",
      message: "The HTML could not be parsed.",
      warnings: [],
    };
  }

  const allTables = Array.from(document.querySelectorAll("table"));
  const topLevel = allTables.filter((table) => closestTableAncestor(table) === null);
  const nestedCount = allTables.length - topLevel.length;

  if (topLevel.length === 0) {
    return {
      status: "no-tables",
      message: "No <table> elements were found in the HTML.",
      warnings: [],
    };
  }

  const warnings: string[] = [];
  if (nestedCount > 0) {
    warnings.push(
      plural(nestedCount, "nested table") +
        " found inside other tables; nested tables are not listed separately.",
    );
  }

  const tables = topLevel.map((table, i) => extractTableElement(table, i + 1, limits));
  for (const table of tables) {
    if (table.truncatedRows || table.truncatedColumns) {
      warnings.push(
        `Table ${table.index} was truncated: kept ${table.keptRows} of ${table.rowCount} rows and ${table.keptColumns} of ${table.columnCount} columns.`,
      );
    }
  }

  return { status: "success", tables, warnings };
}