import { describe, expect, it } from "vitest";
import {
  describeInstant,
  isoInZone,
  localTimeZone,
  parseTimestamp,
  relativeFromNow,
  supportedTimeZones,
  zoneOffsetMinutes,
} from "../engine/timestamp";

const FIXED_MS = 1763462400000;
const FIXED_ZONE = "UTC";
const FIXED_ZONE_PLUS5 = "Etc/GMT-5";

describe("epoch detection (auto dialect)", () => {
  it("classifies a 10-digit value as epoch seconds", () => {
    const result = parseTimestamp("1763462400", "auto");
    expect(result).toEqual({
      ok: true,
      instantMs: FIXED_MS,
      dialect: "epoch-seconds",
      note: null,
    });
  });

  it("classifies a 13-digit value as epoch milliseconds", () => {
    expect(parseTimestamp("1763462400000", "auto")).toEqual({
      ok: true,
      instantMs: FIXED_MS,
      dialect: "epoch-millis",
      note: null,
    });
  });

  it("classifies a 16-digit value as epoch microseconds", () => {
    expect(parseTimestamp("1763462400000000", "auto")).toEqual({
      ok: true,
      instantMs: FIXED_MS,
      dialect: "epoch-micros",
      note: null,
    });
  });

  it("flags ambiguous 11- and 12-digit values with an honest note", () => {
    const eleven = parseTimestamp("17634624000", "auto");
    expect(eleven.ok).toBe(true);
    if (eleven.ok) {
      expect(eleven.dialect).toBe("epoch-millis");
      expect(eleven.note).toMatch(/pick a unit manually/);
    }
    const twelve = parseTimestamp("176346240000", "auto");
    expect(twelve.ok).toBe(true);
    if (twelve.ok) {
      expect(twelve.dialect).toBe("epoch-millis");
      expect(twelve.note).toMatch(/pick a unit manually/);
    }
  });

  it("detects fractional epoch seconds", () => {
    const result = parseTimestamp("1763462400.5", "auto");
    expect(result).toEqual({
      ok: true,
      instantMs: 1763462400500,
      dialect: "epoch-seconds",
      note: null,
    });
  });

  it("refuses 17-digit auto detection with a clear message", () => {
    const result = parseTimestamp("17634624000000000", "auto");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/too long to classify/);
  });

  it("rejects absurd magnitudes instead of mis-parsing", () => {
    const result = parseTimestamp("99999999999999999999999999", "auto");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/too long/);
  });

  it("parses negative epochs (pre-1970)", () => {
    const result = parseTimestamp("-86400", "auto");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.instantMs).toBe(-86400000);
      expect(result.dialect).toBe("epoch-seconds");
      expect(result.note).toMatch(/pick a unit manually/);
    }
    const views = describeInstant(-86400000, { timeZone: FIXED_ZONE, nowMs: FIXED_MS });
    expect(views.isoUtc).toBe("1969-12-31T00:00:00.000Z");
  });
});

describe("manual dialect override", () => {
  it("forces seconds on a 13-digit value", () => {
    const result = parseTimestamp("1763462400000", "epoch-seconds");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.dialect).toBe("epoch-seconds");
      expect(result.instantMs).toBe(1763462400000000);
    }
  });

  it("forces microseconds on a 17-digit value", () => {
    const result = parseTimestamp("17634624000000000", "epoch-micros");
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.instantMs).toBe(17634624000000);
  });

  it("rejects fractions outside the seconds unit", () => {
    const result = parseTimestamp("1763462400000.5", "epoch-millis");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/seconds only/);
  });

  it("rejects non-numeric input in an epoch dialect", () => {
    const result = parseTimestamp("next Tuesday", "epoch-seconds");
    expect(result.ok).toBe(false);
  });
});

