import type {
  ConvertFailureKind,
  ConvertLocalResult,
  ConvertRow,
  DstResolution,
  OverlapOptions,
  OverlapSlot,
  ZonedTimeResult,
} from "./types";

export const DEFAULT_OVERLAP_START_HOUR = 9;
export const DEFAULT_OVERLAP_END_HOUR = 17;
export const DEFAULT_OVERLAP_STEP_MINUTES = 60;
export const MAX_SELECTED_ZONES = 8;

export const DEFAULT_ZONES = [
  "UTC",
  "America/New_York",
  "Europe/London",
  "Europe/Berlin",
  "Asia/Kolkata",
  "Asia/Tokyo",
  "Australia/Sydney",
] as const;

export const DEFAULT_SELECTED_ZONES = [
  "America/New_York",
  "Europe/London",
  "Europe/Berlin",
  "Asia/Tokyo",
] as const;

export const DST_POLICY_SUMMARY =
  "Nonexistent local times (spring-forward gaps) are shifted forward by the gap length. Ambiguous local times (fall-back overlaps) resolve to the earlier occurrence, before the clock change.";

export const OVERLAP_ALGORITHM_SUMMARY =
  "Scans the UTC day of the chosen date from 00:00 in fixed steps and keeps slots where every selected zone's local clock lies inside the working-hours window [start, end).";

const FALLBACK_TIME_ZONES = [
  "UTC",
  "Pacific/Honolulu",
  "America/Anchorage",
  "America/Los_Angeles",
  "America/Denver",
  "America/Chicago",
  "America/New_York",
  "America/Toronto",
  "America/Mexico_City",
  "America/Sao_Paulo",
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "Europe/Madrid",
  "Europe/Moscow",
  "Africa/Lagos",
  "Africa/Cairo",
  "Africa/Johannesburg",
  "Asia/Dubai",
  "Asia/Kolkata",
  "Asia/Kathmandu",
  "Asia/Bangkok",
  "Asia/Shanghai",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Asia/Seoul",
  "Australia/Perth",
  "Australia/Sydney",
  "Pacific/Auckland",
  "Pacific/Chatham",
] as const;

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^(\d{2}):(\d{2})$/;
const MAX_INSTANT_MS = 8_640_000_000_000_000;
const TRANSITION_SCAN_HOURS = [-36, -12, 0, 12, 36] as const;

interface DateParts {
  year: number;
  month: number;
  day: number;
}

interface TimeParts {
  hour: number;
  minute: number;
}

interface WallParts extends DateParts {
  hour: number;
  minute: number;
  second: number;
}

const numericFormatters = new Map<string, Intl.DateTimeFormat>();
const descriptionFormatters = new Map<string, Intl.DateTimeFormat>();

function getNumericFormatter(timeZone: string): Intl.DateTimeFormat {
  const cached = numericFormatters.get(timeZone);
  if (cached) return cached;
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    calendar: "gregory",
    numberingSystem: "latn",
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  numericFormatters.set(timeZone, formatter);
  return formatter;
}

function getDescriptionFormatter(timeZone: string): Intl.DateTimeFormat {
  const cached = descriptionFormatters.get(timeZone);
  if (cached) return cached;
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    calendar: "gregory",
    numberingSystem: "latn",
    hourCycle: "h23",
    weekday: "long",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZoneName: "short",
  });
  descriptionFormatters.set(timeZone, formatter);
  return formatter;
}

function pad(value: number, width = 2): string {
  return String(value).padStart(width, "0");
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

function parseDateParts(value: string): DateParts | null {
  const match = DATE_RE.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12) return null;
  if (day < 1 || day > daysInMonth(year, month)) return null;
  return { year, month, day };
}

function parseTimeParts(value: string): TimeParts | null {
  const match = TIME_RE.exec(value);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return { hour, minute };
}

function utcFromParts(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  millisecond = 0,
): number {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(hour, minute, second, millisecond);
  return date.getTime();
}

function wallToUtcMs(parts: WallParts): number {
  return utcFromParts(parts.year, parts.month, parts.day, parts.hour, parts.minute, parts.second, 0);
}

