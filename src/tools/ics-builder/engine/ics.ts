export interface IcsEventInput {
  uid: string;
  dtstamp: string;
  dtstart: string;
  dtend?: string;
  summary: string;
  description?: string;
  location?: string;
  url?: string;
  organizer?: string;
  attendee?: string;
  status?: string;
  transp?: string;
  sequence?: number;
  allDay?: boolean;
  utc?: boolean;
  reminderMinutes?: number;
}

export interface IcsSummary {
  eventCount: number;
  firstEvent: {
    uid: string;
    summary: string;
    dtstart: string;
    dtend: string;
  };
  warnings: string[];
}

function pad(value: number): string {
  return value.toString().padStart(2, "0");
}

function formatDate(value: string, allDay: boolean, utc: boolean): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid date: ${value}`);
  }
  if (allDay) {
    return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}`;
  }
  if (utc) {
    return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  }
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}T${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

function escapeText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

function foldLine(line: string): string[] {
  const encoder = new TextEncoder();
  const out: string[] = [];
  let current = "";
  let bytes = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (bytes + size > 75) {
      out.push(current);
      current = ` ${char}`;
      bytes = 1 + size;
    } else {
      current += char;
      bytes += size;
    }
  }
  out.push(current);
  return out;
}

function normalizeMailto(value: string): string {
  return value.replace(/^mailto:/i, "");
}

export function buildIcs(input: IcsEventInput): string {
  if (!input.summary.trim()) throw new Error("Summary is required.");
  if (!input.dtstart.trim()) throw new Error("Start date is required.");
  if (!input.dtstamp.trim()) throw new Error("DTSTAMP is required.");
  if (input.dtend) {
    const start = new Date(input.dtstart).getTime();
    const end = new Date(input.dtend).getTime();
    if (!Number.isNaN(start) && !Number.isNaN(end) && end < start) {
      throw new Error("End date must not be before the start date.");
    }
  }
  const sequence = input.sequence ?? 0;
  if (!Number.isInteger(sequence) || sequence < 0) {
    throw new Error("Sequence must be a non-negative integer.");
  }
  const allDay = Boolean(input.allDay);
  const utc = Boolean(input.utc);
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "PRODID:-//ToolHub//EN",
    "VERSION:2.0",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${input.uid}`,
    `DTSTAMP:${formatDate(input.dtstamp, false, true)}`,
    `DTSTART${allDay ? ";VALUE=DATE" : ""}:${formatDate(input.dtstart, allDay, utc)}`,
  ];
  if (input.dtend) {
    lines.push(`DTEND${allDay ? ";VALUE=DATE" : ""}:${formatDate(input.dtend, allDay, utc)}`);
  }
  lines.push(`SUMMARY:${escapeText(input.summary)}`);
  if (input.description) lines.push(`DESCRIPTION:${escapeText(input.description)}`);
  if (input.location) lines.push(`LOCATION:${escapeText(input.location)}`);
  if (input.url) lines.push(`URL:${input.url}`);
  if (input.organizer) lines.push(`ORGANIZER:mailto:${normalizeMailto(input.organizer)}`);
  if (input.attendee) lines.push(`ATTENDEE:mailto:${normalizeMailto(input.attendee)}`);
  if (input.status) lines.push(`STATUS:${input.status.toUpperCase()}`);
  lines.push(`TRANSP:${(input.transp ?? "OPAQUE").toUpperCase()}`);
  lines.push(`SEQUENCE:${sequence}`);
  if (typeof input.reminderMinutes === "number" && input.reminderMinutes >= 0) {
    lines.push(
      "BEGIN:VALARM",
      `TRIGGER:-PT${Math.floor(input.reminderMinutes)}M`,
      "ACTION:DISPLAY",
      "DESCRIPTION:Reminder",
      "END:VALARM",
    );
  }
  lines.push("END:VEVENT", "END:VCALENDAR");
  return `${lines.flatMap(foldLine).join("\r\n")}\r\n`;
}

export function parseIcs(text: string): IcsSummary {
  const warnings: string[] = [];
  const unfolded = String(text ?? "").replace(/\r\n/g, "\n").replace(/\n[ \t]+/g, " ");
  const eventBlocks = unfolded.split("BEGIN:VEVENT").slice(1);
  const seenUids = new Set<string>();
  let firstEvent = { uid: "", summary: "", dtstart: "", dtend: "" };
  let index = 0;
  for (const block of eventBlocks) {
    const end = block.indexOf("END:VEVENT");
    const body = end === -1 ? block : block.slice(0, end);
    const fields: Record<string, string> = {};
    for (const line of body.split("\n")) {
      const idx = line.indexOf(":");
      if (idx === -1) continue;
      const key = line.slice(0, idx).split(";")[0]?.trim().toUpperCase() ?? "";
      const value = line.slice(idx + 1).trim();
      if (!key || fields[key] !== undefined) continue;
      fields[key] = value;
    }
    const uid = fields.UID ?? "";
    if (!uid) warnings.push(`Event ${index + 1} is missing UID.`);
    if (!fields.DTSTAMP) warnings.push(`Event ${index + 1} is missing DTSTAMP.`);
    if (!fields.DTSTART) warnings.push(`Event ${index + 1} is missing DTSTART.`);
    if (!fields.SUMMARY) warnings.push(`Event ${index + 1} is missing SUMMARY.`);
    if (uid && seenUids.has(uid)) warnings.push(`Duplicate UID: ${uid}`);
    if (uid) seenUids.add(uid);
    if (fields.DTSTART && !/^\d{8}(T\d{6}Z?)?$/.test(fields.DTSTART)) {
      warnings.push(`Event ${index + 1} has an unusual DTSTART format: ${fields.DTSTART}`);
    }
    if (index === 0) {
      firstEvent = {
        uid,
        summary: fields.SUMMARY ?? "",
        dtstart: fields.DTSTART ?? "",
        dtend: fields.DTEND ?? "",
      };
    }
    index += 1;
  }
  if (eventBlocks.length === 0) warnings.push("No VEVENT block found.");
  return { eventCount: eventBlocks.length, firstEvent, warnings };
}