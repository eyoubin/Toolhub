/** Hard operating limits for in-browser workbook conversion. */

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_DATA_ROWS = 200_000;

/** Returns an error message when the file exceeds the in-browser limit, else null. */
export function checkFileSize(size: number): string | null {
  if (!Number.isFinite(size) || size < 0) {
    return "Could not determine the file size.";
  }
  if (size > MAX_FILE_BYTES) {
    const megabytes = (size / (1024 * 1024)).toFixed(1);
    return `File is ${megabytes} MB — in-browser conversion is capped at 10 MB. Split the workbook or export a single sheet to stay under the limit.`;
  }
  return null;
}

export interface CappedGrid {
  header: string[];
  rows: string[][];
  truncated: boolean;
}

/** Applies the serialized-row cap to the data rows, reporting honest truncation. */
export function capDataRows(
  header: string[],
  rows: string[][],
  maxRows: number = MAX_DATA_ROWS,
): CappedGrid {
  const truncated = rows.length > maxRows;
  return {
    header,
    rows: truncated ? rows.slice(0, maxRows) : rows,
    truncated,
  };
}