function partValue(parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes): string {
  const match = parts.find((part) => part.type === type);
  return match ? match.value : "";
}

function partsToWall(parts: Intl.DateTimeFormatPart[]): WallParts {
  const rawHour = Number(partValue(parts, "hour"));
  return {
    year: Number(partValue(parts, "year")),
    month: Number(partValue(parts, "month")),
    day: Number(partValue(parts, "day")),
    hour: rawHour === 24 ? 0 : rawHour,
    minute: Number(partValue(parts, "minute")),
    second: Number(partValue(parts, "second")),
  };
}

function getWallParts(utcDateMs: number, timeZone: string): WallParts {
  const parts = getNumericFormatter(timeZone).formatToParts(new Date(utcDateMs));
  return partsToWall(parts);
}

function localDayNumber(parts: DateParts): number {
  return Math.round(Date.UTC(parts.year, parts.month - 1, parts.day) / 86_400_000);
}

/** List IANA zone identifiers, using Intl.supportedValuesOf when exposed. */
export function listTimeZones(): string[] {
  try {
    const intl = Intl as typeof Intl & { supportedValuesOf?: (key: string) => string[] };
    if (typeof intl.supportedValuesOf === "function") {
      const zones = intl.supportedValuesOf("timeZone");
      if (Array.isArray(zones) && zones.length > 0) {
        return zones.includes("UTC") ? [...zones] : ["UTC", ...zones];
      }
    }
  } catch {
    // Fall through to the curated list when supportedValuesOf is unavailable.
  }
  return [...FALLBACK_TIME_ZONES];
}