describe("ISO 8601 parsing", () => {
  it("round-trips the fixed instant", () => {
    expect(parseTimestamp("2025-11-18T10:40:00Z", "auto")).toEqual({
      ok: true,
      instantMs: FIXED_MS,
      dialect: "iso",
      note: null,
    });
  });

  it("treats a date-only string as UTC midnight", () => {
    const result = parseTimestamp("2025-11-18", "iso");
    expect(result).toEqual({
      ok: true,
      instantMs: FIXED_MS - 10 * 3_600_000 - 40 * 60_000,
      dialect: "iso",
      note: null,
    });
  });

  it("applies +05:30 offsets", () => {
    const result = parseTimestamp("2025-11-18T10:40:00+05:30", "iso");
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.instantMs).toBe(FIXED_MS - 5.5 * 3_600_000);
  });

  it("applies negative offsets", () => {
    const result = parseTimestamp("2025-11-18T05:40:00-05:00", "iso");
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.instantMs).toBe(FIXED_MS);
  });

  it("keeps fractional seconds to millisecond precision", () => {
    const result = parseTimestamp("2025-11-18T10:40:00.25Z", "iso");
    expect(result).toEqual({
      ok: true,
      instantMs: FIXED_MS + 250,
      dialect: "iso",
      note: null,
    });
  });

  it("accepts a leap day in a leap year", () => {
    const result = parseTimestamp("2024-02-29T00:00:00Z", "iso");
    expect(result.ok).toBe(true);
  });

  it("rejects February 29 outside leap years", () => {
    const result = parseTimestamp("2023-02-29", "iso");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/out of range/);
  });

  it("rejects month 13", () => {
    const result = parseTimestamp("2026-13-01", "iso");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/Month 13/);
  });

  it("discloses that a missing offset is read as UTC", () => {
    const result = parseTimestamp("2025-11-18T10:40:00", "iso");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.instantMs).toBe(FIXED_MS);
      expect(result.note).toMatch(/interpreted as UTC/);
    }
  });

  it("rejects a leap second with an honest message", () => {
    const result = parseTimestamp("2025-11-18T10:40:60Z", "iso");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/leap seconds/);
  });

  it("rejects malformed offsets", () => {
    const result = parseTimestamp("2026-11-18T10:40:00+99:99", "iso");
    expect(result.ok).toBe(false);
  });
});

describe("RFC 2822-style parsing", () => {
  it("parses fixed GMT input deterministically", () => {
    const result = parseTimestamp("Tue, 18 Nov 2025 10:40:00 +0000", "rfc2822");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.instantMs).toBe(FIXED_MS);
      expect(result.note).toMatch(/engine-dependent/);
    }
  });

  it("applies a fixed offset from the string", () => {
    const result = parseTimestamp("Tue, 18 Nov 2025 16:10:00 +0530", "rfc2822");
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.instantMs).toBe(FIXED_MS);
  });

  it("rejects unrecognizable text", () => {
    const result = parseTimestamp("hello world", "rfc2822");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/not a recognizable timestamp/);
  });
});

describe("describeInstant outputs", () => {
  const views = describeInstant(FIXED_MS, { timeZone: FIXED_ZONE, nowMs: FIXED_MS });

  it("emits epoch seconds and milliseconds", () => {
    expect(views.epochSeconds).toBe("1763462400");
    expect(views.epochMillis).toBe("1763462400000");
  });

  it("emits ISO 8601 UTC", () => {
    expect(views.isoUtc).toBe("2025-11-18T10:40:00.000Z");
  });

  it("emits ISO 8601 in the selected zone against a fixed offset", () => {
    const plus5 = describeInstant(FIXED_MS, { timeZone: FIXED_ZONE_PLUS5, nowMs: FIXED_MS });
    expect(plus5.isoInZone).toBe("2025-11-18T15:40:00.000+05:00");
    expect(plus5.zoneOffsetLabel).toBe("UTC+05:00");
    expect(views.isoInZone).toBe("2025-11-18T10:40:00.000+00:00");
    expect(views.zoneOffsetLabel).toBe("UTC+00:00");
  });

  it("renders a fixed-minus zone without DST", () => {
    expect(isoInZone(FIXED_MS, "Etc/GMT+5")).toBe("2025-11-18T05:40:00.000-05:00");
    expect(zoneOffsetMinutes(FIXED_MS, "Etc/GMT+5")).toBe(-300);
  });

  it("emits a locale-format string", () => {
    expect(views.localeFormat).toBe(
      new Intl.DateTimeFormat("en-US", { timeZone: FIXED_ZONE, dateStyle: "full", timeStyle: "long" }).format(FIXED_MS),
    );
  });

  it("reports sub-second epochs with a fractional seconds string", () => {
    const fractional = describeInstant(FIXED_MS + 250, { timeZone: FIXED_ZONE, nowMs: FIXED_MS });
    expect(fractional.epochSeconds).toBe("1763462400.250");
    expect(fractional.epochMillis).toBe("1763462400250");
  });
});

