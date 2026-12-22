import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import {
  MAX_DATA_ROWS,
  MAX_FILE_BYTES,
  capDataRows,
  checkFileSize,
} from "../engine/caps";
import { convertGrid } from "../engine/convert";
import { dateToString, loadWorkbook } from "../engine/read";
import { gridToTable, tableToCsv, tableToJson } from "../engine/table";

type SheetRows = unknown[][];

function toArrayBuffer(data: Uint8Array | ArrayBuffer): ArrayBuffer {
  if (data instanceof ArrayBuffer) return data;
  return data.buffer.slice(
    data.byteOffset,
    data.byteOffset + data.byteLength,
  ) as ArrayBuffer;
}

function workbookBytes(...sheets: { name: string; rows: SheetRows }[]): ArrayBuffer {
  const wb = XLSX.utils.book_new();
  for (const { name, rows } of sheets) {
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), name);
  }
  return toArrayBuffer(XLSX.write(wb, { type: "array", bookType: "xlsx" }));
}

describe("checkFileSize", () => {
  it("accepts files at or under the 10 MB in-browser cap", () => {
    expect(checkFileSize(0)).toBeNull();
    expect(checkFileSize(1)).toBeNull();
    expect(checkFileSize(MAX_FILE_BYTES)).toBeNull();
  });

  it("rejects files over the cap with a size-aware message", () => {
    const error = checkFileSize(MAX_FILE_BYTES + 1);
    expect(error).toMatch(/10 MB/);
    expect(error).toMatch(/10\.0 MB/);
    expect(checkFileSize(25 * 1024 * 1024)).toMatch(/25\.0 MB/);
  });

  it("rejects unusable sizes", () => {
    expect(checkFileSize(Number.NaN)).toMatch(/file size/);
    expect(checkFileSize(-5)).toMatch(/file size/);
  });
});

describe("capDataRows", () => {
  it("truncates rows beyond the cap and reports it", () => {
    const rows = Array.from({ length: 5 }, (_, i) => [String(i)]);
    const capped = capDataRows(["id"], rows, 3);
    expect(capped.rows).toHaveLength(3);
    expect(capped.truncated).toBe(true);
  });

  it("leaves rows within the cap untouched", () => {
    const capped = capDataRows(["id"], [["1"], ["2"]], MAX_DATA_ROWS);
    expect(capped.rows).toEqual([["1"], ["2"]]);
    expect(capped.truncated).toBe(false);
  });
});

describe("gridToTable", () => {
  it("uses the first row as header and renames duplicates", () => {
    const { table, duplicates } = gridToTable([
      ["id", "id", "name"],
      ["1", "2", "Anika"],
    ]);
    expect(table.header).toEqual(["id", "id_2", "name"]);
    expect(duplicates).toEqual(["id"]);
    expect(table.rows).toEqual([["1", "2", "Anika"]]);
  });

  it("keeps the first row as data and pads short rows when header is off", () => {
    const { table, duplicates } = gridToTable(
      [
        ["a", "b"],
        ["1", "2"],
      ],
      { header: false },
    );
    expect(table.header).toEqual(["column_1", "column_2"]);
    expect(table.rows).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
    expect(duplicates).toEqual([]);
  });

  it("fills missing trailing cells with empty strings", () => {
    const { table } = gridToTable([["a", "b", "c"], ["1", "2"]]);
    expect(table.rows[0]).toEqual(["1", "2", ""]);
  });
});

describe("tableToCsv", () => {
  it("quotes only fields containing commas, quotes, newlines, or padding", () => {
    const csv = tableToCsv({
      header: ["a", "b"],
      rows: [
        ['x"y', "plain"],
        [" padded ", "1,2"],
        ["line1\nline2", "tail"],
      ],
    });
    expect(csv).toBe(
      'a,b\r\n"x""y",plain\r\n" padded ","1,2"\r\n"line1\nline2",tail',
    );
  });

  it("joins records with CRLF", () => {
    const csv = tableToCsv({ header: ["h"], rows: [["1"], ["2"]] });
    expect(csv).toBe("h\r\n1\r\n2");
  });
});

describe("tableToJson", () => {
  it("emits an array of objects with string values", () => {
    const json = tableToJson({ header: ["id", "name"], rows: [["1", "Dune"]] });
    expect(JSON.parse(json)).toEqual([{ id: "1", name: "Dune" }]);
    expect(json).toContain('"id": "1"');
  });
});

describe("convertGrid", () => {
  it("reports empty sheets with a clear error", () => {
    const result = convertGrid([], { format: "csv" });
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/empty/i);
  });

  it("caps serialized rows and marks the truncation honestly", () => {
    const grid = [
      ["n"],
      ["1"],
      ["2"],
      ["3"],
      ["4"],
    ];
    const result = convertGrid(grid, { format: "csv", maxRows: 2 });
    expect(result.ok).toBe(true);
    expect(result.rowCount).toBe(2);
    expect(result.truncated).toBe(true);
    expect(result.output).toBe("n\r\n1\r\n2");
  });
});

