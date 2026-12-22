export interface CronField {
  raw: string;
  values: number[];
  isWildcard: boolean;
}

export interface ParsedCron {
  ok: true;
  expression: string;
  normalized: string;
  minute: CronField;
  hour: CronField;
  dayOfMonth: CronField;
  month: CronField;
  dayOfWeek: CronField;
}

export type CronParseResult = ParsedCron | { ok: false; error: string };

export interface CronRun {
  iso: string;
  local: string;
}

export interface CronNextOptions {
  count?: number;
  from?: Date | string | number;
  timeZone?: string;
}

export type CronNextResult =
  | { ok: true; runs: CronRun[]; note?: string }
  | { ok: false; error: string };

const ALIASES: Record<string, string> = {
  "@yearly": "0 0 1 1 *",
  "@annually": "0 0 1 1 *",
  "@monthly": "0 0 1 * *",
  "@weekly": "0 0 * * 0",
  "@daily": "0 0 * * *",
  "@midnight": "0 0 * * *",
  "@hourly": "0 * * * *",
};

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const MONTH_LOOKUP: Record<string, number> = {
  JAN: 1,
  FEB: 2,
  MAR: 3,
  APR: 4,
  MAY: 5,
  JUN: 6,
  JUL: 7,
  AUG: 8,
  SEP: 9,
  OCT: 10,
  NOV: 11,
  DEC: 12,
};

const DAY_LOOKUP: Record<string, number> = {
  SUN: 0,
  MON: 1,
  TUE: 2,
  WED: 3,
  THU: 4,
  FRI: 5,
  SAT: 6,
};

interface FieldSpec {
  label: string;
  min: number;
  max: number;
  names?: Record<string, number>;
}

const FIELD_SPECS: Record<"minute" | "hour" | "dayOfMonth" | "month" | "dayOfWeek", FieldSpec> = {
  minute: { label: "minute", min: 0, max: 59 },
  hour: { label: "hour", min: 0, max: 23 },
  dayOfMonth: { label: "day of month", min: 1, max: 31 },
  month: { label: "month", min: 1, max: 12, names: MONTH_LOOKUP },
  dayOfWeek: { label: "day of week", min: 0, max: 7, names: DAY_LOOKUP },
};

function parseField(
  raw: string,
  spec: FieldSpec,
): { ok: true; field: CronField } | { ok: false; error: string } {
  const text = raw.trim();
  if (text === "") return { ok: false, error: `The ${spec.label} field is empty.` };
  if (text === "*") {
    const values: number[] = [];
    for (let value = spec.min; value <= spec.max; value += 1) {
      values.push(spec.label === "day of week" && value === 7 ? 0 : value);
    }
    return {
      ok: true,
      field: {
        raw: text,
        isWildcard: true,
        values: Array.from(new Set(values)).sort((a, b) => a - b),
      },
    };
  }

  const values = new Set<number>();
  const terms = text.split(",");
  for (const rawTerm of terms) {
    if (rawTerm === "") return { ok: false, error: `Empty item in the ${spec.label} field.` };
    let term = rawTerm;
    if (spec.names) {
      term = term.replace(/[A-Za-z]{3}/g, (name) => {
        const mapped = spec.names?.[name.toUpperCase()];
        return mapped === undefined ? name : String(mapped);
      });
    }

    const stepParts = term.split("/");
    if (stepParts.length > 2) {
      return { ok: false, error: `Invalid step in the ${spec.label} field: ${rawTerm}.` };
    }
    const step = stepParts.length === 2 ? Number(stepParts[1]) : 1;
    if (!Number.isInteger(step) || step < 1) {
      return { ok: false, error: `The ${spec.label} step must be a positive whole number.` };
    }

    const base = stepParts[0];
    let start: number;
    let end: number;
    if (base === "*") {
      start = spec.min;
      end = spec.max;
    } else if (base.includes("-")) {
      const range = base.split("-");
      if (range.length !== 2 || range[0] === "" || range[1] === "") {
        return { ok: false, error: `Invalid range in the ${spec.label} field: ${rawTerm}.` };
      }
      start = Number(range[0]);
      end = Number(range[1]);
    } else {
      start = Number(base);
      end = stepParts.length === 2 ? spec.max : start;
    }

    if (!Number.isInteger(start) || !Number.isInteger(end)) {
      return { ok: false, error: `Invalid number in the ${spec.label} field: ${rawTerm}.` };
    }
    if (start < spec.min || start > spec.max || end < spec.min || end > spec.max) {
      return {
        ok: false,
        error: `The ${spec.label} field must stay between ${spec.min} and ${spec.max}.`,
      };
    }
    if (start > end) {
      return { ok: false, error: `The ${spec.label} range must start before it ends.` };
    }

    for (let value = start; value <= end; value += step) {
      values.add(spec.label === "day of week" && value === 7 ? 0 : value);
    }
  }

  if (values.size === 0) {
    return { ok: false, error: `The ${spec.label} field has no usable values.` };
  }
  return {
    ok: true,
    field: {
      raw: text,
      isWildcard: false,
      values: Array.from(values).sort((a, b) => a - b),
    },
  };
}

