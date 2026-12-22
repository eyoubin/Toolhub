export const MAX_INPUT_BYTES = 256 * 1024;

export const DIALECTS = [
  { id: "sql", label: "Standard SQL" },
  { id: "postgresql", label: "PostgreSQL" },
  { id: "mysql", label: "MySQL" },
  { id: "sqlite", label: "SQLite" },
  { id: "transactsql", label: "Transact-SQL (SQL Server)" },
  { id: "plsql", label: "PL/SQL (Oracle)" },
  { id: "bigquery", label: "BigQuery" },
  { id: "snowflake", label: "Snowflake" },
] as const;

export type Dialect = (typeof DIALECTS)[number]["id"];
export type KeywordCase = "upper" | "lower" | "preserve";
export type Indent = "2" | "4" | "tab";

export interface FormatOptions {
  dialect?: Dialect;
  keywordCase?: KeywordCase;
  indent?: Indent;
  linesBetweenQueries?: 1 | 2;
  maxBytes?: number;
}

export interface ResolvedFormatOptions {
  dialect: Dialect;
  keywordCase: KeywordCase;
  indent: Indent;
  linesBetweenQueries: 1 | 2;
}

export type FormatResult =
  | {
      status: "success";
      formatted: string;
      dialect: Dialect;
      options: ResolvedFormatOptions;
      warnings: string[];
    }
  | { status: "empty-input" }
  | { status: "too-large"; byteLength: number; maxBytes: number }
  | { status: "invalid-option"; message: string }
  | { status: "format-error"; message: string };