describe("loadWorkbook", () => {
  it("lists every sheet by name", async () => {
    const handle = await loadWorkbook(
      workbookBytes(
        { name: "Prices", rows: [["product"], ["notebook"]] },
        { name: "Notes", rows: [["todo"], ["ship"]] },
      ),
    );
    expect(handle.sheetNames).toEqual(["Prices", "Notes"]);
  });

  it("converts the selected second sheet", async () => {
    const handle = await loadWorkbook(
      workbookBytes(
        { name: "First", rows: [["a"], ["1"]] },
        { name: "Second", rows: [["b"], ["2"]] },
      ),
    );
    const result = convertGrid(handle.sheetGrid("Second"), {
      format: "json",
    });
    expect(JSON.parse(result.output)).toEqual([{ b: "2" }]);
  });

  it("serializes cells containing commas, quotes, and newlines with RFC 4180 quoting", async () => {
    const handle = await loadWorkbook(
      workbookBytes({
        name: "Sheet1",
        rows: [
          ["name", "note"],
          ['say "hi"', "a,b"],
          ["line1\nline2", "ok"],
        ],
      }),
    );
    const result = convertGrid(handle.sheetGrid("Sheet1"), {
      format: "csv",
    });
    expect(result.output).toBe(
      'name,note\r\n"say ""hi""","a,b"\r\n"line1\nline2",ok',
    );
  });

  it("round-trips JSON output as strings keyed by unique headers", async () => {
    const handle = await loadWorkbook(
      workbookBytes({
        name: "Sheet1",
        rows: [
          ["id", "id", "name"],
          ["1", "2", "Anika"],
        ],
      }),
    );
    const result = convertGrid(handle.sheetGrid("Sheet1"), {
      format: "json",
    });
    expect(JSON.parse(result.output)).toEqual([{ id: "1", id_2: "2", name: "Anika" }]);
    expect(result.duplicates).toEqual(["id"]);
  });

  it("keeps the first row as data when the header toggle is off", async () => {
    const handle = await loadWorkbook(
      workbookBytes({
        name: "Sheet1",
        rows: [
          ["a", "b"],
          ["1", "2"],
        ],
      }),
    );
    const result = convertGrid(handle.sheetGrid("Sheet1"), {
      format: "csv",
      hasHeader: false,
    });
    expect(result.output).toBe("column_1,column_2\r\na,b\r\n1,2");
  });

  it("emits empty strings for the unmerged parts of merged ranges", async () => {
    const rows: unknown[][] = [
      ["merged", "x"],
      ["filler", "y"],
    ];
    const sheet = XLSX.utils.aoa_to_sheet(rows);
    sheet["!merges"] = [{ s: { r: 0, c: 0 }, e: { r: 1, c: 0 } }];
    delete sheet["A2"];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, sheet, "Merged");
    const handle = await loadWorkbook(
      toArrayBuffer(XLSX.write(wb, { type: "array", bookType: "xlsx" })),
    );
    const grid = handle.sheetGrid("Merged");
    expect(grid).toEqual([
      ["merged", "x"],
      ["", "y"],
    ]);
  });

  it("reports empty sheets through the conversion error", async () => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([]), "Blank");
    const handle = await loadWorkbook(
      toArrayBuffer(XLSX.write(wb, { type: "array", bookType: "xlsx" })),
    );
    const result = convertGrid(handle.sheetGrid("Blank"), { format: "csv" });
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/empty/i);
  });

  it("serializes date cells as ISO dates and date-times", async () => {
    const rows: unknown[][] = [
      ["day", "stamp"],
      [new Date(2026, 2, 5), new Date(2026, 2, 5, 14, 30, 0)],
    ];
    const sheet = XLSX.utils.aoa_to_sheet(rows, { cellDates: true });
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, sheet, "Dates");
    const handle = await loadWorkbook(
      toArrayBuffer(XLSX.write(wb, { type: "array", bookType: "xlsx" })),
    );
    const grid = handle.sheetGrid("Dates");
    expect(grid[1]).toEqual(["2026-03-05", "2026-03-05T14:30:00"]);
  });

  it("matches the guide example output exactly", async () => {
    const handle = await loadWorkbook(
      workbookBytes({
        name: "Prices",
        rows: [
          ["Product", "Qty"],
          ["Notebook", 3],
          ["Pen, blue", 12],
        ],
      }),
    );
    const csv = convertGrid(handle.sheetGrid("Prices"), { format: "csv" });
    expect(csv.output).toBe('Product,Qty\r\nNotebook,3\r\n"Pen, blue",12');
    const json = convertGrid(handle.sheetGrid("Prices"), { format: "json" });
    expect(JSON.parse(json.output)).toEqual([
      { Product: "Notebook", Qty: "3" },
      { Product: "Pen, blue", Qty: "12" },
    ]);
  });
});

describe("dateToString", () => {
  it("formats date-only values without a time part", () => {
    expect(dateToString(new Date(2026, 10, 18))).toBe("2026-11-18");
  });

  it("appends the time only when the cell carries one", () => {
    expect(dateToString(new Date(2026, 10, 18, 9, 5, 3))).toBe(
      "2026-11-18T09:05:03",
    );
    expect(dateToString(new Date(2026, 10, 18, 0, 0, 0, 250))).toBe(
      "2026-11-18",
    );
    expect(dateToString(new Date(2026, 10, 18, 0, 0, 0, 750))).toBe(
      "2026-11-18T00:00:01",
    );
  });
});
