import { describe, expect, it } from "vitest";
import { explainCron, nextCronRuns, parseCron, type ParsedCron } from "../engine";

function parseOk(expression: string): ParsedCron {
  const result = parseCron(expression);
  if (!result.ok) throw new Error(result.error);
  return result;
}

describe("parseCron", () => {
  it("parses a wildcard expression", () => {
    const parsed = parseOk("* * * * *");
    expect(parsed.normalized).toBe("* * * * *");
    expect(parsed.minute.isWildcard).toBe(true);
    expect(parsed.hour.isWildcard).toBe(true);
    expect(parsed.dayOfMonth.isWildcard).toBe(true);
    expect(parsed.month.isWildcard).toBe(true);
    expect(parsed.dayOfWeek.isWildcard).toBe(true);
    expect(parsed.minute.values).toHaveLength(60);
    expect(parsed.hour.values).toHaveLength(24);
    expect(parsed.dayOfMonth.values).toEqual(Array.from({ length: 31 }, (_, index) => index + 1));
    expect(parsed.month.values).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(parsed.dayOfWeek.values).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it("parses lists, ranges, and steps", () => {
    const parsed = parseOk("0,15,30,45 9-11 1-10/3 JAN,MAR *");
    expect(parsed.minute.values).toEqual([0, 15, 30, 45]);
    expect(parsed.hour.values).toEqual([9, 10, 11]);
    expect(parsed.dayOfMonth.values).toEqual([1, 4, 7, 10]);
    expect(parsed.month.values).toEqual([1, 3]);
    expect(parsed.dayOfWeek.isWildcard).toBe(true);
  });

  it("expands step syntax from a wildcard base", () => {
    const parsed = parseOk("*/15 * * * *");
    expect(parsed.minute.values).toEqual([0, 15, 30, 45]);
    expect(parsed.minute.isWildcard).toBe(false);
  });

  it("resolves three-letter month and day names", () => {
    const parsed = parseOk("0 0 1 JAN MON");
    expect(parsed.month.values).toEqual([1]);
    expect(parsed.dayOfWeek.values).toEqual([1]);
    expect(parsed.month.raw).toBe("JAN");
    expect(parsed.dayOfWeek.raw).toBe("MON");
  });

  it("expands named aliases", () => {
    const weekly = parseOk("@weekly");
    expect(weekly.normalized).toBe("0 0 * * 0");
    expect(weekly.dayOfWeek.values).toEqual([0]);
    const yearly = parseOk("@yearly");
    expect(yearly.normalized).toBe("0 0 1 1 *");
    expect(yearly.month.values).toEqual([1]);
  });

  it("requires exactly five fields", () => {
    expect(parseCron("* * * *")).toMatchObject({ ok: false });
    expect(parseCron("* * * * * *")).toMatchObject({ ok: false });
    const four = parseCron("* * * *");
    if (four.ok) throw new Error("expected failure");
    expect(four.error).toMatch(/five fields/);
  });

  it("rejects inverted and out-of-range ranges", () => {
    const inverted = parseCron("0 0 * * 5-2");
    if (inverted.ok) throw new Error("expected failure");
    expect(inverted.error).toMatch(/range must start before it ends/);
    const minute = parseCron("60 * * * *");
    if (minute.ok) throw new Error("expected failure");
    expect(minute.error).toMatch(/between 0 and 59/);
    const day = parseCron("0 0 * * 1-9");
    if (day.ok) throw new Error("expected failure");
    expect(day.error).toMatch(/between 0 and 7/);
  });

  it("rejects invalid steps", () => {
    const zero = parseCron("*/0 * * * *");
    if (zero.ok) throw new Error("expected failure");
    expect(zero.error).toMatch(/positive whole number/);
    const multiple = parseCron("*/2/3 * * * *");
    if (multiple.ok) throw new Error("expected failure");
    expect(multiple.error).toMatch(/Invalid step/);
  });

  it("treats day-of-week 7 as Sunday", () => {
    const parsed = parseOk("0 0 * * 7");
    expect(parsed.dayOfWeek.values).toEqual([0]);
  });
});

describe("explainCron", () => {
  it("explains a stepped wildcard minute", () => {
    expect(explainCron(parseOk("*/15 * * * *"))).toBe("Every 15 minutes, every hour, every day.");
  });

  it("explains a named weekday range", () => {
    expect(explainCron(parseOk("0 9 * * MON-FRI"))).toBe(
      "At minute 0, at hour 9, on Monday through Friday.",
    );
  });
});

describe("nextCronRuns", () => {
  it("returns five ISO instants strictly after an explicit UTC from value", () => {
    const result = nextCronRuns("*/20 * * * *", {
      count: 5,
      from: "2026-06-15T12:34:56Z",
      timeZone: "UTC",
    });
    if (!result.ok) throw new Error(result.error);
    expect(result.runs).toHaveLength(5);
    expect(result.runs.map((run) => run.iso)).toEqual([
      "2026-06-15T12:40:00.000Z",
      "2026-06-15T13:00:00.000Z",
      "2026-06-15T13:20:00.000Z",
      "2026-06-15T13:40:00.000Z",
      "2026-06-15T14:00:00.000Z",
    ]);
    const fromMs = Date.parse("2026-06-15T12:34:56Z");
    for (const run of result.runs) expect(Date.parse(run.iso)).toBeGreaterThan(fromMs);
    for (let index = 1; index < result.runs.length; index += 1) {
      expect(Date.parse(result.runs[index].iso)).toBeGreaterThan(Date.parse(result.runs[index - 1].iso));
    }
  });

  it("uses OR semantics when day-of-month and day-of-week are both restricted", () => {
    const result = nextCronRuns("0 0 1 * MON", {
      from: "2026-12-12T00:00:00Z",
      timeZone: "UTC",
    });
    if (!result.ok) throw new Error(result.error);
    expect(result.runs.map((run) => run.iso)).toEqual([
      "2026-12-14T00:00:00.000Z",
      "2026-12-21T00:00:00.000Z",
      "2026-12-28T00:00:00.000Z",
      "2027-01-01T00:00:00.000Z",
      "2027-01-04T00:00:00.000Z",
    ]);
  });

  it("finds leap-day runs", () => {
    const result = nextCronRuns("0 0 29 2 *", {
      from: "2026-01-01T00:00:00Z",
      timeZone: "UTC",
    });
    if (!result.ok) throw new Error(result.error);
    expect(result.runs.map((run) => run.iso)).toEqual([
      "2028-02-29T00:00:00.000Z",
      "2032-02-29T00:00:00.000Z",
      "2036-02-29T00:00:00.000Z",
      "2040-02-29T00:00:00.000Z",
      "2044-02-29T00:00:00.000Z",
    ]);
  });

  it("reports an impossible February 31 schedule", () => {
    const result = nextCronRuns("0 0 31 2 *", {
      from: "2026-01-01T00:00:00Z",
      timeZone: "UTC",
    });
    if (result.ok) throw new Error("expected failure");
    expect(result.error).toMatch(/impossible/i);
  });

  it("keeps New York wall-clock time across spring-forward DST", () => {
    const result = nextCronRuns("0 9 * * *", {
      from: "2026-03-07T00:00:00Z",
      timeZone: "America/New_York",
    });
    if (!result.ok) throw new Error(result.error);
    expect(result.runs.map((run) => run.iso)).toEqual([
      "2026-03-07T14:00:00.000Z",
      "2026-03-08T13:00:00.000Z",
      "2026-03-09T13:00:00.000Z",
      "2026-03-10T13:00:00.000Z",
      "2026-03-11T13:00:00.000Z",
    ]);
    expect(result.runs[0].local).toBe("2026-03-07 09:00 (America/New_York)");
    expect(result.runs[1].local).toBe("2026-03-08 09:00 (America/New_York)");
  });

  it("skips the nonexistent New York local time during spring-forward", () => {
    const result = nextCronRuns("30 2 * * *", {
      from: "2026-03-07T00:00:00Z",
      timeZone: "America/New_York",
    });
    if (!result.ok) throw new Error(result.error);
    expect(result.runs).toHaveLength(5);
    expect(result.runs[0].iso).toBe("2026-03-07T07:30:00.000Z");
    expect(result.runs[1].iso).toBe("2026-03-09T06:30:00.000Z");
    expect(result.runs.some((run) => run.iso.startsWith("2026-03-08"))).toBe(false);
    for (const run of result.runs) expect(run.local.endsWith("(America/New_York)")).toBe(true);
  });
});
