export type LogFormat = "json" | "combined" | "syslog" | "generic";
export type LogLevel = "debug" | "info" | "warn" | "error" | "fatal";
export type FormatChoice = "auto" | LogFormat;
export type StatusClass = "2xx" | "3xx" | "4xx" | "5xx";

export interface LogRow {
  timestamp?: string;
  level?: LogLevel;
  ip?: string;
  method?: string;
  path?: string;
  status?: number;
  bytes?: number;
  message: string;
  raw: string;
  format: LogFormat;
}

export interface LogStats {
  total: number;
  formats: Record<LogFormat, number>;
  levels: Record<LogLevel, number>;
  statusClasses: Record<StatusClass, number>;
  timeRange: { start: string; end: string } | null;
}

export interface RowCap<T> {
  rows: T[];
  total: number;
  truncated: boolean;
  limit: number;
}

export const MAX_TABLE_ROWS = 5000;

export const CSV_COLUMNS = [
  "format",
  "timestamp",
  "level",
  "ip",
  "method",
  "path",
  "status",
  "bytes",
  "message",
] as const;

const JSON_LEVEL_KEYS = ["level", "severity", "lvl", "loglevel", "log_level"];
const JSON_MESSAGE_KEYS = ["msg", "message", "text"];
const JSON_TIME_KEYS = [
  "time",
  "timestamp",
  "ts",
  "@timestamp",
  "datetime",
  "date",
];

const COMBINED_RE =
  /^(\S+)\s+\S+\s+\S+\s+\[([^\]]+)\]\s+"([^"]*)"\s+(\d{3})\s+(\d+|-)(?:\s+"([^"]*)"\s+"([^"]*)")?\s*$/;

const SYSLOG_RE =
  /^([A-Z][a-z]{2})\s+(\d{1,2})\s+(\d{2}:\d{2}:\d{2})\s+(\S+)\s+([^\s:[\]]+)(?:\[(\d+)\])?:\s?([\s\S]*)$/;

const GENERIC_LEVEL_RE =
  /^\s*\[?(trace|debug|info|information|warn|warning|error|err|fatal|critical|crit|emerg|alert|panic)\]?(?:\s*[:|]\s*|\s+-\s+|\s+)([\s\S]*)$/i;

const LEVEL_PREFIX_RE =
  /^\s*\[?(trace|debug|info|information|warn|warning|error|err|fatal|critical|crit|emerg|alert|panic)\]?(?:\s|:|$)/i;

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_DATETIME_RE =
  /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,9})?)?(Z|[+-]\d{2}:?\d{2})$/;
const CLF_RE =
  /^(\d{2})\/([A-Za-z]{3})\/(\d{4}):(\d{2}):(\d{2}):(\d{2})\s+([+-])(\d{2})(\d{2})$/;

const LEVEL_NAMES: Record<string, LogLevel> = {
  trace: "debug",
  debug: "debug",
  info: "info",
  information: "info",
  informational: "info",
  notice: "info",
  warn: "warn",
  warning: "warn",
  error: "error",
  err: "error",
  fatal: "fatal",
  critical: "fatal",
  crit: "fatal",
  emerg: "fatal",
  emergency: "fatal",
  alert: "fatal",
  panic: "fatal",
};

const MONTHS: Record<string, number> = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function findKey(
  record: Record<string, unknown>,
  candidates: readonly string[],
): string | undefined {
  const lowered = new Map(
    Object.keys(record).map((key) => [key.toLowerCase(), key] as const),
  );
  for (const candidate of candidates) {
    const actual = lowered.get(candidate);
    if (actual !== undefined) return actual;
  }
  return undefined;
}

function hasAnyKey(
  record: Record<string, unknown>,
  candidates: readonly string[],
): boolean {
  return findKey(record, candidates) !== undefined;
}

function scalarText(value: unknown): string | undefined {
  if (typeof value === "string") return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return undefined;
}

function genericRow(raw: string): LogRow {
  const match = GENERIC_LEVEL_RE.exec(raw.trim());
  if (match) {
    const level = normalizeLevel(match[1]);
    const rest = (match[2] ?? "").trim();
    return {
      level,
      message: rest.length > 0 ? rest : raw,
      raw,
      format: "generic",
    };
  }
  return { message: raw, raw, format: "generic" };
}

