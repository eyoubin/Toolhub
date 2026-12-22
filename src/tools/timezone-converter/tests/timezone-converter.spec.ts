import { describe, expect, it } from "vitest";
import {
  DEFAULT_SELECTED_ZONES,
  DEFAULT_ZONES,
  DST_POLICY_SUMMARY,
  convertInstant,
  convertLocal,
  findOverlaps,
  getOffsetMinutes,
  isValidTimeZone,
  listTimeZones,
  zonedTimeToUtc,
} from "../engine";

const FIXED_ISO = "2026-01-15T12:00:00Z";

describe("fixed instant conversion", () => {
  const ms = Date.parse(FIXED_ISO);
  const zones = [
    "UTC",
    "America/New_York",
    "Europe/Berlin",
    "Asia/Kolkata",
    "Asia/Tokyo",
    "Australia/Sydney",
  ];
  const rows = convertInstant(ms, zones);

  it("produces one row per requested zone in order", () => {
    expect(rows.map((row) => row.timeZone)).toEqual(zones);
  });

  it("formats local date and time for each zone", () => {
    expect(rows.map((row) => `${row.timeZone}=${row.localDate} ${row.localTime}`)).toEqual([
      "UTC=2026-01-15 12:00",
      "America/New_York=2026-01-15 07:00",
      "Europe/Berlin=2026-01-15 13:00",
      "Asia/Kolkata=2026-01-15 17:30",
      "Asia/Tokyo=2026-01-15 21:00",
      "Australia/Sydney=2026-01-15 23:00",
    ]);
  });

  it("reports exact offset minutes and GMT-style offset labels", () => {
    expect(rows.map((row) => row.offsetMinutes)).toEqual([0, -300, 60, 330, 540, 660]);
    expect(rows.map((row) => row.offsetLabel)).toEqual([
      "GMT+00:00",
      "GMT-05:00",
      "GMT+01:00",
      "GMT+05:30",
      "GMT+09:00",
      "GMT+11:00",
    ]);
  });

  it("keeps dayDelta at 0 when the local date matches the base UTC date", () => {
    expect(rows.map((row) => row.dayDelta)).toEqual([0, 0, 0, 0, 0, 0]);
  });

  it("includes weekday names", () => {
    expect(rows.every((row) => row.weekday === "Thursday")).toBe(true);
  });

  it("matches getOffsetMinutes to the row offsets", () => {
    for (const row of rows) {
      expect(getOffsetMinutes(ms, row.timeZone)).toBe(row.offsetMinutes);
    }
  });
});