export function isValidTimeZone(timeZone: string): boolean {
  if (typeof timeZone !== "string" || timeZone.trim() === "") return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

/**
 * Offset of `timeZone` from UTC at `utcDateMs`, in minutes east of UTC.
 * Positive for zones ahead of UTC (Asia/Kolkata returns 330), negative for
 * zones behind (America/New_York returns -300 in winter).
 */
export function getOffsetMinutes(utcDateMs: number, timeZone: string): number {
  const wall = getWallParts(utcDateMs, timeZone);
  const asUtc = wallToUtcMs(wall);
  return Math.round((asUtc - utcDateMs) / 60_000);
}

export function formatOffsetLabel(offsetMinutes: number): string {
  const sign = offsetMinutes < 0 ? "-" : "+";
  const abs = Math.abs(offsetMinutes);
  const hours = pad(Math.floor(abs / 60));
  const minutes = pad(abs % 60);
  return `GMT${sign}${hours}:${minutes}`;
}

function wallMatches(
  instantMs: number,
  date: DateParts,
  time: TimeParts,
  timeZone: string,
): boolean {
  const wall = getWallParts(instantMs, timeZone);
  return (
    wall.year === date.year &&
    wall.month === date.month &&
    wall.day === date.day &&
    wall.hour === time.hour &&
    wall.minute === time.minute &&
    wall.second === 0
  );
}

/**
 * Convert a wall-clock date and time in `timeZone` to a UTC instant in ms.
 * DST gaps: the result is shifted forward by the gap length.
 * DST overlaps: the earlier instant (before the fall-back clock change) wins.
 */
export function zonedTimeToUtc(
  dateStr: string,
  timeStr: string,
  timeZone: string,
): ZonedTimeResult {
  const date = parseDateParts(dateStr);
  if (!date) {
    return { ok: false, message: "Date must be a real calendar date in YYYY-MM-DD format." };
  }
  const time = parseTimeParts(timeStr);
  if (!time) {
    return { ok: false, message: "Time must be a valid 24-hour time in HH:mm format." };
  }
  if (!isValidTimeZone(timeZone)) {
    return { ok: false, message: `"${timeZone}" is not a recognized IANA timezone.` };
  }

  const wallMs = utcFromParts(date.year, date.month, date.day, time.hour, time.minute, 0, 0);
  if (!Number.isFinite(wallMs) || Math.abs(wallMs) > MAX_INSTANT_MS - 3 * 86_400_000) {
    return { ok: false, message: "This date and time are outside the range the runtime can represent." };
  }

  const offsets = new Set<number>();
  for (const hours of TRANSITION_SCAN_HOURS) {
    offsets.add(getOffsetMinutes(wallMs + hours * 3_600_000, timeZone));
  }

  let guess = wallMs;
  for (let step = 0; step < 3; step += 1) {
    const offset = getOffsetMinutes(guess, timeZone);
    offsets.add(offset);
    const candidate = wallMs - offset * 60_000;
    if (candidate === guess) break;
    guess = candidate;
  }
  offsets.add(getOffsetMinutes(guess, timeZone));

  const matches: number[] = [];
  for (const offset of offsets) {
    const candidate = wallMs - offset * 60_000;
    if (!matches.includes(candidate) && wallMatches(candidate, date, time, timeZone)) {
      matches.push(candidate);
    }
  }
  matches.sort((a, b) => a - b);

  if (matches.length === 1) {
    const ms = matches[0] ?? wallMs;
    return { ok: true, ms, resolution: "exact" };
  }
  if (matches.length > 1) {
    const earlier = matches[0] ?? wallMs;
    return { ok: true, ms: earlier, resolution: "ambiguous" };
  }

  const sortedOffsets = [...offsets].sort((a, b) => a - b);
  const preTransitionOffset = sortedOffsets[0] ?? 0;
  const shifted = wallMs - preTransitionOffset * 60_000;
  return { ok: true, ms: shifted, resolution: "nonexistent" };
}

/**
 * Convert an instant into one row per zone. The first zone is the base:
 * `dayDelta` is the local calendar-day difference relative to that base date.
 * Invalid zones cause an Intl RangeError; callers should validate first.
 */
export function convertInstant(instantMs: number, zones: readonly string[]): ConvertRow[] {
  if (!Number.isFinite(instantMs) || Math.abs(instantMs) > MAX_INSTANT_MS) {
    throw new RangeError("Instant is outside the range supported by JavaScript Dates.");
  }
  if (zones.length === 0) return [];

  const baseZone = zones[0] ?? "UTC";
  const baseParts = getDescriptionFormatter(baseZone).formatToParts(new Date(instantMs));
  const baseWall = partsToWall(baseParts);
  const baseDay = localDayNumber(baseWall);

  return zones.map((timeZone) => {
    const parts =
      timeZone === baseZone
        ? baseParts
        : getDescriptionFormatter(timeZone).formatToParts(new Date(instantMs));
    const wall = timeZone === baseZone ? baseWall : partsToWall(parts);
    const asUtc = wallToUtcMs(wall);
    const offsetMinutes = Math.round((asUtc - instantMs) / 60_000);
    const rawAbbreviation = partValue(parts, "timeZoneName");
    return {
      timeZone,
      localDate: `${pad(wall.year, 4)}-${pad(wall.month)}-${pad(wall.day)}`,
      localTime: `${pad(wall.hour)}:${pad(wall.minute)}`,
      weekday: partValue(parts, "weekday"),
      offsetLabel: formatOffsetLabel(offsetMinutes),
      offsetMinutes,
      dayDelta: localDayNumber(wall) - baseDay,
      abbreviation: rawAbbreviation === "" ? null : rawAbbreviation,
    };
  });
}

function failure(kind: ConvertFailureKind, message: string): ConvertLocalResult {
  return { ok: false, kind, message };
}

/**
 * Convert a base wall time to an instant and describe it across `zones`.
 * The base zone is always the first row, followed by unique selected zones.
 */
export function convertLocal(
  dateStr: string,
  timeStr: string,
  baseZone: string,
  zones: readonly string[],
): ConvertLocalResult {
  if (!isValidTimeZone(baseZone)) {
    return failure("invalid-zone", `"${baseZone}" is not a recognized IANA timezone.`);
  }
  const invalidZone = zones.find((zone) => !isValidTimeZone(zone));
  if (invalidZone !== undefined) {
    return failure("invalid-zone", `"${invalidZone}" is not a recognized IANA timezone.`);
  }
  if (!parseDateParts(dateStr)) {
    return failure("invalid-input", "Date must be a real calendar date in YYYY-MM-DD format.");
  }
  if (!parseTimeParts(timeStr)) {
    return failure("invalid-time", "Time must be a valid 24-hour time in HH:mm format.");
  }

  const resolved = zonedTimeToUtc(dateStr, timeStr, baseZone);
  if (!resolved.ok) {
    return failure("invalid-input", resolved.message);
  }

  const ordered: string[] = [baseZone];
  for (const zone of zones) {
    if (!ordered.includes(zone)) ordered.push(zone);
  }
  const rows = convertInstant(resolved.ms, ordered);
  const base = rows[0];
  if (!base) {
    return failure("invalid-input", "Unable to convert this date, time, and timezone.");
  }

  const warnings: string[] = [];
  const resolution: DstResolution = resolved.resolution;
  if (resolution === "ambiguous") {
    warnings.push(
      `${timeStr} on ${dateStr} occurs twice in ${baseZone} because of a daylight-saving fall-back. The earlier occurrence (before the clock change) was used.`,
    );
  } else if (resolution === "nonexistent") {
    warnings.push(
      `${timeStr} on ${dateStr} does not exist in ${baseZone} because of a daylight-saving spring-forward gap. It was shifted forward to ${base.localTime} on ${base.localDate}.`,
    );
  }

  return {
    ok: true,
    instantMs: resolved.ms,
    base,
    rows,
    warnings,
  };
}

function formatUtcClock(totalMinutes: number): string {
  const normalized = ((totalMinutes % 1440) + 1440) % 1440;
  return `${pad(Math.floor(normalized / 60))}:${pad(normalized % 60)}`;
}

function formatUtcRange(startMinute: number, stepMinutes: number): string {
  return `${formatUtcClock(startMinute)}-${formatUtcClock(startMinute + stepMinutes)} UTC`;
}

/**
 * Find UTC start instants on `dateStr` where every zone's local clock is in
 * [startHour, endHour). Scans 00:00 UTC through 23:59 UTC in stepMinutes
 * increments; the default 60-minute step is sufficient for hourly meetings
 * because local minute checks account for 30- and 45-minute offsets.
 * The returned labels describe the slot length as the scan step.
 */
export function findOverlaps(
  dateStr: string,
  zones: readonly string[],
  options: OverlapOptions = {},
): OverlapSlot[] {
  const date = parseDateParts(dateStr);
  if (!date || zones.length === 0) return [];
  if (zones.some((zone) => !isValidTimeZone(zone))) return [];

  const startHour = options.startHour ?? DEFAULT_OVERLAP_START_HOUR;
  const endHour = options.endHour ?? DEFAULT_OVERLAP_END_HOUR;
  const stepMinutes = options.stepMinutes ?? DEFAULT_OVERLAP_STEP_MINUTES;
  if (
    !Number.isInteger(startHour) ||
    !Number.isInteger(endHour) ||
    startHour < 0 ||
    endHour > 24 ||
    endHour <= startHour
  ) {
    return [];
  }
  if (!Number.isInteger(stepMinutes) || stepMinutes <= 0 || stepMinutes > 1440) {
    return [];
  }

  const dayStart = utcFromParts(date.year, date.month, date.day, 0, 0, 0, 0);
  const startMinute = startHour * 60;
  const endMinute = endHour * 60;
  const slots: OverlapSlot[] = [];

  for (let minuteOfDay = 0; minuteOfDay < 1440; minuteOfDay += stepMinutes) {
    const ms = dayStart + minuteOfDay * 60_000;
    let allInside = true;
    for (const zone of zones) {
      const wall = getWallParts(ms, zone);
      const localMinute = wall.hour * 60 + wall.minute;
      if (localMinute < startMinute || localMinute >= endMinute) {
        allInside = false;
        break;
      }
    }
    if (allInside) {
      slots.push({
        utcIso: new Date(ms).toISOString(),
        ms,
        label: formatUtcRange(minuteOfDay, stepMinutes),
      });
    }
  }

  return slots;
}