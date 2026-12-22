// @vitest-environment jsdom

import { describe, expect, it } from "vitest";
import {
  MAX_HTML_BYTES,
  escapeCsvField,
  extractTables,
  formatTable,
  tableToCsv,
  tableToJson,
  tableToMarkdown,
  uniqueHeaderNames,
  type ExtractedTable,
} from "../engine";

const SIMPLE_TABLE =
  "<table>" +
  "<tr><th>Name</th><th>Score</th></tr>" +
  "<tr><td>Ada</td><td>98</td></tr>" +
  "<tr><td>Grace</td><td>95</td></tr>" +
  "</table>";

function extractSingle(html: string, options = {}): ExtractedTable {
  const result = extractTables(html, options);
  expect(result.status).toBe("success");
  if (result.status !== "success") throw new Error("expected success");
  expect(result.tables).toHaveLength(1);
  return result.tables[0] as ExtractedTable;
}

describe("extractTables states", () => {
  it("returns empty-input for blank input", () => {
    expect(extractTables("")).toEqual({
      status: "empty-input",
      message: "Paste or open an HTML document to extract tables.",
    });
    expect(extractTables("   \n\t ").status).toBe("empty-input");
  });

  it("returns no-tables when no table element exists", () => {
    const result = extractTables(
      "<html><body><p>No table here</p><div class=\"table\">grid</div></body></html>",
    );
    expect(result.status).toBe("no-tables");
    if (result.status !== "no-tables") throw new Error("expected no-tables");
    expect(result.message).toBe("No <table> elements were found in the HTML.");
    expect(result.warnings).toEqual([]);
  });

  it("never returns an empty success when there is no table", () => {
    const result = extractTables("<div>hello</div>");
    expect(result.status).not.toBe("success");
  });

  it("returns too-large when the byte length exceeds an overridden maxBytes", () => {
    const html = "<table><tr><td>x</td></tr></table>";
    const result = extractTables(html, { maxBytes: 10 });
    expect(result.status).toBe("too-large");
    if (result.status !== "too-large") throw new Error("expected too-large");
    expect(result.maxBytes).toBe(10);
    expect(result.byteLength).toBeGreaterThan(10);
    expect(result.message).toContain("exceeds the 10-byte limit");
  });

  it("returns too-large for a string larger than 2 MB", () => {
    const html = "<table><tr><td>" + "a".repeat(MAX_HTML_BYTES) + "</td></tr></table>";
    const result = extractTables(html);
    expect(result.status).toBe("too-large");
    if (result.status !== "too-large") throw new Error("expected too-large");
    expect(result.maxBytes).toBe(MAX_HTML_BYTES);
    expect(result.byteLength).toBeGreaterThan(MAX_HTML_BYTES);
  });

  it("parses without executing scripts in the document", () => {
    const result = extractTables(
      '<script>throw new Error("must not run")</script>' + SIMPLE_TABLE,
    );
    expect(result.status).toBe("success");
    if (result.status !== "success") throw new Error("expected success");
    expect(result.tables).toHaveLength(1);
  });
});

