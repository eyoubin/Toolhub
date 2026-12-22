"use client";

import * as React from "react";
import { CalendarPlus, Download } from "lucide-react";
import { buildIcs, parseIcs, type IcsEventInput } from "../engine/ics";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { CopyButton } from "@/components/shared/copy-button";

const DTSTAMP = "2026-12-10T00:00:00Z";

export default function IcsBuilderTool() {
  const [summary, setSummary] = React.useState("Team sync");
  const [location, setLocation] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [url, setUrl] = React.useState("");
  const [start, setStart] = React.useState("2026-12-25T10:00");
  const [end, setEnd] = React.useState("2026-12-25T11:00");
  const [utc, setUtc] = React.useState(true);
  const [allDay, setAllDay] = React.useState(false);
  const [reminder, setReminder] = React.useState("15");
  const [uid, setUid] = React.useState("event@toolhub.local");
  const [sequence, setSequence] = React.useState("0");
  const [organizer, setOrganizer] = React.useState("");
  const [attendee, setAttendee] = React.useState("");
  const [existingIcs, setExistingIcs] = React.useState("");

  const result = React.useMemo(() => {
    const input: IcsEventInput = {
      uid,
      dtstamp: DTSTAMP,
      dtstart: start,
      dtend: end.trim() || undefined,
      summary,
      description: description.trim() || undefined,
      location: location.trim() || undefined,
      url: url.trim() || undefined,
      organizer: organizer.trim() || undefined,
      attendee: attendee.trim() || undefined,
      sequence: sequence.trim() === "" ? undefined : Number(sequence),
      allDay,
      utc,
      reminderMinutes: reminder.trim() === "" ? undefined : Number(reminder),
    };

    try {
      return { ics: buildIcs(input), error: "" };
    } catch (error) {
      return {
        ics: "",
        error:
          error instanceof Error ? error.message : "Unable to build the event.",
      };
    }
  }, [
    uid,
    start,
    end,
    summary,
    description,
    location,
    url,
    organizer,
    attendee,
    sequence,
    allDay,
    utc,
    reminder,
  ]);

  const validation = React.useMemo(
    () => (existingIcs.trim() ? parseIcs(existingIcs) : null),
    [existingIcs],
  );

  function downloadIcs() {
    if (!result.ics) return;
    const blob = new Blob([result.ics], {
      type: "text/calendar;charset=utf-8",
    });
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = "event.ics";
    anchor.click();
    URL.revokeObjectURL(objectUrl);
  }

  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        <CalendarPlus className="mt-0.5 size-4 shrink-0" aria-hidden />
        The event is built and validated in your browser. Nothing is uploaded,
        and no invitations are sent.
      </p>

      <section className="space-y-3 rounded-xl border bg-card p-3">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="ics-summary" className="text-xs text-muted-foreground">
              Summary
            </Label>
            <Input
              id="ics-summary"
              value={summary}
              onChange={(event) => setSummary(event.target.value)}
              placeholder="Team sync"
              aria-invalid={summary.trim() === ""}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="ics-location" className="text-xs text-muted-foreground">
              Location
            </Label>
            <Input
              id="ics-location"
              value={location}
              onChange={(event) => setLocation(event.target.value)}
              placeholder="Room 1 or video link"
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="ics-start" className="text-xs text-muted-foreground">
              Start
            </Label>
            <Input
              id="ics-start"
              type="datetime-local"
              value={start}
              onChange={(event) => setStart(event.target.value)}
              className="font-mono text-xs"
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="ics-end" className="text-xs text-muted-foreground">
              End
            </Label>
            <Input
              id="ics-end"
              type="datetime-local"
              value={end}
              onChange={(event) => setEnd(event.target.value)}
              className="font-mono text-xs"
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="ics-url" className="text-xs text-muted-foreground">
              URL
            </Label>
            <Input
              id="ics-url"
              type="url"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="https://example.com/events/123"
              spellCheck={false}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="ics-reminder" className="text-xs text-muted-foreground">
              Reminder (minutes before)
            </Label>
            <Input
              id="ics-reminder"
              type="number"
              min={0}
              step={1}
              inputMode="numeric"
              value={reminder}
              onChange={(event) => setReminder(event.target.value)}
              placeholder="None"
              className="font-mono text-xs"
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="ics-organizer" className="text-xs text-muted-foreground">
              Organizer email
            </Label>
            <Input
              id="ics-organizer"
              type="email"
              value={organizer}
              onChange={(event) => setOrganizer(event.target.value)}
              placeholder="alice@example.com"
              spellCheck={false}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="ics-attendee" className="text-xs text-muted-foreground">
              Attendee email
            </Label>
            <Input
              id="ics-attendee"
              type="email"
              value={attendee}
              onChange={(event) => setAttendee(event.target.value)}
              placeholder="bob@example.com"
              spellCheck={false}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2 lg:col-span-4">
            <Label htmlFor="ics-description" className="text-xs text-muted-foreground">
              Description
            </Label>
            <Textarea
              id="ics-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Agenda, notes, or joining instructions"
              className="min-h-16 resize-y text-xs"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <div className="flex items-center gap-2">
            <Switch id="ics-utc" checked={utc} onCheckedChange={setUtc} />
            <Label htmlFor="ics-utc" className="text-xs">
              UTC
            </Label>
          </div>
          <div className="flex items-center gap-2">
            <Switch id="ics-all-day" checked={allDay} onCheckedChange={setAllDay} />
            <Label htmlFor="ics-all-day" className="text-xs">
              All-day
            </Label>
          </div>
          <p className="text-[11px] text-muted-foreground">
            {allDay
              ? "All-day events use the UTC calendar date."
              : utc
                ? "Times are converted to UTC."
                : "Times use floating local time."}
          </p>
        </div>

        <details className="rounded-lg border bg-background px-3 py-2">
          <summary className="cursor-pointer text-xs font-medium">
            Advanced details
          </summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ics-uid" className="text-xs text-muted-foreground">
                UID
              </Label>
              <Input
                id="ics-uid"
                value={uid}
                onChange={(event) => setUid(event.target.value)}
                spellCheck={false}
                className="font-mono text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ics-sequence" className="text-xs text-muted-foreground">
                Sequence
              </Label>
              <Input
                id="ics-sequence"
                type="number"
                min={0}
                step={1}
                inputMode="numeric"
                value={sequence}
                onChange={(event) => setSequence(event.target.value)}
                className="font-mono text-xs"
              />
            </div>
          </div>
        </details>
      </section>

      <div className="rounded-xl border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
          <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            ICS preview
          </span>
          <div className="flex gap-1.5">
            <CopyButton text={result.ics} label="Copy .ics" />
            <Button
              variant="outline"
              size="sm"
              onClick={downloadIcs}
              disabled={!result.ics}
            >
              <Download aria-hidden />
              Download .ics
            </Button>
          </div>
        </div>
        {result.error ? (
          <p
            role="alert"
            className="border-b border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
          >
            {result.error}
          </p>
        ) : null}
        <pre className="max-h-96 overflow-auto p-3 font-mono text-xs leading-relaxed break-all whitespace-pre-wrap">
          {result.ics || "Complete the required fields to generate an event."}
        </pre>
      </div>

      <section className="space-y-2 rounded-xl border bg-card p-3">
        <Label
          htmlFor="ics-existing"
          className="text-xs font-medium uppercase tracking-wide text-muted-foreground"
        >
          Validate an existing .ics
        </Label>
        <Textarea
          id="ics-existing"
          value={existingIcs}
          onChange={(event) => setExistingIcs(event.target.value)}
          placeholder={"BEGIN:VCALENDAR\nBEGIN:VEVENT\n..."}
          spellCheck={false}
          className="min-h-28 resize-y font-mono text-xs"
        />
        {validation ? (
          <div className="space-y-3 pt-1">
            <p className="text-xs text-muted-foreground">
              {validation.eventCount} event
              {validation.eventCount === 1 ? "" : "s"} found
            </p>
            {validation.eventCount > 0 ? (
              <div className="rounded-lg border bg-background p-3">
                <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  First event
                </p>
                <dl className="mt-2 grid gap-x-4 gap-y-1 text-xs sm:grid-cols-[5rem_1fr]">
                  <dt className="text-muted-foreground">UID</dt>
                  <dd className="font-mono break-all">
                    {validation.firstEvent.uid || "-"}
                  </dd>
                  <dt className="text-muted-foreground">Summary</dt>
                  <dd className="break-words">
                    {validation.firstEvent.summary || "-"}
                  </dd>
                  <dt className="text-muted-foreground">Start</dt>
                  <dd className="font-mono break-all">
                    {validation.firstEvent.dtstart || "-"}
                  </dd>
                  <dt className="text-muted-foreground">End</dt>
                  <dd className="font-mono break-all">
                    {validation.firstEvent.dtend || "-"}
                  </dd>
                </dl>
              </div>
            ) : null}
            {validation.warnings.length > 0 ? (
              <div className="space-y-1 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
                <p className="font-semibold">Warnings</p>
                {validation.warnings.map((warning, index) => (
                  <p key={`${warning}-${index}`}>{warning}</p>
                ))}
              </div>
            ) : (
              <p className="text-xs text-emerald-700 dark:text-emerald-400">
                No warnings.
              </p>
            )}
          </div>
        ) : null}
      </section>
    </div>
  );
}