/** Pure top-level conversion: grid in, serialized CSV/JSON out. */

import { capDataRows, type CappedGrid } from "./caps";
import {
  gridToTable,
  tableToCsv,
  tableToJson,
  type CellTable,
  type GridTableResult,
} from "./table";

export type OutputFormat = "csv" | "json";

export interface ConvertGridOptions {
  hasHeader?: boolean;
  format: OutputFormat;
  maxRows?: number;
}

export interface ConversionResult {
  ok: boolean;
  output: string;
  error: string | null;
  table: CellTable | null;
  rowCount: number;
  columnCount: number;
  truncated: boolean;
  duplicates: string[];
}

/** Convert a normalized cell grid to CSV or JSON with caps enforced. */
export function convertGrid(
  grid: string[][],
  options: ConvertGridOptions,
): ConversionResult {
  if (grid.length === 0) {
    return {
      ok: false,
      output: "",
      error: "This sheet is empty — select a sheet that contains data.",
      table: null,
      rowCount: 0,
      columnCount: 0,
      truncated: false,
      duplicates: [],
    };
  }

  const { table, duplicates }: GridTableResult = gridToTable(grid, {
    header: options.hasHeader ?? true,
  });
  const capped: CappedGrid = capDataRows(
    table.header,
    table.rows,
    options.maxRows,
  );
  const cappedTable: CellTable = { header: capped.header, rows: capped.rows };
  const output =
    options.format === "csv" ? tableToCsv(cappedTable) : tableToJson(cappedTable);

  return {
    ok: true,
    output,
    error: null,
    table: cappedTable,
    rowCount: cappedTable.rows.length,
    columnCount: cappedTable.header.length,
    truncated: capped.truncated,
    duplicates,
  };
}