function parseJsonRow(raw: string): LogRow | null {
  const text = raw.trim();
  if (!text.startsWith("{")) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isPlainObject(parsed)) return null;
  if (
    !hasAnyKey(parsed, JSON_LEVEL_KEYS) &&
    !hasAnyKey(parsed, JSON_MESSAGE_KEYS) &&
    !hasAnyKey(parsed, JSON_TIME_KEYS)
  ) {
    return null;
  }

  const levelKey = findKey(parsed, JSON_LEVEL_KEYS);
  const messageKey = findKey(parsed, JSON_MESSAGE_KEYS);
  const timeKey = findKey(parsed, JSON_TIME_KEYS);

  const timestamp = timeKey === undefined ? undefined : scalarText(parsed[timeKey]);
  const message = messageKey === undefined ? undefined : scalarText(parsed[messageKey]);

  return {
    timestamp: timestamp !== undefined && timestamp !== "" ? timestamp : undefined,
    level: levelKey === undefined ? undefined : normalizeLevel(parsed[levelKey]),
    message: message !== undefined ? message : raw,
    raw,
    format: "json",
  };
}

function parseCombinedRow(raw: string): LogRow | null {
  const match = COMBINED_RE.exec(raw.trim());
  if (!match) return null;

  const request = match[3] ?? "";
  const parts = request === "-" ? [] : request.split(/\s+/).filter(Boolean);
  const method = parts[0];
  const path = parts[1];
  const status = Number.parseInt(match[4] ?? "", 10);
  const bytesText = match[5] ?? "-";
  const bytes = bytesText === "-" ? undefined : Number.parseInt(bytesText, 10);

  return {
    timestamp: match[2],
    ip: match[1],
    method,
    path,
    status: Number.isFinite(status) ? status : undefined,
    bytes: bytes !== undefined && Number.isFinite(bytes) ? bytes : undefined,
    message: request.length > 0 && request !== "-" ? request : raw,
    raw,
    format: "combined",
  };
}

function parseSyslogRow(raw: string): LogRow | null {
  const match = SYSLOG_RE.exec(raw.trim());
  if (!match) return null;

  const day = (match[2] ?? "").padStart(2, "0");
  const message = match[7] ?? "";
  const timestamp = `${match[1]} ${day} ${match[3]}`;

  return {
    timestamp,
    level: detectLevelPrefix(message),
    message,
    raw,
    format: "syslog",
  };
}

function detectLevelPrefix(text: string): LogLevel | undefined {
  const match = LEVEL_PREFIX_RE.exec(text);
  return match ? normalizeLevel(match[1]) : undefined;
}

export function normalizeLevel(value: unknown): LogLevel | undefined {
  if (typeof value === "number" && Number.isFinite(value)) {
    if (value >= 60) return "fatal";
    if (value >= 50) return "error";
    if (value >= 40) return "warn";
    if (value >= 30) return "info";
    if (value >= 10) return "debug";
    return undefined;
  }
  if (typeof value !== "string") return undefined;

  const key = value.trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (/^\d+$/.test(key)) return normalizeLevel(Number.parseInt(key, 10));
  return LEVEL_NAMES[key];
}

export function detectLogFormat(raw: string): LogFormat {
  if (parseJsonRow(raw)) return "json";
  if (COMBINED_RE.test(raw.trim())) return "combined";
  if (SYSLOG_RE.test(raw.trim())) return "syslog";
  return "generic";
}

export function parseLogLine(
  raw: string,
  choice: FormatChoice = "auto",
): LogRow {
  if (choice === "json") return parseJsonRow(raw) ?? genericRow(raw);
  if (choice === "combined") return parseCombinedRow(raw) ?? genericRow(raw);
  if (choice === "syslog") return parseSyslogRow(raw) ?? genericRow(raw);
  if (choice === "generic") return genericRow(raw);

  return (
    parseJsonRow(raw) ??
    parseCombinedRow(raw) ??
    parseSyslogRow(raw) ??
    genericRow(raw)
  );
}

export function parseLogLines(
  text: string,
  options: { format?: FormatChoice } = {},
): LogRow[] {
  if (!text) return [];
  const source = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const choice = options.format ?? "auto";
  const rows: LogRow[] = [];

  for (const line of source.split(/\r\n|\n|\r/)) {
    if (line.trim() === "") continue;
    rows.push(parseLogLine(line, choice));
  }
  return rows;
}

function validUtcParts(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
): number | undefined {
  if (month < 0 || month > 11 || day < 1 || day > 31) return undefined;
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return undefined;
  if (second < 0 || second > 59) return undefined;

  const ms = Date.UTC(year, month, day, hour, minute, second);
  const date = new Date(ms);
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month ||
    date.getUTCDate() !== day ||
    date.getUTCHours() !== hour ||
    date.getUTCMinutes() !== minute ||
    date.getUTCSeconds() !== second
  ) {
    return undefined;
  }
  return ms;
}