describe("dayDelta relative to the base zone", () => {
  it("marks a zone ahead of a late base time as Tomorrow", () => {
    const result = convertLocal("2026-01-15", "20:00", "America/New_York", ["Asia/Tokyo", "Europe/London"]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const tokyo = result.rows.find((row) => row.timeZone === "Asia/Tokyo");
    const london = result.rows.find((row) => row.timeZone === "Europe/London");
    expect(result.base.localDate).toBe("2026-01-15");
    expect(tokyo?.localDate).toBe("2026-01-16");
    expect(tokyo?.localTime).toBe("10:00");
    expect(tokyo?.dayDelta).toBe(1);
    expect(london?.localDate).toBe("2026-01-16");
    expect(london?.dayDelta).toBe(1);
  });

  it("marks a zone behind an early base time as Yesterday", () => {
    const result = convertLocal("2026-01-15", "01:00", "Asia/Tokyo", ["America/New_York", "Europe/London"]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const newYork = result.rows.find((row) => row.timeZone === "America/New_York");
    const london = result.rows.find((row) => row.timeZone === "Europe/London");
    expect(result.instantMs).toBe(Date.UTC(2026, 0, 14, 16, 0));
    expect(newYork?.localDate).toBe("2026-01-14");
    expect(newYork?.localTime).toBe("11:00");
    expect(newYork?.dayDelta).toBe(-1);
    expect(london?.localDate).toBe("2026-01-14");
    expect(london?.localTime).toBe("16:00");
    expect(london?.dayDelta).toBe(-1);
  });
});

describe("DST spring forward (2026)", () => {
  it("converts the last minute before the US gap and the first minute after it", () => {
    const before = zonedTimeToUtc("2026-03-08", "01:59", "America/New_York");
    const after = zonedTimeToUtc("2026-03-08", "03:00", "America/New_York");
    expect(before).toEqual({ ok: true, ms: Date.UTC(2026, 2, 8, 6, 59), resolution: "exact" });
    expect(after).toEqual({ ok: true, ms: Date.UTC(2026, 2, 8, 7, 0), resolution: "exact" });
    expect(getOffsetMinutes(Date.UTC(2026, 2, 8, 6, 59), "America/New_York")).toBe(-300);
    expect(getOffsetMinutes(Date.UTC(2026, 2, 8, 7, 0), "America/New_York")).toBe(-240);
  });

  it("shifts a nonexistent US local time forward by the gap length", () => {
    const gap = zonedTimeToUtc("2026-03-08", "02:30", "America/New_York");
    expect(gap).toEqual({ ok: true, ms: Date.UTC(2026, 2, 8, 7, 30), resolution: "nonexistent" });
    const rows = convertInstant(gap.ok ? gap.ms : 0, ["America/New_York"]);
    expect(rows[0]?.localDate).toBe("2026-03-08");
    expect(rows[0]?.localTime).toBe("03:30");
    expect(rows[0]?.offsetLabel).toBe("GMT-04:00");
  });

  it("surfaces a warning for a nonexistent base local time", () => {
    const result = convertLocal("2026-03-08", "02:30", "America/New_York", ["UTC"]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.base.localTime).toBe("03:30");
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0]).toMatch(/does not exist/);
    expect(result.warnings[0]).toMatch(/shifted forward to 03:30/);
    expect(result.rows.find((row) => row.timeZone === "UTC")?.localTime).toBe("07:30");
  });

  it("handles the Europe/London spring gap on 2026-03-29", () => {
    expect(zonedTimeToUtc("2026-03-29", "00:59", "Europe/London")).toEqual({
      ok: true,
      ms: Date.UTC(2026, 2, 29, 0, 59),
      resolution: "exact",
    });
    const gap = zonedTimeToUtc("2026-03-29", "01:30", "Europe/London");
    expect(gap).toEqual({
      ok: true,
      ms: Date.UTC(2026, 2, 29, 1, 30),
      resolution: "nonexistent",
    });
    const rows = convertInstant(gap.ok ? gap.ms : 0, ["Europe/London"]);
    expect(rows[0]?.localTime).toBe("02:30");
    expect(rows[0]?.offsetLabel).toBe("GMT+01:00");
    expect(getOffsetMinutes(Date.UTC(2026, 2, 29, 0, 59), "Europe/London")).toBe(0);
    expect(getOffsetMinutes(Date.UTC(2026, 2, 29, 1, 0), "Europe/London")).toBe(60);
  });

  it("handles the Europe/Berlin spring gap on 2026-03-29", () => {
    const gap = zonedTimeToUtc("2026-03-29", "02:30", "Europe/Berlin");
    expect(gap).toEqual({
      ok: true,
      ms: Date.UTC(2026, 2, 29, 1, 30),
      resolution: "nonexistent",
    });
    const rows = convertInstant(gap.ok ? gap.ms : 0, ["Europe/Berlin"]);
    expect(rows[0]?.localTime).toBe("03:30");
    expect(rows[0]?.offsetLabel).toBe("GMT+02:00");
    expect(getOffsetMinutes(Date.UTC(2026, 2, 29, 0, 59), "Europe/Berlin")).toBe(60);
    expect(getOffsetMinutes(Date.UTC(2026, 2, 29, 1, 0), "Europe/Berlin")).toBe(120);
  });
});

