import { describe, expect, it } from "vitest";
import { buildIcs, parseIcs, type IcsEventInput } from "../engine/ics";

const baseInput: IcsEventInput = {
  uid: "event-123@example.com",
  dtstamp: "2026-12-01T09:00:00Z",
  dtstart: "2026-12-25T10:00:00Z",
  dtend: "2026-12-25T11:00:00Z",
  summary: "Team sync",
  utc: true,
};

function getLine(ics: string, prefix: string): string {
  const line = ics.split("\r\n").find((candidate) => candidate.startsWith(prefix));
  if (!line) throw new Error(`Missing line starting with ${prefix}`);
  return line;
}

describe("buildIcs", () => {
  it("builds a full timed UTC event", () => {
    const ics = buildIcs({
      ...baseInput,
      summary: "Hello, world; \\ test",
      description: "Discuss the launch",
      location: "Room 1",
      url: "https://example.com/events/123",
      organizer: "mailto:alice@example.com",
      attendee: "bob@example.com",
      status: "confirmed",
      transp: "transparent",
      sequence: 2,
      reminderMinutes: 15,
    });
    const lines = ics.split("\r\n");

    expect(lines[0]).toBe("BEGIN:VCALENDAR");
    expect(lines[lines.length - 2]).toBe("END:VCALENDAR");
    expect(ics).toContain("BEGIN:VEVENT\r\n");
    expect(ics).toContain("END:VEVENT\r\n");
    expect(ics).toContain("DTSTART:20261225T100000Z\r\n");
    expect(ics).toContain("DTEND:20261225T110000Z\r\n");
    expect(ics).toContain("SUMMARY:Hello\\, world\\; \\\\ test\r\n");
    expect(ics).toContain("ORGANIZER:mailto:alice@example.com\r\n");
    expect(ics).toContain("ATTENDEE:mailto:bob@example.com\r\n");
    expect(ics).toContain("STATUS:CONFIRMED\r\n");
    expect(ics).toContain("TRANSP:TRANSPARENT\r\n");
    expect(ics).toContain("SEQUENCE:2\r\n");
    expect(ics).toContain("BEGIN:VALARM\r\n");
    expect(ics).toContain("TRIGGER:-PT15M\r\n");
    expect(ics).toContain("ACTION:DISPLAY\r\n");
    expect(ics).toContain("DESCRIPTION:Reminder\r\n");
    expect(ics).toContain("END:VALARM\r\n");
    expect(ics.endsWith("\r\n")).toBe(true);
    expect(ics.endsWith("\r\n\r\n")).toBe(false);
  });

  it("writes floating local time without a trailing Z", () => {
    const ics = buildIcs({
      ...baseInput,
      dtstart: "2026-12-25T10:00:00",
      dtend: "2026-12-25T11:00:00",
      utc: false,
    });
    const dtstart = getLine(ics, "DTSTART:").slice("DTSTART:".length);

    expect(dtstart).toMatch(/^\d{8}T\d{6}$/);
    expect(dtstart).toHaveLength(15);
    expect(dtstart.endsWith("Z")).toBe(false);
  });

  it("writes all-day dates with VALUE=DATE", () => {
    const ics = buildIcs({
      ...baseInput,
      dtstart: "2026-12-25",
      dtend: "2026-12-26",
      allDay: true,
      utc: false,
    });

    expect(ics).toContain("DTSTART;VALUE=DATE:20261225\r\n");
    expect(ics).toContain("DTEND;VALUE=DATE:20261226\r\n");
  });

  it("escapes commas, semicolons, and newlines before folding", () => {
    const ics = buildIcs({
      ...baseInput,
      description: `Comma, semicolon; newline\n${"x".repeat(90)}`,
    });

    expect(ics).toContain("DESCRIPTION:Comma\\, semicolon\\; newline\\n");
    expect(ics).not.toContain("newline\r\nnext");
    expect(ics.split("\r\n").some((line) => line.startsWith(" DESCRIPTION:"))).toBe(false);
    expect(ics.split("\r\n").some((line) => line.startsWith(" "))).toBe(true);
  });

  it("folds a 100-character summary into continuation lines", () => {
    const ics = buildIcs({
      ...baseInput,
      summary: "a".repeat(100),
    });
    const lines = ics.split("\r\n");
    const start = lines.findIndex((line) => line.startsWith("SUMMARY:"));
    let end = start + 1;
    while (end < lines.length && lines[end]?.startsWith(" ")) end += 1;
    const summaryLines = lines.slice(start, end);

    expect(start).toBeGreaterThan(-1);
    expect(summaryLines.length).toBeGreaterThan(1);
    for (const line of summaryLines.slice(1)) {
      expect(line.startsWith(" ")).toBe(true);
    }
    for (const line of lines) {
      expect(line.length).toBeLessThanOrEqual(76);
    }
  });

  it("produces identical output for identical UID and DTSTAMP input", () => {
    const input: IcsEventInput = {
      ...baseInput,
      uid: "deterministic@example.com",
      dtstamp: "2026-12-01T09:00:00Z",
    };

    const first = buildIcs(input);
    const second = buildIcs(input);

    expect(first).toBe(second);
    expect(first).toContain("UID:deterministic@example.com\r\n");
    expect(first).toContain("DTSTAMP:20261201T090000Z\r\n");
  });

  it("throws for an invalid date", () => {
    expect(() => buildIcs({ ...baseInput, dtstart: "not-a-date" })).toThrow(
      "Invalid date: not-a-date",
    );
  });

  it("throws when the end is before the start", () => {
    expect(() =>
      buildIcs({
        ...baseInput,
        dtstart: "2026-12-25T12:00:00Z",
        dtend: "2026-12-25T11:00:00Z",
      }),
    ).toThrow("End date must not be before the start date.");
  });

  it("throws when the summary is missing", () => {
    expect(() => buildIcs({ ...baseInput, summary: "   " })).toThrow(
      "Summary is required.",
    );
  });

  it("throws for a negative sequence", () => {
    expect(() => buildIcs({ ...baseInput, sequence: -1 })).toThrow(
      "Sequence must be a non-negative integer.",
    );
  });
});

