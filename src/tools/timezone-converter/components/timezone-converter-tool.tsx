"use client";

import * as React from "react";
import { Clock, Globe, Info, Plus, X } from "lucide-react";
import {
  DEFAULT_OVERLAP_END_HOUR,
  DEFAULT_OVERLAP_START_HOUR,
  DEFAULT_OVERLAP_STEP_MINUTES,
  DEFAULT_SELECTED_ZONES,
  DEFAULT_ZONES,
  DST_POLICY_SUMMARY,
  MAX_SELECTED_ZONES,
  OVERLAP_ALGORITHM_SUMMARY,
  convertLocal,
  findOverlaps,
  isValidTimeZone,
  listTimeZones,
} from "../engine";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CopyButton } from "@/components/shared/copy-button";

function deviceTimeZone(): string {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return zone && isValidTimeZone(zone) ? zone : "UTC";
  } catch {
    return "UTC";
  }
}

function currentWallClock(timeZone: string): { date: string; time: string } {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).formatToParts(new Date());
    const read = (type: Intl.DateTimeFormatPartTypes): string =>
      parts.find((part) => part.type === type)?.value ?? "";
    const hour = Number(read("hour")) % 24;
    return {
      date: `${read("year")}-${read("month")}-${read("day")}`,
      time: `${String(hour).padStart(2, "0")}:${read("minute")}`,
    };
  } catch {
    return { date: "", time: "" };
  }
}

function dayDeltaLabel(delta: number): string {
  if (delta === -1) return "Yesterday";
  if (delta === 0) return "Today";
  if (delta === 1) return "Tomorrow";
  return `${delta > 0 ? "+" : ""}${delta} days`;
}

