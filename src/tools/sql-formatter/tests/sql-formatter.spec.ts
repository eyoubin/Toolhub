import { describe, expect, it } from "vitest";
import {
  DIALECTS,
  MAX_INPUT_BYTES,
  formatSql,
  type Dialect,
  type Indent,
  type KeywordCase,
} from "../engine";

const BASE = "select id, name from users where id = 1 order by name;";
const MIXED = "Select id, name From users Where id = 1 Order By name;";

describe("formatSql defaults and keyword case", () => {
  it("formats the base query with default sql/upper/2 options", async () => {
    const result = await formatSql(BASE);
    expect(result).toEqual({
      status: "success",
      formatted:
        "SELECT\n  id,\n  name\nFROM\n  users\nWHERE\n  id = 1\nORDER BY\n  name;",
      dialect: "sql",
      options: {
        dialect: "sql",
        keywordCase: "upper",
        indent: "2",
        linesBetweenQueries: 1,
      },
      warnings: [],
    });
  });

  it("lowercases keywords when keywordCase is lower", async () => {
    const result = await formatSql(MIXED, { keywordCase: "lower" });
    expect(result).toMatchObject({
      status: "success",
      formatted:
        "select\n  id,\n  name\nfrom\n  users\nwhere\n  id = 1\norder by\n  name;",
    });
  });

  it("keeps keyword case when keywordCase is preserve", async () => {
    const result = await formatSql(MIXED, { keywordCase: "preserve" });
    expect(result).toMatchObject({
      status: "success",
      formatted:
        "Select\n  id,\n  name\nFrom\n  users\nWhere\n  id = 1\nOrder By\n  name;",
    });
  });
});

describe("formatSql indentation", () => {
  it("uses four spaces for indent 4", async () => {
    const result = await formatSql(BASE, { indent: "4" });
    expect(result).toMatchObject({
      status: "success",
      formatted:
        "SELECT\n    id,\n    name\nFROM\n    users\nWHERE\n    id = 1\nORDER BY\n    name;",
      options: { indent: "4" },
    });
  });

  it("uses tab characters for indent tab", async () => {
    const result = await formatSql(BASE, { indent: "tab" });
    expect(result).toMatchObject({
      status: "success",
      formatted:
        "SELECT\n\tid,\n\tname\nFROM\n\tusers\nWHERE\n\tid = 1\nORDER BY\n\tname;",
      options: { indent: "tab" },
    });
  });
});

describe("formatSql statement shapes", () => {
  it("formats a join query", async () => {
    const result = await formatSql(
      "select u.id, o.total from users u join orders o on o.user_id = u.id where o.total > 100 order by o.total desc;",
    );
    expect(result).toMatchObject({
      status: "success",
      formatted:
        "SELECT\n  u.id,\n  o.total\nFROM\n  users u\n  JOIN orders o ON o.user_id = u.id\nWHERE\n  o.total > 100\nORDER BY\n  o.total DESC;",
    });
  });

  it("formats an insert statement", async () => {
    const result = await formatSql(
      "insert into users (id, name, email) values (1, 'Ada', 'ada@example.com');",
    );
    expect(result).toMatchObject({
      status: "success",
      formatted:
        "INSERT INTO\n  users (id, name, email)\nVALUES\n  (1, 'Ada', 'ada@example.com');",
    });
  });

  it("separates statements according to linesBetweenQueries", async () => {
    const one = await formatSql("select 1; select 2;", { linesBetweenQueries: 1 });
    expect(one).toMatchObject({
      status: "success",
      formatted: "SELECT\n  1;\n\nSELECT\n  2;",
    });

    const two = await formatSql("select 1; select 2;", { linesBetweenQueries: 2 });
    expect(two).toMatchObject({
      status: "success",
      formatted: "SELECT\n  1;\n\n\nSELECT\n  2;",
    });
  });

  it("formats postgres operators and casts", async () => {
    const result = await formatSql(
      "select data->>'name' from t where id = $1::int;",
      { dialect: "postgresql" },
    );
    expect(result).toMatchObject({
      status: "success",
      formatted: "SELECT\n  data ->> 'name'\nFROM\n  t\nWHERE\n  id = $1::int;",
      dialect: "postgresql",
    });
  });

  it("preserves SQL line comments", async () => {
    const result = await formatSql("-- comment\nselect id from users;");
    expect(result).toMatchObject({
      status: "success",
      formatted: "-- comment\nSELECT\n  id\nFROM\n  users;",
    });
  });
});

describe("formatSql limits and validation", () => {
  it("returns empty-input for empty or whitespace-only input", async () => {
    await expect(formatSql("")).resolves.toEqual({ status: "empty-input" });
    await expect(formatSql("  \n\t ")).resolves.toEqual({ status: "empty-input" });
  });

  it("returns too-large when input exceeds an overridden maxBytes", async () => {
    await expect(formatSql("select 1;", { maxBytes: 4 })).resolves.toEqual({
      status: "too-large",
      byteLength: 9,
      maxBytes: 4,
    });
  });

  it("returns too-large for input over 256 KB", async () => {
    const input = "select 1; " + "x".repeat(MAX_INPUT_BYTES);
    const result = await formatSql(input);
    expect(result.status).toBe("too-large");
    if (result.status === "too-large") {
      expect(result.maxBytes).toBe(MAX_INPUT_BYTES);
      expect(result.byteLength).toBeGreaterThan(MAX_INPUT_BYTES);
    }
  });

  it("rejects unknown dialects", async () => {
    const result = await formatSql("select 1;", { dialect: "oracle" as Dialect });
    expect(result.status).toBe("invalid-option");
    if (result.status === "invalid-option") {
      expect(result.message).toContain("oracle");
    }
  });

  it("rejects unknown keyword case values", async () => {
    const result = await formatSql("select 1;", {
      keywordCase: "UPPER" as KeywordCase,
    });
    expect(result.status).toBe("invalid-option");
    if (result.status === "invalid-option") {
      expect(result.message).toContain("keyword case");
    }
  });

  it("rejects unknown indent values", async () => {
    const result = await formatSql("select 1;", { indent: "8" as Indent });
    expect(result.status).toBe("invalid-option");
    if (result.status === "invalid-option") {
      expect(result.message).toContain("indent");
    }
  });

  it("lists eight verified dialect ids", () => {
    expect(DIALECTS.map((entry) => entry.id)).toEqual([
      "sql",
      "postgresql",
      "mysql",
      "sqlite",
      "transactsql",
      "plsql",
      "bigquery",
      "snowflake",
    ]);
  });

  it("returns format-error when the library throws", async () => {
    const result = await formatSql("select 'unterminated");
    expect(result.status).toBe("format-error");
    if (result.status === "format-error") {
      expect(result.message).toContain("Parse error");
    }
  });
});