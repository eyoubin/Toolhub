/**
 * Timestamp & epoch conversion engine. Pure and deterministic: every function
 * takes explicit inputs (never Date.now()), so results are reproducible and
 * unit-testable against fixed instants. All conversions happen with plain
 * arithmetic and the Intl API — nothing here touches the network.
 */

export type Dialect =
  | "auto"
  | "epoch-seconds"
  | "epoch-millis"
  | "epoch-micros"
  | "iso"
  | "rfc2822";

export const DIALECT_LABELS: Record<Exclude<Dialect, "auto">, string> = {
  "epoch-seconds": "Epoch seconds",
  "epoch-millis": "Epoch milliseconds",
  "epoch-micros": "Epoch microseconds",
  iso: "ISO 8601",
  rfc2822: "RFC 2822-style text",
};

export type ParseSuccess = {
  ok: true;
  instantMs: number;
  dialect: Exclude<Dialect, "auto">;
  /** Honest caveats about how the input was interpreted, shown in the UI. */
  note: string | null;
};

export type ParseFailure = {
  ok: false;
  error: string;
};

export type ParseResult = ParseSuccess | ParseFailure;

/** JavaScript Date instances span ±100,000,000 days from the epoch. */
const MAX_INSTANT_MS = 8_640_000_000_000_000;

export const NO_LEAP_SECONDS_NOTE =
  "JavaScript Dates have no leap seconds; a :60 second is rejected rather than folded into the next minute.";