export function parseCron(expression: string): CronParseResult {
  const input = expression.trim();
  if (input === "") return { ok: false, error: "Enter a cron expression." };

  let working = input;
  if (working.startsWith("@")) {
    const alias = ALIASES[working.toLowerCase()];
    if (!alias) {
      return { ok: false, error: `Unknown cron alias: ${working}.` };
    }
    working = alias;
  }

  const parts = working.split(/\s+/).filter(Boolean);
  if (parts.length !== 5) {
    return {
      ok: false,
      error: "Standard cron needs exactly five fields: minute, hour, day of month, month, day of week.",
    };
  }

  const minute = parseField(parts[0] ?? "", FIELD_SPECS.minute);
  if (!minute.ok) return minute;
  const hour = parseField(parts[1] ?? "", FIELD_SPECS.hour);
  if (!hour.ok) return hour;
  const dayOfMonth = parseField(parts[2] ?? "", FIELD_SPECS.dayOfMonth);
  if (!dayOfMonth.ok) return dayOfMonth;
  const month = parseField(parts[3] ?? "", FIELD_SPECS.month);
  if (!month.ok) return month;
  const dayOfWeek = parseField(parts[4] ?? "", FIELD_SPECS.dayOfWeek);
  if (!dayOfWeek.ok) return dayOfWeek;

  return {
    ok: true,
    expression: input,
    normalized: [
      minute.field.raw,
      hour.field.raw,
      dayOfMonth.field.raw,
      month.field.raw,
      dayOfWeek.field.raw,
    ].join(" "),
    minute: minute.field,
    hour: hour.field,
    dayOfMonth: dayOfMonth.field,
    month: month.field,
    dayOfWeek: dayOfWeek.field,
  };
}

function nameList(values: number[], names: string[]): string {
  return values.map((value) => names[value] ?? String(value)).join(", ");
}

function numericList(values: number[]): string {
  return values.length <= 1 ? String(values[0] ?? "") : values.join(", ");
}

function numericRange(values: number[]): string {
  if (values.length === 0) return "";
  const sorted = [...values].sort((a, b) => a - b);
  const consecutive = sorted.every((value, index) => index === 0 || value === (sorted[index - 1] ?? 0) + 1);
  if (consecutive && sorted.length > 2) {
    return `${sorted[0]} through ${sorted[sorted.length - 1]}`;
  }
  return numericList(sorted);
}

function dayRange(values: number[]): string {
  const sorted = [...values].sort((a, b) => a - b);
  const consecutive = sorted.every((value, index) => index === 0 || value === (sorted[index - 1] ?? 0) + 1);
  if (consecutive && sorted.length > 1) {
    return `${DAY_NAMES[sorted[0] ?? 0]} through ${DAY_NAMES[sorted[sorted.length - 1] ?? 0]}`;
  }
  return nameList(sorted, DAY_NAMES);
}

function monthRange(values: number[]): string {
  const sorted = [...values].sort((a, b) => a - b);
  const consecutive = sorted.every((value, index) => index === 0 || value === (sorted[index - 1] ?? 0) + 1);
  if (consecutive && sorted.length > 2) {
    return `${MONTH_NAMES[(sorted[0] ?? 1) - 1]} through ${MONTH_NAMES[(sorted[sorted.length - 1] ?? 1) - 1]}`;
  }
  return sorted.map((value) => MONTH_NAMES[value - 1] ?? String(value)).join(", ");
}

function stepDescription(raw: string, unit: string): string | null {
  const match = /^\*\/(\d+)$/.exec(raw);
  if (match) return `every ${match[1]} ${unit}`;
  const range = /^(\d+)-(\d+)\/(\d+)$/.exec(raw);
  if (range) return `every ${range[3]} ${unit} from ${range[1]} through ${range[2]}`;
  return null;
}

