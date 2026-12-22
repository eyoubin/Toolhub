export const MAX_HTML_BYTES = 2 * 1024 * 1024;
export const MAX_ROWS = 2000;
export const MAX_COLUMNS = 100;
export const MAX_CELLS = 200000;
export const SPAN_LIMIT = 1000;

export type TableFormat = "csv" | "markdown" | "json";

export interface FormatOptions {
  firstRowIsHeader: boolean;
}

export interface TableExtractionOptions {
  maxBytes?: number;
  maxRows?: number;
  maxColumns?: number;
  maxCells?: number;
}

export interface ExtractedTable {
  index: number;
  rows: string[][];
  rowCount: number;
  columnCount: number;
  keptRows: number;
  keptColumns: number;
  truncatedRows: boolean;
  truncatedColumns: boolean;
  warnings: string[];
}

export interface ExtractSuccessResult {
  status: "success";
  tables: ExtractedTable[];
  warnings: string[];
}

export interface ExtractNoTablesResult {
  status: "no-tables";
  message: string;
  warnings: string[];
}

export interface ExtractTooLargeResult {
  status: "too-large";
  byteLength: number;
  maxBytes: number;
  message: string;
}

export interface ExtractEmptyInputResult {
  status: "empty-input";
  message: string;
}

export type ExtractTablesResult =
  | ExtractSuccessResult
  | ExtractNoTablesResult
  | ExtractTooLargeResult
  | ExtractEmptyInputResult;