describe("DST fall back (2026)", () => {
  it("resolves the ambiguous US 01:30 to the earlier occurrence", () => {
    const result = zonedTimeToUtc("2026-11-01", "01:30", "America/New_York");
    expect(result).toEqual({
      ok: true,
      ms: Date.UTC(2026, 10, 1, 5, 30),
      resolution: "ambiguous",
    });
    const earlier = convertInstant(Date.UTC(2026, 10, 1, 5, 30), ["America/New_York"])[0];
    const later = convertInstant(Date.UTC(2026, 10, 1, 6, 30), ["America/New_York"])[0];
    expect(earlier?.localTime).toBe("01:30");
    expect(earlier?.offsetMinutes).toBe(-240);
    expect(later?.localTime).toBe("01:30");
    expect(later?.offsetMinutes).toBe(-300);
  });

  it("warns when the base local time is ambiguous", () => {
    const result = convertLocal("2026-11-01", "01:30", "America/New_York", ["UTC"]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.instantMs).toBe(Date.UTC(2026, 10, 1, 5, 30));
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0]).toMatch(/occurs twice/);
    expect(result.base.offsetLabel).toBe("GMT-04:00");
    expect(result.rows.find((row) => row.timeZone === "UTC")?.localTime).toBe("05:30");
  });

  it("resolves the ambiguous Europe/Berlin 02:30 to the earlier occurrence", () => {
    const result = zonedTimeToUtc("2026-10-25", "02:30", "Europe/Berlin");
    expect(result).toEqual({
      ok: true,
      ms: Date.UTC(2026, 9, 25, 0, 30),
      resolution: "ambiguous",
    });
    expect(getOffsetMinutes(Date.UTC(2026, 9, 25, 0, 30), "Europe/Berlin")).toBe(120);
    expect(getOffsetMinutes(Date.UTC(2026, 9, 25, 1, 30), "Europe/Berlin")).toBe(60);
    const rows = convertInstant(Date.UTC(2026, 9, 25, 1, 30), ["Europe/Berlin"]);
    expect(rows[0]?.localTime).toBe("02:30");
    expect(rows[0]?.offsetLabel).toBe("GMT+01:00");
  });

  it("resolves the ambiguous Europe/London 01:30 to the earlier occurrence", () => {
    const result = zonedTimeToUtc("2026-10-25", "01:30", "Europe/London");
    expect(result).toEqual({
      ok: true,
      ms: Date.UTC(2026, 9, 25, 0, 30),
      resolution: "ambiguous",
    });
    expect(getOffsetMinutes(Date.UTC(2026, 9, 25, 0, 30), "Europe/London")).toBe(60);
    expect(getOffsetMinutes(Date.UTC(2026, 9, 25, 1, 30), "Europe/London")).toBe(0);
  });

  it("documents the deterministic DST policy", () => {
    expect(DST_POLICY_SUMMARY).toMatch(/shifted forward/);
    expect(DST_POLICY_SUMMARY).toMatch(/earlier occurrence/);
  });
});

describe("zonedTimeToUtc round trips", () => {
  const zones = [
    "UTC",
    "America/New_York",
    "Europe/Berlin",
    "Asia/Kolkata",
    "Asia/Kathmandu",
    "Australia/Sydney",
    "Pacific/Auckland",
    "Asia/Tokyo",
  ];
  const dates = ["2026-01-15", "2026-07-15"];

  for (const zone of zones) {
    for (const date of dates) {
      it(`round-trips 12:34 wall time for ${zone} on ${date}`, () => {
        if (!isValidTimeZone(zone)) return;
        const result = zonedTimeToUtc(date, "12:34", zone);
        expect(result.ok).toBe(true);
        if (!result.ok) return;
        expect(result.resolution).toBe("exact");
        const row = convertInstant(result.ms, [zone])[0];
        expect(row?.localDate).toBe(date);
        expect(row?.localTime).toBe("12:34");
      });
    }
  }

  it("round-trips through convertLocal across multiple zones", () => {
    const result = convertLocal("2026-07-15", "09:05", "Europe/London", ["Asia/Tokyo", "America/Los_Angeles"]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.base.localDate).toBe("2026-07-15");
    expect(result.base.localTime).toBe("09:05");
    expect(result.rows).toHaveLength(3);
    expect(result.rows[0]?.timeZone).toBe("Europe/London");
    expect(result.warnings).toEqual([]);
    const roundTrip = zonedTimeToUtc("2026-07-15", "09:05", "Europe/London");
    expect(roundTrip.ok && roundTrip.ms).toBe(result.instantMs);
  });

  it("does not duplicate the base zone when it also appears in selected zones", () => {
    const result = convertLocal("2026-01-15", "12:00", "UTC", ["UTC", "Asia/Tokyo", "Asia/Tokyo"]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.rows.map((row) => row.timeZone)).toEqual(["UTC", "Asia/Tokyo"]);
  });
});