describe("extractTables structure", () => {
  it("extracts a simple table with the guide example output", () => {
    const table = extractSingle(SIMPLE_TABLE);
    expect(table.index).toBe(1);
    expect(table.rows).toEqual([
      ["Name", "Score"],
      ["Ada", "98"],
      ["Grace", "95"],
    ]);
    expect(table.rowCount).toBe(3);
    expect(table.columnCount).toBe(2);
    expect(table.keptRows).toBe(3);
    expect(table.keptColumns).toBe(2);
    expect(table.truncatedRows).toBe(false);
    expect(table.truncatedColumns).toBe(false);

    const guideHtml =
      "<table><tr><th>Name</th><th>Score</th></tr><tr><td>Ada</td><td>98</td></tr></table>";
    const guideTable = extractSingle(guideHtml);
    expect(formatTable(guideTable, "csv", { firstRowIsHeader: true })).toBe(
      "Name,Score\r\nAda,98",
    );
  });

  it("extracts multiple top-level tables in document order", () => {
    const html =
      "<table><tr><td>One</td></tr></table>" +
      "<div>between</div>" +
      "<table><tr><th>A</th><th>B</th></tr><tr><td>1</td><td>2</td></tr></table>";
    const result = extractTables(html);
    expect(result.status).toBe("success");
    if (result.status !== "success") throw new Error("expected success");
    expect(result.tables).toHaveLength(2);
    expect(result.tables[0]?.index).toBe(1);
    expect(result.tables[0]?.rows).toEqual([["One"]]);
    expect(result.tables[1]?.index).toBe(2);
    expect(result.tables[1]?.rows).toEqual([
      ["A", "B"],
      ["1", "2"],
    ]);
    expect(result.warnings).toEqual([]);
  });

  it("does not double-count nested tables and warns about them", () => {
    const html =
      "<table>" +
      "<tr><th>Outer</th><th>Inner</th></tr>" +
      "<tr><td>A</td><td><table><tr><td>X</td><td>Y</td></tr></table></td></tr>" +
      "</table>";
    const result = extractTables(html);
    expect(result.status).toBe("success");
    if (result.status !== "success") throw new Error("expected success");
    expect(result.tables).toHaveLength(1);
    expect(result.tables[0]?.rows).toEqual([
      ["Outer", "Inner"],
      ["A", "XY"],
    ]);
    expect(result.warnings).toContain(
      "1 nested table found inside other tables; nested tables are not listed separately.",
    );
  });

  it("expands colspan and rowspan into a rectangular grid", () => {
    const html =
      "<table>" +
      "<tr><th>Region</th><th>Q1</th><th>Q2</th></tr>" +
      '<tr><td rowspan="2">North</td><td>10</td><td>20</td></tr>' +
      "<tr><td>30</td><td>40</td></tr>" +
      '<tr><td colspan="2">Total</td><td>100</td></tr>' +
      "</table>";
    const table = extractSingle(html);
    expect(table.rows).toEqual([
      ["Region", "Q1", "Q2"],
      ["North", "10", "20"],
      ["", "30", "40"],
      ["Total", "", "100"],
    ]);
    expect(table.rowCount).toBe(4);
    expect(table.columnCount).toBe(3);
    expect(table.warnings).toContain(
      "Table 1: colspan/rowspan spans were expanded into the grid with empty continuation cells.",
    );
    expect(table.warnings.join(" ")).not.toContain("padded");
  });

  it("caps absurd span values and out-of-range rowspans with a warning", () => {
    const html =
      '<table><tr><td colspan="5000">Wide</td></tr><tr><td rowspan="99">Last</td></tr></table>';
    const table = extractSingle(html, { maxColumns: 3, maxRows: 10 });
    expect(table.rows[0]).toEqual(["Wide", "", ""]);
    expect(table.columnCount).toBe(1000);
    expect(table.keptColumns).toBe(3);
    expect(table.truncatedColumns).toBe(true);
    expect(table.warnings).toContain(
      "Table 1: oversized or out-of-range span values were capped at 1000 or the table edge.",
    );
  });

  it("decodes entities, collapses whitespace, treats br as a space, and keeps script/style text inert", () => {
    const html =
      "<table>" +
      "<tr><th>  Name &amp; Role  </th><th>Note</th></tr>" +
      "<tr><td>  A   &lt;B&gt;\n   C  </td><td>Line 1<br>Line 2</td></tr>" +
      "<tr><td><style>.x{color:red}</style> Text</td><td><script>var x = 1;</script> Safe</td></tr>" +
      "</table>";
    const table = extractSingle(html);
    expect(table.rows).toEqual([
      ["Name & Role", "Note"],
      ["A <B> C", "Line 1 Line 2"],
      [".x{color:red} Text", "var x = 1; Safe"],
    ]);
  });

  it("pads short rows and widens the grid for extra cells with warnings", () => {
    const html =
      "<table>" +
      "<tr><th>A</th><th>B</th><th>C</th></tr>" +
      "<tr><td>1</td></tr>" +
      "<tr><td>2</td><td>3</td><td>4</td><td>5</td></tr>" +
      "</table>";
    const table = extractSingle(html);
    expect(table.rows).toEqual([
      ["A", "B", "C", ""],
      ["1", "", "", ""],
      ["2", "3", "4", "5"],
    ]);
    expect(table.rowCount).toBe(3);
    expect(table.columnCount).toBe(4);
    expect(table.warnings).toContain(
      "Table 1: 2 short rows padded to 4 columns.",
    );
    expect(table.warnings).toContain(
      "Table 1: 1 row had extra cells beyond the first row; grid widened from 3 to 4 columns.",
    );
  });

  it("reports an empty table element without claiming there are no tables", () => {
    const result = extractTables("<table></table>");
    expect(result.status).toBe("success");
    if (result.status !== "success") throw new Error("expected success");
    const table = result.tables[0] as ExtractedTable;
    expect(table.rows).toEqual([]);
    expect(table.rowCount).toBe(0);
    expect(table.columnCount).toBe(0);
    expect(table.warnings).toContain("Table 1: table has no rows.");
  });

  it("truncates rows with explicit true and kept totals", () => {
    const html =
      "<table>" +
      "<tr><td>r1</td></tr><tr><td>r2</td></tr><tr><td>r3</td></tr><tr><td>r4</td></tr>" +
      "</table>";
    const result = extractTables(html, { maxRows: 2 });
    expect(result.status).toBe("success");
    if (result.status !== "success") throw new Error("expected success");
    const table = result.tables[0] as ExtractedTable;
    expect(table.rows).toEqual([["r1"], ["r2"]]);
    expect(table.rowCount).toBe(4);
    expect(table.keptRows).toBe(2);
    expect(table.truncatedRows).toBe(true);
    expect(table.truncatedColumns).toBe(false);
    expect(table.warnings).toContain(
      "Table 1: row cap reached; kept 2 of 4 rows (2 omitted, limit 2).",
    );
    expect(result.warnings).toContain(
      "Table 1 was truncated: kept 2 of 4 rows and 1 of 1 columns.",
    );
  });

  it("truncates columns with explicit true and kept totals", () => {
    const html =
      "<table>" +
      "<tr><td>c1</td><td>c2</td><td>c3</td><td>c4</td></tr>" +
      "<tr><td>v1</td><td>v2</td><td>v3</td><td>v4</td></tr>" +
      "</table>";
    const table = extractSingle(html, { maxColumns: 2 });
    expect(table.rows).toEqual([
      ["c1", "c2"],
      ["v1", "v2"],
    ]);
    expect(table.columnCount).toBe(4);
    expect(table.keptColumns).toBe(2);
    expect(table.truncatedColumns).toBe(true);
    expect(table.warnings).toContain(
      "Table 1: column cap reached; kept 2 of 4 columns (2 omitted, limit 2).",
    );
  });

  it("enforces the total-cell cap across rows and columns", () => {
    const html =
      "<table>" +
      "<tr><td>a1</td><td>a2</td><td>a3</td></tr>" +
      "<tr><td>b1</td><td>b2</td><td>b3</td></tr>" +
      "<tr><td>c1</td><td>c2</td><td>c3</td></tr>" +
      "</table>";
    const result = extractTables(html, { maxCells: 4, maxRows: 10, maxColumns: 10 });
    expect(result.status).toBe("success");
    if (result.status !== "success") throw new Error("expected success");
    const table = result.tables[0] as ExtractedTable;
    expect(table.rows).toEqual([["a1", "a2", "a3"]]);
    expect(table.keptRows).toBe(1);
    expect(table.keptColumns).toBe(3);
    expect(table.truncatedRows).toBe(true);
    expect(table.warnings).toContain(
      "Table 1: total-cell cap reached; kept 3 of 9 cells (limit 4).",
    );
  });
});

