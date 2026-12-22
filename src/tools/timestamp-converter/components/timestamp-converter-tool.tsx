"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeftRight, CalendarClock, Eraser, Info } from "lucide-react";
import {
  DIALECT_LABELS,
  describeInstant,
  isValidTimeZone,
  localTimeZone,
  parseTimestamp,
  supportedTimeZones,
  type Dialect,
} from "../engine/timestamp";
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
import { Textarea } from "@/components/ui/textarea";
import { CopyButton } from "@/components/shared/copy-button";

const SAMPLE = "1763462400";

const DIALECT_OPTIONS: readonly { value: Dialect; label: string }[] = [
  { value: "auto", label: "Auto detect" },
  { value: "epoch-seconds", label: DIALECT_LABELS["epoch-seconds"] },
  { value: "epoch-millis", label: DIALECT_LABELS["epoch-millis"] },
  { value: "epoch-micros", label: DIALECT_LABELS["epoch-micros"] },
  { value: "iso", label: DIALECT_LABELS["iso"] },
  { value: "rfc2822", label: DIALECT_LABELS["rfc2822"] },
];

interface OutputRow {
  key: string;
  label: string;
  value: string;
}

export default function TimestampConverterTool() {
  const [input, setInput] = React.useState("");
  const [dialect, setDialect] = React.useState<Dialect>("auto");
  const [timeZone, setTimeZone] = React.useState("UTC");
  const [locale, setLocale] = React.useState("en-US");
  const [zones, setZones] = React.useState<string[]>(["UTC"]);
  const [deviceZone, setDeviceZone] = React.useState<string | null>(null);
  const [nowMs, setNowMs] = React.useState<number | null>(null);

  React.useEffect(() => {
    let id = 0;
    const bootstrap = () => {
      setZones(supportedTimeZones());
      const zone = localTimeZone();
      if (isValidTimeZone(zone)) setTimeZone(zone);
      setDeviceZone(zone);
      setNowMs(Date.now());
      id = window.setInterval(() => setNowMs(Date.now()), 1000);
    };
    const task = window.setTimeout(bootstrap, 0);
    return () => {
      window.clearTimeout(task);
      if (id) window.clearInterval(id);
    };
  }, []);

  const parsed = React.useMemo(() => parseTimestamp(input, dialect), [input, dialect]);

  const views = React.useMemo(() => {
    if (!parsed.ok || !nowMs) return null;
    const activeZone = isValidTimeZone(timeZone) ? timeZone : "UTC";
    try {
      return describeInstant(parsed.instantMs, {
        timeZone: activeZone,
        locale: locale.trim() || "en-US",
        nowMs,
      });
    } catch {
      return null;
    }
  }, [parsed, timeZone, locale, nowMs]);

  const rows = React.useMemo<OutputRow[]>(() => {
    if (!views) return [];
    const activeZone = isValidTimeZone(timeZone) ? timeZone : "UTC";
    return [
      { key: "seconds", label: "Epoch seconds", value: views.epochSeconds },
      { key: "millis", label: "Epoch milliseconds", value: views.epochMillis },
      { key: "iso-utc", label: "ISO 8601 (UTC)", value: views.isoUtc },
      {
        key: "iso-zone",
        label: `ISO 8601 in ${activeZone} (${views.zoneOffsetLabel})`,
        value: views.isoInZone,
      },
      {
        key: "locale",
        label: `Locale format (${locale.trim() || "en-US"})`,
        value: views.localeFormat,
      },
      { key: "relative", label: "Relative to now", value: views.relative },
    ];
  }, [views, timeZone, locale]);

  const empty = input.trim() === "";

  function swapDirection() {
    if (views) {
      setInput(views.isoUtc);
      setDialect("auto");
    }
  }

  return (
    <div className="space-y-4">
      <p className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        Epoch math, ISO 8601, timezone offsets, and relative formatting run locally in your
        browser through the Intl API. Timestamps are converted on your device and never uploaded.
      </p>

      <p className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
        <CalendarClock className="mt-0.5 size-4 shrink-0" aria-hidden />
        JWT pairing: the exp, iat, and nbf claims are epoch seconds. Decode a token in the{" "}
        <Link href="/tools/jwt-decoder" className="underline underline-offset-2">JWT Decoder</Link>, then
        paste its exp value here to read the expiry as a date in your timezone.
      </p>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-3">
        <div className="flex items-center gap-2">
          <Label htmlFor="timestamp-dialect" className="text-xs text-muted-foreground">Input format</Label>
          <Select value={dialect} onValueChange={(value) => setDialect(value as Dialect)}>
            <SelectTrigger id="timestamp-dialect" size="sm" className="min-w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DIALECT_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-2">
          <Label htmlFor="timestamp-zone" className="text-xs text-muted-foreground">Timezone</Label>
          <Select value={timeZone} onValueChange={setTimeZone}>
            <SelectTrigger id="timestamp-zone" size="sm" className="min-w-56">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="max-h-72">
              {zones.map((zone) => (
                <SelectItem key={zone} value={zone}>{zone}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-2">
          <Label htmlFor="timestamp-locale" className="text-xs text-muted-foreground">Locale</Label>
          <Input
            id="timestamp-locale"
            value={locale}
            onChange={(event) => setLocale(event.target.value)}
            placeholder="en-US"
            className="h-8 w-28 font-mono text-xs"
            spellCheck={false}
          />
        </div>
        <div className="ml-auto flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={swapDirection} disabled={!views}>
            <ArrowLeftRight aria-hidden /> Use ISO UTC as input
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setInput(SAMPLE)}>
            Load sample
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setInput("")}
            disabled={empty}
            aria-label="Clear input"
          >
            <Eraser aria-hidden />
          </Button>
        </div>
      </div>

      <div className="rounded-xl border bg-card">
        <div className="flex items-center justify-between border-b px-3 py-2">
          <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Timestamp input</span>
          <span className="font-mono text-[11px] text-muted-foreground">
            {deviceZone ? `Device timezone: ${deviceZone}` : "Loading device timezone\u2026"}
          </span>
        </div>
        <Textarea
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="1763462400, 1763462400000, 2025-11-18T10:40:00Z, or Wed, 18 Nov 2025 10:40:00 +0000"
          className="h-16 resize-none rounded-b-xl border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
          spellCheck={false}
          aria-invalid={!parsed.ok && !empty}
        />
      </div>

      {nowMs !== null ? (
        <p className="inline-flex items-center gap-2 rounded-full border bg-muted/40 px-3 py-1 font-mono text-[11px] text-muted-foreground">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-2 animate-pulse rounded-full bg-emerald-500 opacity-75" />
            <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
          </span>
          Live: epoch {Math.floor(nowMs / 1000).toLocaleString("en-US")} · {relativeFromNowClient(nowMs)}
        </p>
      ) : null}

      {!parsed.ok && !empty ? (
        <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {parsed.error}
        </p>
      ) : null}

      {parsed.ok && parsed.note ? (
        <p className="flex items-start gap-2 rounded-lg border bg-muted/30 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden /> {parsed.note}
        </p>
      ) : null}

      {empty ? (
        <p className="rounded-lg border bg-muted/30 px-3 py-6 text-center text-xs text-muted-foreground">
          Enter an epoch number, an ISO 8601 string, or RFC 2822-style text to convert. Load the
          sample to see the expected shapes.
        </p>
      ) : null}

      {parsed.ok && rows.length > 0 ? (
        <div className="overflow-hidden rounded-xl border bg-card">
          {rows.map((row) => (
            <div
              key={row.key}
              className="flex items-center justify-between gap-3 border-b px-3 py-2 last:border-b-0"
            >
              <span className="shrink-0 text-[10px] uppercase tracking-wide text-muted-foreground">
                {row.label}
              </span>
              <span className="min-w-0 flex-1 truncate text-right font-mono text-xs" title={row.value}>
                {row.value}
              </span>
              <CopyButton text={row.value} label="Copy" />
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function relativeFromNowClient(nowMs: number): string {
  const formatter = new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  return `${formatter.format(nowMs)} on this device`;
}