describe("half-hour and quarter-hour offsets", () => {
  it("handles Asia/Kolkata at +05:30", () => {
    expect(getOffsetMinutes(Date.parse(FIXED_ISO), "Asia/Kolkata")).toBe(330);
    const row = convertInstant(Date.parse(FIXED_ISO), ["Asia/Kolkata"])[0];
    expect(row?.localTime).toBe("17:30");
    expect(row?.offsetLabel).toBe("GMT+05:30");
  });

  it("handles Asia/Kathmandu at +05:45", () => {
    expect(getOffsetMinutes(Date.parse(FIXED_ISO), "Asia/Kathmandu")).toBe(345);
    const row = convertInstant(Date.parse(FIXED_ISO), ["Asia/Kathmandu"])[0];
    expect(row?.localTime).toBe("17:45");
    expect(row?.offsetLabel).toBe("GMT+05:45");
  });

  it("handles Pacific/Chatham quarter-hour DST and standard offsets", () => {
    if (!isValidTimeZone("Pacific/Chatham")) return;
    const januaryMs = Date.parse(FIXED_ISO);
    expect(getOffsetMinutes(januaryMs, "Pacific/Chatham")).toBe(825);
    const julyMs = Date.parse("2026-07-15T12:00:00Z");
    expect(getOffsetMinutes(julyMs, "Pacific/Chatham")).toBe(765);
    const rows = convertInstant(julyMs, ["UTC", "Pacific/Chatham"]);
    expect(rows[1]?.localDate).toBe("2026-07-16");
    expect(rows[1]?.localTime).toBe("00:45");
    expect(rows[1]?.offsetLabel).toBe("GMT+12:45");
    expect(rows[1]?.dayDelta).toBe(1);
  });
});

describe("findOverlaps", () => {
  it("lists exact working-hour slots for UTC, London, and Berlin on 2026-06-15", () => {
    const slots = findOverlaps("2026-06-15", ["UTC", "Europe/London", "Europe/Berlin"]);
    expect(slots.map((slot) => slot.label)).toEqual([
      "09:00-10:00 UTC",
      "10:00-11:00 UTC",
      "11:00-12:00 UTC",
      "12:00-13:00 UTC",
      "13:00-14:00 UTC",
      "14:00-15:00 UTC",
    ]);
    expect(slots.map((slot) => slot.utcIso)).toEqual([
      "2026-06-15T09:00:00.000Z",
      "2026-06-15T10:00:00.000Z",
      "2026-06-15T11:00:00.000Z",
      "2026-06-15T12:00:00.000Z",
      "2026-06-15T13:00:00.000Z",
      "2026-06-15T14:00:00.000Z",
    ]);
    expect(slots[0]?.ms).toBe(Date.UTC(2026, 5, 15, 9, 0));
    expect(slots[5]?.ms).toBe(Date.UTC(2026, 5, 15, 14, 0));
  });

  it("returns an empty list when UTC and Asia/Tokyo do not overlap", () => {
    expect(findOverlaps("2026-06-15", ["UTC", "Asia/Tokyo"])).toEqual([]);
  });

  it("supports a 30-minute step and respects half-hour local clocks", () => {
    const slots = findOverlaps("2026-06-15", ["UTC", "Asia/Kolkata"], { stepMinutes: 30 });
    expect(slots.map((slot) => slot.label)).toEqual([
      "09:00-09:30 UTC",
      "09:30-10:00 UTC",
      "10:00-10:30 UTC",
      "10:30-11:00 UTC",
      "11:00-11:30 UTC",
    ]);
    expect(slots[0]?.utcIso).toBe("2026-06-15T09:00:00.000Z");
    expect(slots[4]?.utcIso).toBe("2026-06-15T11:00:00.000Z");
  });

  it("honors custom working-hour windows", () => {
    const slots = findOverlaps("2026-06-15", ["Europe/London", "Europe/Berlin"], {
      startHour: 8,
      endHour: 10,
    });
    expect(slots.map((slot) => slot.label)).toEqual(["07:00-08:00 UTC"]);
  });

  it("returns an empty list for an empty zone list or invalid window", () => {
    expect(findOverlaps("2026-06-15", [])).toEqual([]);
    expect(findOverlaps("2026-06-15", ["UTC"], { startHour: 17, endHour: 9 })).toEqual([]);
    expect(findOverlaps("2026-06-15", ["UTC"], { stepMinutes: 0 })).toEqual([]);
  });
});

