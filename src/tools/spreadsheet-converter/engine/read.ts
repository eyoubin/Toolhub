/**
 * Workbook reading via SheetJS. The `xlsx` package is imported dynamically so
 * it stays out of shared metadata graphs; it is only ever loaded from here.
 */
import type { WorkBook } from "xlsx";

export interface WorkbookHandle {
  sheetNames: string[];
  /** Extracts a normalized string grid for one sheet, respecting the used range. */
  sheetGrid: (name: string) => string[][];
}

/**
 * Dates are serialized as ISO `YYYY-MM-DD`, with `THH:MM:SS` appended only when
 * the cell carries a time component. SheetJS parses with `cellDates: true`.
 */
export function dateToString(input: Date): string {
  // SheetJS serial-to-date conversion can land 1 ms off (23:59:59.999 for
  // midnight); round to whole-second precision before formatting.
  const date = new Date(input.getTime());
  const ms = date.getMilliseconds();
  date.setMilliseconds(0);
  if (ms >= 500) date.setSeconds(date.getSeconds() + 1);
  const pad = (value: number, width = 2) => String(value).padStart(width, "0");
  const datePart = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  const hasTime =
    date.getHours() !== 0 ||
    date.getMinutes() !== 0 ||
    date.getSeconds() !== 0 ||
    date.getMilliseconds() !== 0;
  if (!hasTime) return datePart;
    const timePart = `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  return `${datePart}T${timePart}`;
}

function stringifyCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return dateToString(value);
  if (typeof value === "object") return "";
  return String(value);
}

function sheetToGrid(
  XLSX: typeof import("xlsx"),
  sheet: WorkBook["Sheets"][string] | undefined,
): string[][] {
  if (!sheet) return [];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    raw: true,
    defval: "",
    blankrows: false,
  });
  return rows.map((row) => row.map(stringifyCell));
}

/** Parse workbook bytes (XLSX/XLS/XLSM/ODS) into a lazy per-sheet handle. */
export async function loadWorkbook(data: ArrayBuffer): Promise<WorkbookHandle> {
  const XLSX = await import("xlsx");
  const workbook = XLSX.read(data, { type: "array", cellDates: true });
  return {
    sheetNames: workbook.SheetNames,
    sheetGrid: (name: string) => sheetToGrid(XLSX, workbook.Sheets[name]),
  };
}
