import { describe, expect, it } from "vitest";
import {
  MAX_TABLE_ROWS,
  capRows,
  computeLogStats,
  detectLogFormat,
  normalizeLevel,
  parseLogLine,
  parseLogLines,
  parseTimestamp,
  rowsToCsv,
  type LogRow,
} from "../engine/parse";

const JSON_LINE =
  '{"level":"info","msg":"Server started","time":"2026-01-02T03:04:05Z"}';

const COMBINED_LINE =
  '127.0.0.1 - - [10/Oct/2000:13:55:36 -0700] "GET /apache_pb.gif HTTP/1.0" 200 2326 "http://www.example.com/start.html" "Mozilla/4.08 [en] (Win98; I ;Nav)"';

const SYSLOG_LINE =
  "Oct 11 22:14:15 myhost sshd[12345]: Failed password for root from 10.0.0.1 port 22 ssh2";

function combinedWithStatus(status: number): string {
  return `10.0.0.1 - - [10/Oct/2000:13:55:36 -0700] "GET /health HTTP/1.1" ${status} 123 "-" "test-agent"`;
}

describe("parseLogLines JSON", () => {
  it("parses level, message, timestamp, and raw from a JSON log line", () => {
    expect(parseLogLines(JSON_LINE)).toEqual([
      {
        timestamp: "2026-01-02T03:04:05Z",
        level: "info",
        message: "Server started",
        raw: JSON_LINE,
        format: "json",
      },
    ]);
  });

  it("accepts common key variants and numeric levels", () => {
    const row = parseLogLine('{"severity":30,"message":"ready","@timestamp":"2026-02-03"}');
    expect(row.format).toBe("json");
    expect(row.level).toBe("info");
    expect(row.message).toBe("ready");
    expect(row.timestamp).toBe("2026-02-03");
  });

  it("does not treat a JSON object without log keys as a JSON log", () => {
    const raw = '{"name":"Anika","city":"Amsterdam"}';
    expect(parseLogLine(raw)).toEqual({ message: raw, raw, format: "generic" });
  });
});

describe("parseLogLines combined", () => {
  it("parses a real nginx/apache combined line", () => {
    expect(parseLogLine(COMBINED_LINE)).toEqual({
      timestamp: "10/Oct/2000:13:55:36 -0700",
      ip: "127.0.0.1",
      method: "GET",
      path: "/apache_pb.gif",
      status: 200,
      bytes: 2326,
      message: "GET /apache_pb.gif HTTP/1.0",
      raw: COMBINED_LINE,
      format: "combined",
    });
  });

  it("treats a dash byte count as missing", () => {
    const raw =
      '10.0.0.2 - - [10/Oct/2000:13:55:36 -0700] "POST /submit HTTP/1.1" 204 - "-" "curl/8.0"';
    const row = parseLogLine(raw);
    expect(row.format).toBe("combined");
    expect(row.bytes).toBeUndefined();
    expect(row.status).toBe(204);
  });
});

describe("parseLogLines syslog", () => {
  it("parses a syslog line with host, app, and pid", () => {
    expect(parseLogLine(SYSLOG_LINE)).toEqual({
      timestamp: "Oct 11 22:14:15",
      message: "Failed password for root from 10.0.0.1 port 22 ssh2",
      raw: SYSLOG_LINE,
      format: "syslog",
    });
  });

  it("detects a level prefix in the syslog message without stripping it", () => {
    const raw = "Oct  5 09:02:11 web01 app[42]: ERROR disk is full";
    const row = parseLogLine(raw);
    expect(row.format).toBe("syslog");
    expect(row.timestamp).toBe("Oct 05 09:02:11");
    expect(row.level).toBe("error");
    expect(row.message).toBe("ERROR disk is full");
  });
});

describe("generic fallback", () => {
  it("keeps invalid lines as generic rows with the raw message", () => {
    const raw = "this is not a known log line";
    expect(parseLogLine(raw)).toEqual({ message: raw, raw, format: "generic" });

    const brokenJson = '{"level":';
    expect(parseLogLine(brokenJson)).toEqual({
      message: brokenJson,
      raw: brokenJson,
      format: "generic",
    });
  });

  it("extracts a leading level and keeps the rest as the message", () => {
    expect(parseLogLine("WARN disk almost full")).toEqual({
      level: "warn",
      message: "disk almost full",
      raw: "WARN disk almost full",
      format: "generic",
    });
    expect(parseLogLine("[ERROR]: connection refused").level).toBe("error");
    expect(parseLogLine("INFO - worker 3 started").message).toBe("worker 3 started");
  });

  it("honors a forced format and falls back to generic on a mismatch", () => {
    expect(parseLogLine(COMBINED_LINE, "json").format).toBe("generic");
    expect(parseLogLine(JSON_LINE, "combined").format).toBe("generic");
    expect(parseLogLine(JSON_LINE, "json").format).toBe("json");
  });
});