describe("formatTable", () => {
  it("formats CSV, Markdown, and JSON with firstRowIsHeader on", () => {
    const table = extractSingle(SIMPLE_TABLE);

    expect(formatTable(table, "csv", { firstRowIsHeader: true })).toBe(
      "Name,Score\r\nAda,98\r\nGrace,95",
    );
    expect(formatTable(table, "markdown", { firstRowIsHeader: true })).toBe(
      "| Name | Score |\n| --- | --- |\n| Ada | 98 |\n| Grace | 95 |",
    );
    expect(formatTable(table, "json", { firstRowIsHeader: true })).toBe(
      '[\n  {\n    "Name": "Ada",\n    "Score": "98"\n  },\n  {\n    "Name": "Grace",\n    "Score": "95"\n  }\n]',
    );
  });

  it("formats CSV, Markdown, and JSON with firstRowIsHeader off", () => {
    const table = extractSingle(
      "<table><tr><td>Ada</td><td>98</td></tr></table>",
    );

    expect(formatTable(table, "csv", { firstRowIsHeader: false })).toBe(
      "Ada,98",
    );
    expect(formatTable(table, "markdown", { firstRowIsHeader: false })).toBe(
      "| Column 1 | Column 2 |\n| --- | --- |\n| Ada | 98 |",
    );
    expect(formatTable(table, "json", { firstRowIsHeader: false })).toBe(
      '[\n  [\n    "Ada",\n    "98"\n  ]\n]',
    );
  });

  it("quotes CSV fields containing commas, quotes, CR, or LF", () => {
    expect(escapeCsvField("plain")).toBe("plain");
    expect(escapeCsvField("a,b")).toBe('"a,b"');
    expect(escapeCsvField('He said "hi"')).toBe('"He said ""hi"""');
    expect(escapeCsvField("line1\nline2")).toBe('"line1\nline2"');
    expect(escapeCsvField("line1\rline2")).toBe('"line1\rline2"');
    expect(
      tableToCsv([
        ["a,b", 'He said "hi"', "line1\nline2"],
        ["plain", "", "x"],
      ]),
    ).toBe('"a,b","He said ""hi""","line1\nline2"\r\nplain,,x');
  });

  it("escapes pipes and newlines in Markdown cells", () => {
    expect(
      tableToMarkdown(
        [
          ["A|B", "C\nD"],
          ["x|y", "line1\r\nline2"],
        ],
        true,
      ),
    ).toBe(
      "| A\\|B | C<br>D |\n| --- | --- |\n| x\\|y | line1<br>line2 |",
    );
  });

  it("disambiguates empty and duplicate JSON header names", () => {
    const html =
      "<table>" +
      "<tr><th>Name</th><th></th><th>Name</th><th>Name</th></tr>" +
      "<tr><td>Ada</td><td>x</td><td>y</td><td>z</td></tr>" +
      "</table>";
    const table = extractSingle(html);
    expect(formatTable(table, "json", { firstRowIsHeader: true })).toBe(
      '[\n  {\n    "Name": "Ada",\n    "column_2": "x",\n    "Name_2": "y",\n    "Name_3": "z"\n  }\n]',
    );
  });

  it("assigns column_N keys to extra cells beyond the headers", () => {
    expect(tableToJson([["A"], ["1", "2", "3"]], true)).toBe(
      '[\n  {\n    "A": "1",\n    "column_2": "2",\n    "column_3": "3"\n  }\n]',
    );
  });

  it("exports uniqueHeaderNames and normalizes ragged rows", () => {
    expect(uniqueHeaderNames(["", "Name", "Name", "Name_2", "Name"])).toEqual([
      "column_1",
      "Name",
      "Name_2",
      "Name_2_2",
      "Name_3",
    ]);
    expect(tableToCsv([["a"], ["b", "c"]])).toBe("a,\r\nb,c");
  });
});