export default function TimezoneConverterTool() {
  const [zoneList, setZoneList] = React.useState<string[]>([...DEFAULT_ZONES]);
  const [baseZone, setBaseZone] = React.useState("UTC");
  const [baseDate, setBaseDate] = React.useState("2026-06-15");
  const [baseTime, setBaseTime] = React.useState("09:00");
  const [selectedZones, setSelectedZones] = React.useState<string[]>([
    ...DEFAULT_SELECTED_ZONES,
  ]);
  const [addZoneText, setAddZoneText] = React.useState("");
  const [addError, setAddError] = React.useState<string | null>(null);
  const [workingStart, setWorkingStart] = React.useState(
    String(DEFAULT_OVERLAP_START_HOUR),
  );
  const [workingEnd, setWorkingEnd] = React.useState(
    String(DEFAULT_OVERLAP_END_HOUR),
  );
  const [stepMinutes, setStepMinutes] = React.useState(
    DEFAULT_OVERLAP_STEP_MINUTES,
  );

  React.useEffect(() => {
    const task = window.setTimeout(() => {
      const zone = deviceTimeZone();
      const now = currentWallClock(zone);
      setZoneList(listTimeZones());
      setBaseZone(zone);
      if (now.date) setBaseDate(now.date);
      if (now.time) setBaseTime(now.time);
    }, 0);
    return () => window.clearTimeout(task);
  }, []);

  const activeBaseZone = baseZone.trim();
  const baseZoneEmpty = activeBaseZone === "";
  const baseZoneValid = !baseZoneEmpty && isValidTimeZone(activeBaseZone);

  const activeZones = React.useMemo(() => {
    const zones: string[] = [];
    if (!baseZoneEmpty) zones.push(activeBaseZone);
    for (const zone of selectedZones) {
      if (!zones.includes(zone)) zones.push(zone);
    }
    return zones;
  }, [activeBaseZone, baseZoneEmpty, selectedZones]);

  const conversion = React.useMemo(() => {
    if (baseZoneEmpty || baseDate === "" || baseTime === "") return null;
    return convertLocal(baseDate, baseTime, activeBaseZone, selectedZones);
  }, [activeBaseZone, baseDate, baseTime, baseZoneEmpty, selectedZones]);

  const windowStart = Number(workingStart);
  const windowEnd = Number(workingEnd);
  const windowValid =
    workingStart.trim() !== "" &&
    workingEnd.trim() !== "" &&
    Number.isInteger(windowStart) &&
    Number.isInteger(windowEnd) &&
    windowStart >= 0 &&
    windowStart <= 23 &&
    windowEnd >= 1 &&
    windowEnd <= 24 &&
    windowStart < windowEnd;

  const overlapZones = React.useMemo(
    () => activeZones.filter((zone) => isValidTimeZone(zone)),
    [activeZones],
  );
  const zonesReady =
    !baseZoneEmpty &&
    baseZoneValid &&
    overlapZones.length > 0 &&
    selectedZones.every((zone) => isValidTimeZone(zone));

  const overlaps = React.useMemo(() => {
    if (!windowValid || !zonesReady || baseDate === "") return [];
    return findOverlaps(baseDate, overlapZones, {
      startHour: windowStart,
      endHour: windowEnd,
      stepMinutes,
    });
  }, [baseDate, overlapZones, stepMinutes, windowEnd, windowStart, windowValid, zonesReady]);

  const zoneDatalist = React.useMemo(
    () => (
      <datalist id="timezone-zone-options">
        {zoneList.map((zone) => (
          <option key={zone} value={zone} />
        ))}
      </datalist>
    ),
    [zoneList],
  );

  function handleUseLocalZone() {
    setBaseZone(deviceTimeZone());
  }

  function handleAddZone(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const candidate = addZoneText.trim();
    if (candidate === "") {
      setAddError("Enter an IANA timezone such as Asia/Tokyo.");
      return;
    }
    if (!isValidTimeZone(candidate)) {
      setAddError(`"${candidate}" is not a recognized IANA timezone.`);
      return;
    }
    if (candidate === activeBaseZone) {
      setAddError("The base timezone is already shown as the first row.");
      return;
    }
    if (selectedZones.includes(candidate)) {
      setAddError(`${candidate} is already in the compared list.`);
      return;
    }
    if (selectedZones.length >= MAX_SELECTED_ZONES) {
      setAddError(`You can compare up to ${MAX_SELECTED_ZONES} additional zones.`);
      return;
    }
    setSelectedZones((previous) => [...previous, candidate]);
    setAddZoneText("");
    setAddError(null);
  }

  function handleRemoveZone(zone: string) {
    setSelectedZones((previous) => previous.filter((item) => item !== zone));
    setAddError(null);
  }

  return (
    <div className="space-y-4">
      {zoneDatalist}

      <p className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        Conversions and working-hours overlap checks run locally in your browser through the
        Intl API. Dates, timezones, and schedules stay on your device and are never uploaded.
      </p>

      <p className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
        Offsets come from the IANA timezone database bundled with this browser or runtime. DST
        gaps and fall-back overlaps are resolved deterministically and flagged when the base local
        time is affected.
      </p>

      <section
        className="space-y-4 rounded-xl border bg-card p-3 sm:p-4"
        aria-label="Base date, time, and timezone"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">Base date, time, and timezone</h2>
          <span className="font-mono text-[11px] text-muted-foreground">
            {baseZoneValid ? activeBaseZone : "Choose an IANA zone"}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="min-w-0 space-y-1.5">
            <Label htmlFor="tz-base-date">Base date</Label>
            <Input
              id="tz-base-date"
              type="date"
              value={baseDate}
              onChange={(event) => setBaseDate(event.target.value)}
              className="font-mono text-xs"
            />
          </div>
          <div className="min-w-0 space-y-1.5">
            <Label htmlFor="tz-base-time">Base time (24h)</Label>
            <Input
              id="tz-base-time"
              type="time"
              value={baseTime}
              onChange={(event) => setBaseTime(event.target.value)}
              className="font-mono text-xs"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="tz-base-zone">Base timezone (IANA)</Label>
          <div className="flex flex-wrap gap-2">
            <Input
              id="tz-base-zone"
              list="timezone-zone-options"
              value={baseZone}
              onChange={(event) => setBaseZone(event.target.value)}
              placeholder="UTC, Europe/Berlin, Asia/Tokyo"
              className="min-w-0 flex-1 basis-56 font-mono text-xs"
              spellCheck={false}
              autoComplete="off"
              aria-invalid={!baseZoneEmpty && !baseZoneValid}
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setBaseZone("UTC")}
            >
              Use UTC
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={handleUseLocalZone}>
              <Globe aria-hidden /> Use local
            </Button>
          </div>
          <p className="text-[11px] text-muted-foreground">
            Start typing to filter the IANA list, or paste an exact identifier.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="min-w-0 space-y-1.5">
            <Label htmlFor="tz-start-hour">Window start (0-23)</Label>
            <Input
              id="tz-start-hour"
              type="number"
              inputMode="numeric"
              min={0}
              max={23}
              step={1}
              value={workingStart}
              onChange={(event) => setWorkingStart(event.target.value)}
              className="font-mono text-xs"
              aria-invalid={!windowValid}
            />
          </div>
          <div className="min-w-0 space-y-1.5">
            <Label htmlFor="tz-end-hour">Window end (1-24)</Label>
            <Input
              id="tz-end-hour"
              type="number"
              inputMode="numeric"
              min={1}
              max={24}
              step={1}
              value={workingEnd}
              onChange={(event) => setWorkingEnd(event.target.value)}
              className="font-mono text-xs"
              aria-invalid={!windowValid}
            />
          </div>
          <div className="col-span-2 min-w-0 space-y-1.5 sm:col-span-1">
            <Label htmlFor="tz-step">Slot step</Label>
            <Select
              value={String(stepMinutes)}
              onValueChange={(value) => setStepMinutes(Number(value))}
            >
              <SelectTrigger id="tz-step" size="sm" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="60">60 minutes</SelectItem>
                <SelectItem value="30">30 minutes</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        {!windowValid ? (
          <p role="alert" className="text-xs text-destructive">
            Working hours must be whole hours from 0 to 24 with the start before the end.
          </p>
        ) : null}
      </section>

      <section
        className="space-y-3 rounded-xl border bg-card p-3 sm:p-4"
        aria-label="Compared timezones"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">Compared timezones</h2>
          <span className="font-mono text-[11px] text-muted-foreground">
            {selectedZones.length}/{MAX_SELECTED_ZONES} additional
          </span>
        </div>

        <form onSubmit={handleAddZone} className="flex flex-wrap gap-2">
          <Label htmlFor="tz-add-zone" className="sr-only">
            Add timezone
          </Label>
          <Input
            id="tz-add-zone"
            list="timezone-zone-options"
            value={addZoneText}
            onChange={(event) => {
              setAddZoneText(event.target.value);
              if (addError) setAddError(null);
            }}
            placeholder="Add zone, e.g. Asia/Tokyo"
            className="min-w-0 flex-1 basis-56 font-mono text-xs"
            spellCheck={false}
            autoComplete="off"
            disabled={selectedZones.length >= MAX_SELECTED_ZONES}
            aria-invalid={addError !== null}
          />
          <Button
            type="submit"
            size="sm"
            variant="outline"
            disabled={
              selectedZones.length >= MAX_SELECTED_ZONES || addZoneText.trim() === ""
            }
          >
            <Plus aria-hidden /> Add zone
          </Button>
        </form>

        {addError ? (
          <p role="alert" className="text-xs text-destructive">
            {addError}
          </p>
        ) : null}

        {selectedZones.length >= MAX_SELECTED_ZONES ? (
          <p className="text-[11px] text-muted-foreground">
            Maximum of {MAX_SELECTED_ZONES} additional zones reached. Remove one to add another.
          </p>
        ) : null}

        {selectedZones.length === 0 ? (
          <p className="text-[11px] text-muted-foreground">
            Only the base timezone is being converted. Add zones above to compare them.
          </p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {selectedZones.map((zone) => (
              <li
                key={zone}
                className="flex max-w-full items-center gap-1 rounded-full border bg-muted/40 py-0.5 pl-2.5 pr-1"
              >
                <span className="min-w-0 break-all font-mono text-[11px]">{zone}</span>
                <Button
                  type="button"
                  size="icon-xs"
                  variant="ghost"
                  onClick={() => handleRemoveZone(zone)}
                  aria-label={`Remove ${zone}`}
                  className="shrink-0 rounded-full"
                >
                  <X aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {baseZoneEmpty ? (
        <p className="rounded-lg border bg-muted/30 px-3 py-6 text-center text-xs text-muted-foreground">
          Enter or choose a base IANA timezone to convert the selected date and time.
        </p>
      ) : null}

      {!baseZoneEmpty && (baseDate === "" || baseTime === "") ? (
        <p className="rounded-lg border bg-muted/30 px-3 py-6 text-center text-xs text-muted-foreground">
          Choose a base date and time to see converted local times.
        </p>
      ) : null}

      {conversion && !conversion.ok ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {conversion.message}
        </p>
      ) : null}

      {conversion && conversion.ok
        ? conversion.warnings.map((warning) => (
            <p
              key={warning}
              className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-800 dark:text-amber-300"
            >
              <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden /> {warning}
            </p>
          ))
        : null}

      {conversion && conversion.ok ? (
        <section className="space-y-2" aria-label="Converted local times">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-sm font-semibold">Converted times</h2>
            <span className="break-all font-mono text-[11px] text-muted-foreground">
              UTC instant: {new Date(conversion.instantMs).toISOString()}
            </span>
          </div>
          <div className="grid gap-3 lg:grid-cols-2">
            {conversion.rows.map((row, index) => (
              <article key={row.timeZone} className="rounded-xl border bg-card p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="break-all font-mono text-xs font-medium">{row.timeZone}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {row.weekday}
                      {row.abbreviation ? ` / ${row.abbreviation}` : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {index === 0 ? <Badge variant="default">Base</Badge> : null}
                    <Badge variant={row.dayDelta === 0 ? "outline" : "secondary"}>
                      {dayDeltaLabel(row.dayDelta)}
                    </Badge>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-end justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-mono text-xl font-semibold tracking-tight">
                      {row.localTime}
                    </p>
                    <p className="font-mono text-xs text-muted-foreground">
                      {row.localDate} / {row.offsetLabel}
                    </p>
                  </div>
                  <CopyButton
                    text={`${row.timeZone}: ${row.localDate} ${row.localTime} (${row.offsetLabel})`}
                    label="Copy"
                  />
                </div>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      <section className="overflow-hidden rounded-xl border bg-card" aria-labelledby="tz-overlap-heading">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
          <h2 id="tz-overlap-heading" className="flex items-center gap-2 text-sm font-semibold">
            <Clock className="size-4" aria-hidden /> Working-hours overlap
          </h2>
          <span className="font-mono text-[11px] text-muted-foreground">
            {windowValid
              ? `${windowStart}:00-${windowEnd}:00 local${overlaps.length > 0 ? ` / ${overlaps.length} slots` : ""}`
              : "Invalid window"}
          </span>
        </div>
        <div className="space-y-3 p-3">
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            UTC slots on the base date where every compared timezone falls inside the working-hours
            window. {OVERLAP_ALGORITHM_SUMMARY} Slots scan the UTC day in fixed steps; 30-minute
            steps expose half-hour starts for zones with 30- or 45-minute offsets.
          </p>
          {baseZoneEmpty ? (
            <p className="text-xs text-muted-foreground">
              Choose a base timezone to calculate overlap.
            </p>
          ) : !windowValid ? (
            <p role="alert" className="text-xs text-destructive">
              Working hours must be whole hours from 0 to 24 with the start before the end.
            </p>
          ) : baseDate === "" ? (
            <p className="text-xs text-muted-foreground">Choose a base date to calculate overlap.</p>
          ) : !zonesReady ? (
            <p role="alert" className="text-xs text-destructive">
              Fix the invalid timezone above to calculate overlap.
            </p>
          ) : overlaps.length === 0 ? (
            <p className="rounded-lg border bg-muted/30 px-3 py-4 text-center text-xs text-muted-foreground">
              No common working-hours overlap on this date.
            </p>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {overlaps.map((slot) => (
                <li
                  key={slot.utcIso}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/30 px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-medium">{slot.label}</p>
                    <p className="break-all font-mono text-[10px] text-muted-foreground">
                      {slot.utcIso}
                    </p>
                  </div>
                  <CopyButton text={slot.utcIso} label="Copy" />
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="space-y-1 rounded-xl border bg-muted/30 p-3 text-[11px] leading-relaxed text-muted-foreground">
        <p>
          <strong className="text-foreground">Timezone database:</strong> Conversions use the IANA
          timezone database bundled with your browser or runtime. Historical and future offsets
          depend on the runtime&apos;s tz database, so dates far in the past or future may differ
          from other environments.
        </p>
        <p>
          <strong className="text-foreground">DST rule:</strong> {DST_POLICY_SUMMARY}
        </p>
        <p>
          <strong className="text-foreground">On-device:</strong> All calculations run in this page
          with the Intl API. No dates, zones, or schedules are sent to ToolHub or any other service.
        </p>
      </section>
    </div>
  );
}