describe("parseIcs", () => {
  it("parses the generated event summary", () => {
    const ics = buildIcs({
      ...baseInput,
      uid: "parse-event@example.com",
      summary: "Planning",
      dtstart: "2026-12-25T10:00:00Z",
      dtend: "2026-12-25T11:30:00Z",
    });

    expect(parseIcs(ics)).toEqual({
      eventCount: 1,
      firstEvent: {
        uid: "parse-event@example.com",
        summary: "Planning",
        dtstart: "20261225T100000Z",
        dtend: "20261225T113000Z",
      },
      warnings: [],
    });
  });

  it("warns about a hand-written event missing UID", () => {
    const ics = [
      "BEGIN:VCALENDAR",
      "BEGIN:VEVENT",
      "DTSTAMP:20261201T090000Z",
      "DTSTART:20261225T100000Z",
      "SUMMARY:No UID",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
    const result = parseIcs(ics);

    expect(result.eventCount).toBe(1);
    expect(result.warnings).toContain("Event 1 is missing UID.");
  });

  it("warns about duplicate UIDs across two events", () => {
    const event = [
      "BEGIN:VEVENT",
      "UID:duplicate@example.com",
      "DTSTAMP:20261201T090000Z",
      "DTSTART:20261225T100000Z",
      "SUMMARY:Duplicate",
      "END:VEVENT",
    ];
    const ics = [
      "BEGIN:VCALENDAR",
      ...event,
      ...event,
      "END:VCALENDAR",
    ].join("\r\n");
    const result = parseIcs(ics);

    expect(result.eventCount).toBe(2);
    expect(result.warnings).toContain("Duplicate UID: duplicate@example.com");
  });
});