describe("relative formatting buckets", () => {
  const now = FIXED_MS;

  it('formats past instants as "N units ago"', () => {
    expect(relativeFromNow(now - 3 * 3_600_000, now)).toBe("3 hours ago");
    expect(relativeFromNow(now - 2 * 86_400_000, now)).toBe("2 days ago");
  });

  it('formats future instants as "in N units"', () => {
    expect(relativeFromNow(now + 3 * 3_600_000, now)).toBe("in 3 hours");
    expect(relativeFromNow(now + 2 * 86_400_000, now)).toBe("in 2 days");
  });

  it("walks seconds, minutes, weeks, months, and years", () => {
    expect(relativeFromNow(now, now)).toBe("now");
    expect(relativeFromNow(now - 45_000, now)).toBe("45 seconds ago");
    expect(relativeFromNow(now - 5 * 60_000, now)).toBe("5 minutes ago");
    expect(relativeFromNow(now + 14 * 86_400_000, now)).toBe("in 2 weeks");
    expect(relativeFromNow(now - 61 * 86_400_000, now)).toBe("2 months ago");
    expect(relativeFromNow(now + 800 * 86_400_000, now)).toBe("in 2 years");
  });
});

describe("round trips", () => {
  it("epoch -> ISO -> epoch is stable", () => {
    const parsed = parseTimestamp("1763462400", "epoch-seconds");
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      const views = describeInstant(parsed.instantMs, { timeZone: FIXED_ZONE, nowMs: FIXED_MS });
      const back = parseTimestamp(views.isoUtc, "iso");
      expect(back).toEqual({ ok: true, instantMs: FIXED_MS, dialect: "iso", note: null });
    }
  });

  it("ISO -> epoch seconds -> ISO is stable", () => {
    const parsed = parseTimestamp("2025-11-18T10:40:00+05:30", "iso");
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      const views = describeInstant(parsed.instantMs, { timeZone: FIXED_ZONE, nowMs: FIXED_MS });
      expect(views.epochSeconds).toBe("1763442600");
      const back = parseTimestamp(views.epochSeconds, "epoch-seconds");
      if (back.ok) {
        expect(isoInZone(back.instantMs, "Etc/GMT-5")).toBe("2025-11-18T10:10:00.000+05:00");
      }
    }
  });
});

describe("validation and environment helpers", () => {
  it("asks for input on blank text", () => {
    expect(parseTimestamp("   ", "auto").ok).toBe(false);
  });

  it("reports errors for non-timestamp prose", () => {
    const result = parseTimestamp("this is not a timestamp at all", "auto");
    expect(result.ok).toBe(false);
  });

  it("lists time zones including a deterministic fallback", () => {
    const zones = supportedTimeZones();
    expect(zones.length).toBeGreaterThan(0);
    expect(zones[0]).toBe("UTC");
    expect(zones.every((zone) => zone.length > 0)).toBe(true);
  });

  it("validates zone identifiers", () => {
    expect(localTimeZone().length).toBeGreaterThan(0);
    expect(zoneOffsetMinutes(FIXED_MS, FIXED_ZONE_PLUS5)).toBe(300);
  });
});




