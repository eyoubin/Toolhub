"use client";

import * as React from "react";
import { CalendarClock, Eraser, Info } from "lucide-react";
import {
  explainCron,
  nextCronRuns,
  parseCron,
  type CronField,
  type ParsedCron,
} from "../engine";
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

const SAMPLE = "0 9 * * MON-FRI";

const FALLBACK_ZONES = [
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
  "Asia/Tokyo",
  "Australia/Sydney",
];

function supportedZones(): string[] {
  const intl = Intl as typeof Intl & { supportedValuesOf?: (key: "timeZone") => string[] };
  if (typeof intl.supportedValuesOf === "function") {
    const zones = intl.supportedValuesOf("timeZone");
    return ["UTC", ...zones.filter((zone) => zone !== "UTC")];
  }
  return FALLBACK_ZONES;
}

function deviceZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

function fieldValues(field: CronField): string {
  if (field.isWildcard) return "every valid value";
  if (field.values.length > 18) {
    return `${field.values.slice(0, 18).join(", ")}, ... (${field.values.length} values)`;
  }
  return field.values.join(", ");
}

interface FieldRow {
  label: string;
  field: CronField;
}

function fieldRows(parsed: ParsedCron): FieldRow[] {
  return [
    { label: "Minute", field: parsed.minute },
    { label: "Hour", field: parsed.hour },
    { label: "Day of month", field: parsed.dayOfMonth },
    { label: "Month", field: parsed.month },
    { label: "Day of week", field: parsed.dayOfWeek },
  ];
}

export default function CronHelperTool() {
  const [expression, setExpression] = React.useState("");
  const [timeZone, setTimeZone] = React.useState("UTC");
  const [zones, setZones] = React.useState<string[]>(["UTC"]);

  React.useEffect(() => {
    const task = window.setTimeout(() => {
      const available = supportedZones();
      setZones(available);
      const local = deviceZone();
      if (available.includes(local)) setTimeZone(local);
    }, 0);
    return () => window.clearTimeout(task);
  }, []);

  const parsed = React.useMemo(() => parseCron(expression), [expression]);
  const explanation = parsed.ok ? explainCron(parsed) : null;
  const next = React.useMemo(
    () => nextCronRuns(expression, { count: 5, timeZone }),
    [expression, timeZone],
  );
  const rows = parsed.ok ? fieldRows(parsed) : [];

  const summary = React.useMemo(() => {
    const lines = [
      "Cron schedule",
      `Expression: ${parsed.ok ? parsed.normalized : expression.trim() || "(empty)"}`,
      parsed.ok ? `Meaning: ${explanation}` : `Issue: ${parsed.error}`,
      `Timezone: ${timeZone}`,
    ];
    if (next.ok) {
      lines.push("Next runs:");
      for (const run of next.runs) lines.push(`- ${run.local} (${run.iso})`);
      if (next.note) lines.push(`Note: ${next.note}`);
    } else {
      lines.push(`Runs: ${next.error}`);
    }
    return lines.join("\n");
  }, [expression, explanation, next, parsed, timeZone]);

  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        <CalendarClock className="mt-0.5 size-4 shrink-0" aria-hidden />
        Parsing, calendar searches, and timezone previews run locally in this browser. No job is
        executed, installed, or sent to a server.
      </p>

      <section className="rounded-2xl border bg-card p-4">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <div className="space-y-1.5">
            <Label htmlFor="cron-expression" className="text-xs text-muted-foreground">
              Five-field cron expression
            </Label>
            <Input
              id="cron-expression"
              value={expression}
              onChange={(event) => setExpression(event.target.value)}
              placeholder="0 9 * * MON-FRI"
              className="h-10 font-mono text-sm"
              spellCheck={false}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cron-timezone" className="text-xs text-muted-foreground">
              Preview timezone
            </Label>
            <Select value={timeZone} onValueChange={setTimeZone}>
              <SelectTrigger id="cron-timezone" className="h-10 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="max-h-80">
                {zones.map((zone) => (
                  <SelectItem key={zone} value={zone}>
                    {zone}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={() => setExpression(SAMPLE)}>
            Load sample
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => setExpression("")}
            disabled={!expression}
            aria-label="Clear cron expression"
          >
            <Eraser aria-hidden />
          </Button>
          <span className="ml-auto text-[11px] text-muted-foreground">
            Minute hour day-of-month month day-of-week
          </span>
          <CopyButton text={summary} label="Copy schedule" />
        </div>
      </section>

      {parsed.ok ? (
        <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <div className="rounded-2xl border bg-card p-4">
            <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Schedule explanation
            </h2>
            <p className="mt-3 text-lg font-semibold leading-snug tracking-[-0.02em]">
              {explanation}
            </p>
            <p className="mt-2 font-mono text-xs text-muted-foreground">
              {parsed.normalized}
            </p>
            <div className="mt-4 overflow-x-auto rounded-xl border">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-muted/40 text-[10px] uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 font-medium">Field</th>
                    <th className="px-3 py-2 font-medium">Source</th>
                    <th className="px-3 py-2 font-medium">Expanded values</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {rows.map((row) => (
                    <tr key={row.label}>
                      <td className="px-3 py-2 align-top">{row.label}</td>
                      <td className="px-3 py-2 align-top font-mono text-[11px]">{row.field.raw}</td>
                      <td className="px-3 py-2 align-top font-mono text-[11px] break-words">
                        {fieldValues(row.field)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-2xl border bg-card p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Next five runs
              </h2>
              <span className="font-mono text-[11px] text-muted-foreground">{timeZone}</span>
            </div>

            {next.ok ? (
              <ol className="mt-3 space-y-2" aria-live="polite">
                {next.runs.map((run, index) => (
                  <li key={run.iso} className="rounded-xl border bg-muted/30 px-3 py-2">
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono text-[11px] text-muted-foreground">#{index + 1}</span>
                      <span className="font-mono text-xs font-medium">{run.local}</span>
                    </div>
                    <p className="mt-1 break-all font-mono text-[11px] text-muted-foreground">
                      {run.iso}
                    </p>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
                {next.error}
              </p>
            )}

            {next.ok && next.note ? (
              <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">{next.note}</p>
            ) : null}
            <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
              Runs are strictly after the current instant. Daylight-saving transitions follow the
              browser&#39;s IANA timezone data.
            </p>
          </div>
        </section>
      ) : (
        <section className="rounded-2xl border bg-card p-4" aria-live="polite">
          <p className="text-sm text-muted-foreground">
            {expression.trim() === ""
              ? "Enter a standard five-field cron expression to see its meaning and next runs."
              : parsed.error}
          </p>
        </section>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        <p className="flex items-start gap-2 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
          When both day-of-month and day-of-week are restricted, standard cron matches either
          field. A scheduler can still interpret your expression differently, so review its
          documentation before deploying a schedule.
        </p>
        <p className="text-xs leading-relaxed text-muted-foreground">
          Only five-field syntax is accepted. Seconds, years, Quartz extensions, and scheduler
          macros outside the documented aliases are rejected. This helper previews schedules but
          never executes jobs.
        </p>
      </div>
    </div>
  );
}