describe("validation and error states", () => {
  it("rejects an impossible calendar date", () => {
    const result = convertLocal("2026-02-30", "10:00", "UTC", ["Asia/Tokyo"]);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.kind).toBe("invalid-input");
    expect(result.message).toMatch(/YYYY-MM-DD/);
  });

  it("rejects a malformed date", () => {
    const result = convertLocal("15/01/2026", "10:00", "UTC", []);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.kind).toBe("invalid-input");
  });

  it("rejects an out-of-range time", () => {
    const result = convertLocal("2026-01-15", "25:00", "UTC", []);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.kind).toBe("invalid-time");
    expect(result.message).toMatch(/HH:mm/);
  });

  it("rejects an invalid base zone", () => {
    const result = convertLocal("2026-01-15", "10:00", "Mars/Olympus", []);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.kind).toBe("invalid-zone");
    expect(result.message).toMatch(/Mars\/Olympus/);
  });

  it("rejects an invalid selected zone", () => {
    const result = convertLocal("2026-01-15", "10:00", "UTC", ["Asia/Tokyo", "Nowhere/City"]);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.kind).toBe("invalid-zone");
    expect(result.message).toMatch(/Nowhere\/City/);
  });

  it("returns messages from zonedTimeToUtc for bad inputs", () => {
    expect(zonedTimeToUtc("2026-13-01", "10:00", "UTC").ok).toBe(false);
    expect(zonedTimeToUtc("2026-01-15", "10:60", "UTC").ok).toBe(false);
    const badZone = zonedTimeToUtc("2026-01-15", "10:00", "Not/AZone");
    expect(badZone.ok).toBe(false);
    if (!badZone.ok) expect(badZone.message).toMatch(/not a recognized IANA timezone/);
  });

  it("returns an empty overlap list for invalid dates or zones", () => {
    expect(findOverlaps("2026-02-30", ["UTC"])).toEqual([]);
    expect(findOverlaps("2026-06-15", ["Not/AZone"])).toEqual([]);
  });

  it("validates zone identifiers", () => {
    expect(isValidTimeZone("UTC")).toBe(true);
    expect(isValidTimeZone("Asia/Kolkata")).toBe(true);
    expect(isValidTimeZone("")).toBe(false);
    expect(isValidTimeZone("Not/AZone")).toBe(false);
  });
});

describe("zone list and defaults", () => {
  it("lists IANA zones including UTC", () => {
    const zones = listTimeZones();
    expect(zones.length).toBeGreaterThan(0);
    expect(zones).toContain("UTC");
    expect(new Set(zones).size).toBe(zones.length);
    expect(zones.every((zone) => isValidTimeZone(zone))).toBe(true);
  });

  it("exports valid default zones and selected zones", () => {
    expect(DEFAULT_ZONES).toContain("UTC");
    expect(DEFAULT_ZONES).toContain("Asia/Tokyo");
    expect(DEFAULT_ZONES.every((zone) => isValidTimeZone(zone))).toBe(true);
    expect(DEFAULT_SELECTED_ZONES.length).toBeGreaterThanOrEqual(3);
    expect(DEFAULT_SELECTED_ZONES.every((zone) => isValidTimeZone(zone))).toBe(true);
  });
});