const EPOCH_RE = /^([+-])?(\d+)(?:\.(\d+))?$/;
const ISO_RE =
  /^(\d{4})-(\d{2})-(\d{2})(?:[Tt ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?(Z|z|[+-]\d{2}:?\d{2})?)?$/;

function epochDigits(input: string): number {
  const match = EPOCH_RE.exec(input);
  if (!match) return 0;
  return match[2].length;
}

function secondsString(ms: number): string {
  if (ms % 1000 === 0) return String(ms / 1000);
  return (ms / 1000).toFixed(3);
}

function daysInMonth(year: number, month: number): number {
  switch (month) {
    case 1:
    case 3:
    case 5:
    case 7:
    case 8:
    case 10:
    case 12:
      return 31;
    case 4:
    case 6:
    case 9:
    case 11:
      return 30;
    case 2:
      return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0 ? 29 : 28;
    default:
      return 0;
  }
}

function parseOffsetToMinutes(offset: string): number {
  if (offset === "Z" || offset === "z") return 0;
  const sign = offset[0] === "-" ? -1 : 1;
  const digits = offset.slice(1).replace(":", "");
  const hours = Number(digits.slice(0, 2));
  const minutes = Number(digits.slice(2, 4));
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return NaN;
  if (hours > 23 || minutes > 59) return NaN;
  return sign * (hours * 60 + minutes);
}

function withinRange(ms: number): boolean {
  return Number.isFinite(ms) && Math.abs(ms) <= MAX_INSTANT_MS;
}

function failure(error: string): ParseFailure {
  return { ok: false, error };
}

function parseEpochNumber(
  integer: string,
  fraction: string | undefined,
  unit: EpochUnit,
  sign = "",
): ParseResult {
  const raw = Number(sign + integer);
  if (!Number.isFinite(raw)) return failure("This number is too large to parse as a timestamp.");
  let ms: number;
  if (unit === "epoch-seconds") {
    const frac = fraction ? Number(`0.${fraction}`) : 0;
    ms = Math.round(raw * 1000 + frac * 1000);
  } else if (unit === "epoch-millis") {
    if (fraction) {
      return failure("Fractional epochs are supported for seconds only. Drop the fraction or interpret the value as epoch seconds.");
    }
    ms = raw;
  } else {
    if (fraction) {
      return failure("Fractional epochs are supported for seconds only. Drop the fraction or interpret the value as epoch seconds.");
    }
    ms = raw / 1000;
  }
  if (!withinRange(ms)) {
    return failure(
      "This value is outside the range JavaScript Dates support (about 273,790 years either side of 1970), so it cannot be converted.",
    );
  }
  return { ok: true, instantMs: ms, dialect: unit, note: null };
}

function parseIso(input: string): ParseResult {
  const match = ISO_RE.exec(input);
  if (!match) {
    return failure(
      "This does not look like ISO 8601. Expected forms such as 2026-11-18, 2026-11-18T10:40:00Z, or 2026-11-18T10:40:00+05:30.",
    );
  }
  const [, yearText, monthText, dayText, hourText, minuteText, secondText, fractionText, offsetText] =
    match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = hourText ? Number(hourText) : 0;
  const minute = minuteText ? Number(minuteText) : 0;
  const second = secondText ? Number(secondText) : 0;
  const fraction = fractionText ? Number(`0.${fractionText}`) : 0;

  if (month < 1 || month > 12) {
    return failure(`Month ${monthText} is out of range (01-12).`);
  }
  const maxDay = daysInMonth(year, month);
  if (day < 1 || day > maxDay) {
    return failure(`Day ${dayText} is out of range for ${yearText}-${monthText} (01-${maxDay}).`);
  }
  if (hour > 23 || minute > 59) {
    return failure("Hours must be 00-23 and minutes 00-59.");
  }
  if (second > 59) {
    return failure(
      `Seconds must be 00-59: ${NO_LEAP_SECONDS_NOTE}`,
    );
  }

  let offsetMinutes = 0;
  let note: string | null = null;
  if (offsetText) {
    offsetMinutes = parseOffsetToMinutes(offsetText);
    if (Number.isNaN(offsetMinutes)) {
      return failure(`The UTC offset "${offsetText}" is not a valid \u00b1HH:MM offset.`);
    }
  } else if (hourText) {
    note = "The input had no Z or \u00b1HH:MM offset, so it was interpreted as UTC rather than your device timezone.";
  }

  const utcMs = Date.UTC(year, month - 1, day, hour, minute, second) + Math.round(fraction * 1000);
  const instantMs = utcMs - offsetMinutes * 60_000;
  if (!withinRange(instantMs)) {
    return failure(
      "This value is outside the range JavaScript Dates support (about 273,790 years either side of 1970), so it cannot be converted.",
    );
  }
  return { ok: true, instantMs, dialect: "iso", note };
}

function parseRfc2822(input: string): ParseResult {
  const parsed = new Date(input);
  if (Number.isNaN(parsed.getTime())) {
    return failure(
      'This is not a recognizable timestamp. Try an epoch number (1763462400), ISO 8601 (2026-11-18T10:40:00Z), or RFC 2822-style text ("Wed, 18 Nov 2026 10:00:00 +0000").',
    );
  }
  const instantMs = parsed.getTime();
  if (!withinRange(instantMs)) {
    return failure(
      "This value is outside the range JavaScript Dates support (about 273,790 years either side of 1970), so it cannot be converted.",
    );
  }
  return {
    ok: true,
    instantMs,
    dialect: "rfc2822",
    note: "Parsed with the browser's built-in Date parser; non-ISO formats like this one are engine-dependent and may parse differently in another browser.",
  };
}

type EpochUnit = "epoch-seconds" | "epoch-millis" | "epoch-micros";

function parseWithUnit(input: string, unit: EpochUnit): ParseResult {
  const match = EPOCH_RE.exec(input);
  if (!match) {
    return failure(
      `${DIALECT_LABELS[unit]} input must be a plain number, optionally negative. Received text that is not a bare number.`,
    );
  }
  const [, sign, integer, fraction] = match;
  return parseEpochNumber(integer, fraction, unit, sign ?? "");
}

/** Parse `input` in the given dialect; "auto" detects the dialect honestly. */
export function parseTimestamp(input: string, dialect: Dialect = "auto"): ParseResult {
  const trimmed = input.trim();
  if (trimmed === "") {
    return failure("Enter a timestamp: an epoch number, an ISO 8601 string, or RFC 2822-style text.");
  }

  if (dialect !== "auto") {
    if (dialect === "iso") return parseIso(trimmed);
    if (dialect === "rfc2822") return parseRfc2822(trimmed);
    return parseWithUnit(trimmed, dialect);
  }

  if (ISO_RE.test(trimmed)) return parseIso(trimmed);

  if (EPOCH_RE.test(trimmed)) {
    const digits = epochDigits(trimmed);
    const hasFraction = /\./.test(trimmed);
    if (hasFraction && digits > 10) {
      return failure(
        "Fractional epochs are supported for seconds only; this integer part is too long to be seconds. Trim the fraction or pick a unit manually.",
      );
    }
    if (digits >= 17) {
      return failure(
        "This number has 17 or more digits, which is too long to classify as seconds, milliseconds, or microseconds. Trim it or pick a unit manually.",
      );
    }
    let unit: "epoch-seconds" | "epoch-millis" | "epoch-micros";
    let note: string | null = null;
    if (digits <= 10) {
      unit = "epoch-seconds";
      note = digits === 10 ? null : "Detected as epoch seconds by digit count; pick a unit manually if that is wrong.";
    } else if (digits <= 13) {
      unit = "epoch-millis";
      note = digits === 13 ? null : "Detected as epoch milliseconds by digit count; pick a unit manually if that is wrong.";
    } else {
      unit = "epoch-micros";
      note = digits === 16 ? null : "Detected as epoch microseconds by digit count; this heuristic is honest but not certain, so pick a unit manually if that is wrong.";
    }
    const result = parseWithUnit(trimmed, unit);
    if (result.ok) return { ...result, note };
    return result;
  }

  return parseRfc2822(trimmed);
}

/**
 * Minutes between `timeZone` local time and UTC at `instantMs`, via Intl.
 * Deterministic for fixed-offset zones such as UTC or Etc/GMT-5.
 */
export function zoneOffsetMinutes(instantMs: number, timeZone: string): number {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const parts = formatter.formatToParts(new Date(instantMs));
  const value = (type: Intl.DateTimeFormatPartTypes): number => {
    const part = parts.find((candidate) => candidate.type === type);
    return part ? Number(part.value) : 0;
  };
  const asUtc = Date.UTC(
    value("year"),
    value("month") - 1,
    value("day"),
    value("hour") % 24,
    value("minute"),
    value("second"),
  );
  return Math.round((asUtc - instantMs) / 60_000);
}

function formatOffset(minutes: number): string {
  const sign = minutes < 0 ? "-" : "+";
  const abs = Math.abs(minutes);
  const hours = String(Math.floor(abs / 60)).padStart(2, "0");
  const mins = String(abs % 60).padStart(2, "0");
  return `${sign}${hours}:${mins}`;
}

export function isoInZone(instantMs: number, timeZone: string): string {
  const offset = zoneOffsetMinutes(instantMs, timeZone);
  const shifted = new Date(instantMs + offset * 60_000);
  const pad = (n: number, width = 2) => String(n).padStart(width, "0");
  return (
    `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(shifted.getUTCDate())}` +
    `T${pad(shifted.getUTCHours())}:${pad(shifted.getUTCMinutes())}:${pad(shifted.getUTCSeconds())}` +
    `.${pad(shifted.getUTCMilliseconds(), 3)}${formatOffset(offset)}`
  );
}

/**
 * Relative display such as "in 3 hours" / "2 days ago", bucketed through
 * Intl.RelativeTimeFormat. Both instants are explicit inputs.
 */
export function relativeFromNow(instantMs: number, nowMs: number, locale = "en"): string {
  const formatter = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  const diffSeconds = Math.round((instantMs - nowMs) / 1000);
  const absSeconds = Math.abs(diffSeconds);
  const buckets: readonly (readonly [Intl.RelativeTimeFormatUnit, number])[] = [
    ["year", 31_557_600],
    ["month", 2_629_800],
    ["week", 604_800],
    ["day", 86_400],
    ["hour", 3_600],
    ["minute", 60],
    ["second", 1],
  ];
  for (const [unit, size] of buckets) {
    if (absSeconds >= size) {
      return formatter.format(Math.round(diffSeconds / size), unit);
    }
  }
  return formatter.format(diffSeconds, "second");
}

export interface InstantViews {
  instantMs: number;
  epochSeconds: string;
  epochMillis: string;
  isoUtc: string;
  isoInZone: string;
  zoneOffsetLabel: string;
  localeFormat: string;
  relative: string;
}

/** All output formats for one instant. `nowMs` must be passed explicitly. */
export function describeInstant(
  instantMs: number,
  options: { timeZone: string; locale?: string; nowMs: number },
): InstantViews {
  const { timeZone, locale = "en-US", nowMs } = options;
  const offsetMinutes = zoneOffsetMinutes(instantMs, timeZone);
  return {
    instantMs,
    epochSeconds: secondsString(instantMs),
    epochMillis: String(instantMs),
    isoUtc: new Date(instantMs).toISOString(),
    isoInZone: isoInZone(instantMs, timeZone),
    zoneOffsetLabel: `UTC${formatOffset(offsetMinutes)}`,
    localeFormat: new Intl.DateTimeFormat(locale, {
      timeZone,
      dateStyle: "full",
      timeStyle: "long",
    }).format(instantMs),
    relative: relativeFromNow(instantMs, nowMs),
  };
}

/** The device's active IANA timezone, shown honestly in the UI. */
export function localTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

const FALLBACK_ZONES = [
  "UTC",
  "Etc/GMT-5",
  "Etc/GMT+5",
  "Europe/London",
  "Europe/Paris",
  "Asia/Kolkata",
  "Asia/Tokyo",
  "Australia/Sydney",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
] as const;

/**
 * The full IANA zone list when the runtime exposes Intl.supportedValuesOf,
 * otherwise a small fixed-offset and major-city fallback.
 */
export function supportedTimeZones(): string[] {
  try {
    const supported = (
      Intl as typeof Intl & { supportedValuesOf?: (key: string) => string[] }
    ).supportedValuesOf;
    const zones = supported?.("timeZone");
    if (Array.isArray(zones) && zones.length > 0) {
      return zones.includes("UTC") ? [...zones] : ["UTC", ...zones];
    }
  } catch {
    // fall through to the static list
  }
  return [...FALLBACK_ZONES];
}

export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}


