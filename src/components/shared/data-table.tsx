import * as React from "react";
import { cn } from "cn";

export type DataTableDensity = "compact" | "comfortable";

export interface DataTableColumn<T> {
  /** Stable key; must be unique within the column set. */
  key: string;
  header: React.ReactNode;
  /** Right-aligns the cell and renders it in Geist Mono with tabular numerals. */
  numeric?: boolean;
  /** Returns the cell content for a row. */
  accessor: (row: T, rowIndex: number) => React.ReactNode;
  /** Extra classes merged into every cell (th and td) of this column. */
  className?: string;
}

export interface DataTableProps<T> {
  columns: ReadonlyArray<DataTableColumn<T>>;
  rows: readonly T[];
  /** Visually hidden table caption for screen readers. */
  caption?: string;
  density?: DataTableDensity;
  emptyMessage?: string;
  /** Extra classes for the scroll wrapper, e.g. "max-h-80". */
  wrapperClassName?: string;
  /** Extra classes for the table element itself, e.g. "font-mono". */
  className?: string;
}

const DENSITY_CELL: Record<DataTableDensity, string> = {
  compact: "px-2 py-1.5",
  comfortable: "px-3 py-2.5",
};

/**
 * Presentational data table — the one house table style. Server-safe (no
 * "use client"): it holds no state, so it renders anywhere. For an optional
 * density toggle, wrap it with `DataTableInteractive` (client) which owns the
 * toggle state.
 *
 * House rules: zebra-free rows with token borders, sticky header, a
 * horizontal-scroll wrapper for mobile, and Geist Mono tabular numerals
 * right-aligned on `numeric` columns.
 *
 * Adopted in: spreadsheet-converter preview.
 * Future adoption candidates: ip-range-lookup (battle-tested table) and
 * subnet-calculator (owned by the preset work this wave).
 */
export function DataTable<T>({
  columns,
  rows,
  caption,
  density = "compact",
  emptyMessage = "No data.",
  wrapperClassName,
  className,
}: DataTableProps<T>) {
  const cellDensity = DENSITY_CELL[density];
  const numericClass = "text-right font-mono tabular-nums";

  return (
    <div className={cn("w-full overflow-auto", wrapperClassName)}>
      <table
        className={cn("w-full border-collapse text-left text-xs", className)}
      >
        {caption ? <caption className="sr-only">{caption}</caption> : null}
        <thead>
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={cn(
                  "sticky top-0 border-b border-border bg-muted/95 px-2 py-1.5 text-left font-medium backdrop-blur supports-[backdrop-filter]:bg-muted/85",
                  column.numeric && numericClass,
                  column.className,
                )}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td
                colSpan={columns.length}
                className="px-2 py-6 text-center text-muted-foreground"
              >
                {emptyMessage}
              </td>
            </tr>
          ) : (
            rows.map((row, rowIndex) => (
              <tr
                key={rowIndex}
                className="border-b border-border/60 last:border-b-0"
              >
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={cn(
                      cellDensity,
                      column.numeric && numericClass,
                      column.className,
                    )}
                  >
                    {column.accessor(row, rowIndex)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