export function explainCron(parsed: ParsedCron): string {
  const minute = parsed.minute.isWildcard
    ? "every minute"
    : stepDescription(parsed.minute.raw, "minutes") ?? `at minute ${numericList(parsed.minute.values)}`;
  const hour = parsed.hour.isWildcard
    ? "every hour"
    : stepDescription(parsed.hour.raw, "hours") ?? `at hour ${numericList(parsed.hour.values)}`;

  let day: string;
  if (parsed.dayOfMonth.isWildcard && parsed.dayOfWeek.isWildcard) {
    day = "every day";
  } else if (parsed.dayOfMonth.isWildcard) {
    day = `on ${dayRange(parsed.dayOfWeek.values)}`;
  } else if (parsed.dayOfWeek.isWildcard) {
    day = `on day ${numericRange(parsed.dayOfMonth.values)} of the month`;
  } else {
    day = `when day-of-month is ${numericRange(parsed.dayOfMonth.values)} or day-of-week is ${dayRange(parsed.dayOfWeek.values)}`;
  }

  const parts = [minute, hour, day];
  if (!parsed.month.isWildcard) parts.push(`in ${monthRange(parsed.month.values)}`);
  const sentence = parts.join(", ");
  return `${sentence.charAt(0).toUpperCase()}${sentence.slice(1)}.`;
}

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  const cached = formatterCache.get(timeZone);
  if (cached) return cached;
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  formatterCache.set(timeZone, formatter);
  return formatter;
}

interface LocalParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

function localParts(ms: number, timeZone: string): LocalParts {
  const map: Record<string, number> = {};
  for (const part of formatterFor(timeZone).formatToParts(new Date(ms))) {
    if (part.type !== "literal") map[part.type] = Number(part.value);
  }
  return {
    year: map.year ?? 0,
    month: map.month ?? 1,
    day: map.day ?? 1,
    hour: map.hour ?? 0,
    minute: map.minute ?? 0,
    second: map.second ?? 0,
  };
}

function offsetMinutes(ms: number, timeZone: string): number {
  const parts = localParts(ms, timeZone);
  const asLocal = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  return (asLocal - ms) / 60_000;
}

function localToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZone: string,
): number | null {
  const target = Date.UTC(year, month - 1, day, hour, minute, 0);
  let guess = target;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const offset = offsetMinutes(guess, timeZone);
    const candidate = Math.round(target - offset * 60_000);
    if (candidate === guess) break;
    guess = candidate;
  }
  const check = localParts(guess, timeZone);
  if (
    check.year !== year ||
    check.month !== month ||
    check.day !== day ||
    check.hour !== hour ||
    check.minute !== minute
  ) {
    return null;
  }
  return guess;
}

function localLabel(ms: number, timeZone: string): string {
  const parts = localParts(ms, timeZone);
  const pad = (value: number): string => String(value).padStart(2, "0");
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)} ${pad(parts.hour)}:${pad(parts.minute)} (${timeZone})`;
}

export function nextCronRuns(
  expression: string,
  options: CronNextOptions = {},
): CronNextResult {
  const parsed = parseCron(expression);
  if (!parsed.ok) return parsed;

  const count = Math.max(1, Math.min(20, options.count ?? 5));
  const timeZone = options.timeZone?.trim() || "UTC";
  try {
    formatterFor(timeZone);
  } catch {
    return { ok: false, error: `Unknown time zone: ${timeZone}.` };
  }

  const from =
    options.from instanceof Date
      ? new Date(options.from.getTime())
      : new Date(options.from ?? Date.now());
  if (Number.isNaN(from.getTime())) {
    return { ok: false, error: "The reference time is invalid." };
  }
  const fromMs = from.getTime();
  const start = localParts(fromMs, timeZone);
  const runs: CronRun[] = [];
  const MAX_SEARCH_DAYS = 36_600;

  for (let offset = 0; offset < MAX_SEARCH_DAYS && runs.length < count; offset += 1) {
    const civil = new Date(Date.UTC(start.year, start.month - 1, start.day + offset));
    const year = civil.getUTCFullYear();
    const month = civil.getUTCMonth() + 1;
    const day = civil.getUTCDate();
    if (!parsed.month.values.includes(month)) continue;

    const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
    const domMatch = parsed.dayOfMonth.values.includes(day);
    const dowMatch = parsed.dayOfWeek.values.includes(weekday);
    const bothRestricted = !parsed.dayOfMonth.isWildcard && !parsed.dayOfWeek.isWildcard;
    const dayMatches = bothRestricted ? domMatch || dowMatch : domMatch && dowMatch;
    if (!dayMatches) continue;

    for (const hour of parsed.hour.values) {
      for (const minute of parsed.minute.values) {
        const instant = localToUtc(year, month, day, hour, minute, timeZone);
        if (instant === null || instant <= fromMs) continue;
        const iso = new Date(instant).toISOString();
        if (runs.some((run) => run.iso === iso)) continue;
        runs.push({ iso, local: localLabel(instant, timeZone) });
        if (runs.length >= count) break;
      }
      if (runs.length >= count) break;
    }
  }

  if (runs.length === 0) {
    return {
      ok: false,
      error: "No matching run was found in the next 100 years. Check for an impossible date such as February 31.",
    };
  }
  if (runs.length < count) {
    return {
      ok: true,
      runs,
      note: `Only ${runs.length} matching run${runs.length === 1 ? "" : "s"} found in the search window.`,
    };
  }
  return { ok: true, runs };
}