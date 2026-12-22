import { describe, expect, it } from "vitest";
import { parseTable } from "../engine/convert";
import { detectDelimiter, parseRecords } from "../engine/parse";
import { jsonToTable, tableToDelimited, tableToJson } from "../engine/serialize";

describe("parseRecords", () => {
  it("handles quoted delimiters, escaped quotes and embedded newlines", () => {
    const text = 'a,b\r\n"x, y","say ""hi"""\r\n"line1\nline2",z';
    expect(parseRecords(text, ",")).toEqual([
      ["a", "b"],
      ["x, y", 'say "hi"'],
      ["line1\nline2", "z"],
    ]);
  });

  it("keeps empty trailing fields and drops a final blank record", () => {
    expect(parseRecords("a,,\n1,2,\n", ",")).toEqual([
      ["a", "", ""],
      ["1", "2", ""],
    ]);
  });

  it("strips a UTF-8 BOM", () => {
    expect(parseRecords("\uFEFFname,city\nAnika,Amsterdam", ",")).toEqual([
      ["name", "city"],
      ["Anika", "Amsterdam"],
    ]);
  });
});

describe("detectDelimiter", () => {
  it("picks the most frequent delimiter outside quotes", () => {
    expect(detectDelimiter("a;b;c\n1;2;3")).toBe(";");
    expect(detectDelimiter("a\tb\tc")).toBe("\t");
    expect(detectDelimiter('"a,b,c,d",x\n1,2')).toBe(",");
  });
});

describe("parseTable", () => {
  it("uses the first row as header and makes duplicate names unique", () => {
    const { table, duplicates } = parseTable("id,id,name\n1,2,Anika");
    expect(table.header).toEqual(["id", "id_2", "name"]);
    expect(duplicates).toEqual(["id"]);
    expect(table.rows).toEqual([["1", "2", "Anika"]]);
  });

  it("pads ragged rows and counts them", () => {
    const { table } = parseTable("a,b,c\n1,2\n1,2,3,4");
    expect(table.raggedRows).toBe(2);
    expect(table.rows[0]).toEqual(["1", "2", "", ""]);
  });

  it("rejects empty input", () => {
    expect(() => parseTable("   ")).toThrow();
  });
});

describe("serialize", () => {
  it("round-trips CSV through JSON objects", () => {
    const { table } = parseTable('name,city\n"Anika, NL","Den Haag"');
    const json = tableToJson(table, { shape: "objects", pretty: false });
    expect(JSON.parse(json)).toEqual([{ name: "Anika, NL", city: "Den Haag" }]);
  });

  it("quotes only the fields that need it when writing CSV", () => {
    const csv = tableToDelimited(
      { header: ["a", "b"], rows: [['x"y', "plain"], [" padded ", "1,2"]], delimiter: ",", raggedRows: 0 },
      ",",
    );
    expect(csv).toBe('a,b\r\n"x""y",plain\r\n" padded ","1,2"');
  });

  it("builds a table from an array of objects with the union of keys", () => {
    const table = jsonToTable('[{"a":1,"b":"x"},{"b":"y","c":true}]');
    expect(table.header).toEqual(["a", "b", "c"]);
    expect(table.rows).toEqual([
      ["1", "x", ""],
      ["", "y", "true"],
    ]);
  });

  it("rejects JSON that is not an array", () => {
    expect(() => jsonToTable('{"a":1}')).toThrow(/array/);
  });
});
