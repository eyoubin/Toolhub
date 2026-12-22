export type DstResolution = "exact" | "ambiguous" | "nonexistent";

export type ZonedTimeResult =
  | { ok: true; ms: number; resolution: DstResolution }
  | { ok: false; message: string };

export interface ConvertRow {
  timeZone: string;
  localDate: string;
  localTime: string;
  weekday: string;
  offsetLabel: string;
  offsetMinutes: number;
  dayDelta: number;
  abbreviation: string | null;
}

export type ConvertFailureKind = "invalid-input" | "invalid-zone" | "invalid-time";

export type ConvertLocalResult =
  | {
      ok: true;
      instantMs: number;
      base: ConvertRow;
      rows: ConvertRow[];
      warnings: string[];
    }
  | { ok: false; kind: ConvertFailureKind; message: string };

export interface OverlapOptions {
  startHour?: number;
  endHour?: number;
  stepMinutes?: number;
}

export interface OverlapSlot {
  utcIso: string;
  ms: number;
  label: string;
}