export function parseTimestamp(value: string): number | undefined {
  const text = value.trim();

  const dateOnly = ISO_DATE_RE.exec(text);
  if (dateOnly) {
    return validUtcParts(
      Number(dateOnly[1]),
      Number(dateOnly[2]) - 1,
      Number(dateOnly[3]),
      0,
      0,
      0,
    );
  }

  const iso = ISO_DATETIME_RE.exec(text);
  if (iso) {
    const year = Number(iso[1]);
    const month = Number(iso[2]) - 1;
    const day = Number(iso[3]);
    const hour = Number(iso[4]);
    const minute = Number(iso[5]);
    const second = iso[6] === undefined ? 0 : Number(iso[6]);
    if (validUtcParts(year, month, day, hour, minute, second) === undefined) {
      return undefined;
    }
    const normalized = text.replace(" ", "T");
    const ms = Date.parse(normalized);
    return Number.isFinite(ms) ? ms : undefined;
  }

  const clf = CLF_RE.exec(text);
  if (clf) {
    const month = MONTHS[(clf[2] ?? "").toLowerCase()];
    if (month === undefined) return undefined;
    const offsetHour = Number(clf[8]);
    const offsetMinute = Number(clf[9]);
    if (offsetHour > 23 || offsetMinute > 59) return undefined;

    const localAsUtc = validUtcParts(
      Number(clf[3]),
      month,
      Number(clf[1]),
      Number(clf[4]),
      Number(clf[5]),
      Number(clf[6]),
    );
    if (localAsUtc === undefined) return undefined;

    const offsetMs = (offsetHour * 60 + offsetMinute) * 60 * 1000;
    return clf[7] === "+" ? localAsUtc - offsetMs : localAsUtc + offsetMs;
  }

  return undefined;
}

export function computeLogStats(rows: readonly LogRow[]): LogStats {
  const formats: Record<LogFormat, number> = {
    json: 0,
    combined: 0,
    syslog: 0,
    generic: 0,
  };
  const levels: Record<LogLevel, number> = {
    debug: 0,
    info: 0,
    warn: 0,
    error: 0,
    fatal: 0,
  };
  const statusClasses: Record<StatusClass, number> = {
    "2xx": 0,
    "3xx": 0,
    "4xx": 0,
    "5xx": 0,
  };

  let earliest: number | undefined;
  let latest: number | undefined;

  for (const row of rows) {
    formats[row.format] += 1;
    if (row.level) levels[row.level] += 1;

    if (row.status !== undefined) {
      const family = Math.floor(row.status / 100);
      if (family === 2) statusClasses["2xx"] += 1;
      else if (family === 3) statusClasses["3xx"] += 1;
      else if (family === 4) statusClasses["4xx"] += 1;
      else if (family === 5) statusClasses["5xx"] += 1;
    }

    if (row.timestamp) {
      const parsed = parseTimestamp(row.timestamp);
      if (parsed !== undefined) {
        if (earliest === undefined || parsed < earliest) earliest = parsed;
        if (latest === undefined || parsed > latest) latest = parsed;
      }
    }
  }

  return {
    total: rows.length,
    formats,
    levels,
    statusClasses,
    timeRange:
      earliest !== undefined && latest !== undefined
        ? {
            start: new Date(earliest).toISOString(),
            end: new Date(latest).toISOString(),
          }
        : null,
  };
}

function csvField(value: string): string {
  const needsQuotes = /[",\r\n]/.test(value) || /^\s/.test(value) || /\s$/.test(value);
  const escaped = value.replace(/"/g, '""');
  return needsQuotes ? `"${escaped}"` : escaped;
}

export function rowsToCsv(rows: readonly LogRow[]): string {
  const lines = [CSV_COLUMNS.join(",")];

  for (const row of rows) {
    const values = [
      row.format,
      row.timestamp ?? "",
      row.level ?? "",
      row.ip ?? "",
      row.method ?? "",
      row.path ?? "",
      row.status === undefined ? "" : String(row.status),
      row.bytes === undefined ? "" : String(row.bytes),
      row.message,
    ];
    lines.push(values.map(csvField).join(","));
  }

  return lines.join("\r\n");
}

export function capRows<T>(
  rows: readonly T[],
  limit: number = MAX_TABLE_ROWS,
): RowCap<T> {
  const safeLimit = Math.max(0, Math.floor(limit));
  const total = rows.length;
  if (total <= safeLimit) {
    return { rows: [...rows], total, truncated: false, limit: safeLimit };
  }
  return {
    rows: rows.slice(0, safeLimit),
    total,
    truncated: true,
    limit: safeLimit,
  };
}