describe("batch parsing and stats", () => {
  it("keeps line order, skips empty lines, and counts a mixed batch", () => {
    const text = [
      JSON_LINE,
      "",
      COMBINED_LINE,
      "   ",
      SYSLOG_LINE,
      "WARN disk almost full",
      "plain garbage",
    ].join("\n");

    const rows = parseLogLines(text);
    expect(rows.map((row) => row.format)).toEqual([
      "json",
      "combined",
      "syslog",
      "generic",
      "generic",
    ]);
    expect(rows[3]?.message).toBe("disk almost full");
    expect(rows[4]?.raw).toBe("plain garbage");

    const stats = computeLogStats(rows);
    expect(stats.total).toBe(5);
    expect(stats.formats).toEqual({ json: 1, combined: 1, syslog: 1, generic: 2 });
    expect(stats.levels).toEqual({ debug: 0, info: 1, warn: 1, error: 0, fatal: 0 });
  });

  it("returns empty rows and zeroed stats for empty input", () => {
    expect(parseLogLines("")).toEqual([]);
    expect(parseLogLines("  \n\r\n\t\n")).toEqual([]);

    expect(computeLogStats([])).toEqual({
      total: 0,
      formats: { json: 0, combined: 0, syslog: 0, generic: 0 },
      levels: { debug: 0, info: 0, warn: 0, error: 0, fatal: 0 },
      statusClasses: { "2xx": 0, "3xx": 0, "4xx": 0, "5xx": 0 },
      timeRange: null,
    });
  });

  it("counts HTTP status classes and ignores 1xx", () => {
    const rows = [200, 201, 301, 404, 500, 503, 100].map((status) =>
      parseLogLine(combinedWithStatus(status)),
    );
    const stats = computeLogStats(rows);
    expect(stats.statusClasses).toEqual({
      "2xx": 2,
      "3xx": 1,
      "4xx": 1,
      "5xx": 2,
    });
  });

  it("computes a time range from ISO and CLF timestamps only", () => {
    const rows = parseLogLines(
      [
        JSON_LINE,
        '{"level":"warn","msg":"later","time":"2026-01-02T03:04:05Z"}',
        '{"level":"warn","msg":"offset","time":"2026-01-01T00:00:00+02:00"}',
        COMBINED_LINE,
        '{"level":"info","msg":"bad time","time":"not a date"}',
      ].join("\n"),
    );

    const stats = computeLogStats(rows);
    expect(stats.timeRange).toEqual({
      start: "2000-10-10T20:55:36.000Z",
      end: "2026-01-02T03:04:05.000Z",
    });
    expect(rows[4]?.timestamp).toBe("not a date");
  });
});

describe("helpers", () => {
  it("normalizes level names and numbers", () => {
    expect(normalizeLevel("WARNING")).toBe("warn");
    expect(normalizeLevel("crit")).toBe("fatal");
    expect(normalizeLevel("err")).toBe("error");
    expect(normalizeLevel("trace")).toBe("debug");
    expect(normalizeLevel(50)).toBe("error");
    expect(normalizeLevel("30")).toBe("info");
    expect(normalizeLevel("verbose")).toBeUndefined();
    expect(normalizeLevel(undefined)).toBeUndefined();
  });

  it("parses only ISO and CLF timestamps", () => {
    expect(parseTimestamp("2026-01-02T03:04:05Z")).toBe(
      Date.parse("2026-01-02T03:04:05Z"),
    );
    expect(parseTimestamp("10/Oct/2000:13:55:36 -0700")).toBe(
      Date.parse("2000-10-10T20:55:36Z"),
    );
    expect(parseTimestamp("2026-02-30T00:00:00Z")).toBeUndefined();
    expect(parseTimestamp("Oct 11 22:14:15")).toBeUndefined();
    expect(parseTimestamp("yesterday")).toBeUndefined();
  });

  it("detects formats per line", () => {
    expect(detectLogFormat(JSON_LINE)).toBe("json");
    expect(detectLogFormat(COMBINED_LINE)).toBe("combined");
    expect(detectLogFormat(SYSLOG_LINE)).toBe("syslog");
    expect(detectLogFormat("random text")).toBe("generic");
  });
});

describe("CSV export", () => {
  it("writes stable columns and RFC-4180 quoting", () => {
    const row: LogRow = {
      format: "json",
      timestamp: "2026-01-01T00:00:00Z",
      level: "error",
      ip: "127.0.0.1",
      method: "GET",
      path: "/a,b",
      status: 500,
      bytes: 12,
      message: 'say "hi"\nnow',
      raw: "raw",
    };

    expect(rowsToCsv([row])).toBe(
      "format,timestamp,level,ip,method,path,status,bytes,message\r\n" +
        'json,2026-01-01T00:00:00Z,error,127.0.0.1,GET,"/a,b",500,12,"say ""hi""\nnow"',
    );
  });

  it("quotes fields with surrounding whitespace and keeps CRLF rows", () => {
    const row: LogRow = {
      format: "generic",
      message: " padded ",
      raw: " padded ",
    };
    const csv = rowsToCsv([row]);
    expect(csv.split("\r\n")).toHaveLength(2);
    expect(csv.endsWith('" padded "')).toBe(true);
  });
});

describe("row cap", () => {
  it("caps display rows at 5,000 while reporting the full total", () => {
    const rows = Array.from({ length: 6000 }, (_, index) => index);
    const capped = capRows(rows);

    expect(capped.rows).toHaveLength(MAX_TABLE_ROWS);
    expect(capped.rows[0]).toBe(0);
    expect(capped.rows[MAX_TABLE_ROWS - 1]).toBe(4999);
    expect(capped.total).toBe(6000);
    expect(capped.truncated).toBe(true);
  });

  it("does not truncate at or under the cap", () => {
    expect(capRows([1, 2, 3])).toEqual({
      rows: [1, 2, 3],
      total: 3,
      truncated: false,
      limit: MAX_TABLE_ROWS,
    });
    expect(capRows([1, 2, 3], 2)).toEqual({
      rows: [1, 2],
      total: 3,
      truncated: true,
      limit: 2,
    });
  });
});
