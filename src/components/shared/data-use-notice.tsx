import { Cloud, HardDrive, Network } from "lucide-react";
import type { ToolProcessing } from "@/lib/registry";
import { cn } from "cn";

const STYLE = {
  "on-device": {
    icon: HardDrive,
    border: "border-emerald-600/25",
    iconClass: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  },
  server: {
    icon: Network,
    border: "border-blue-600/25",
    iconClass: "bg-blue-500/10 text-blue-700 dark:text-blue-300",
  },
  "external-provider": {
    icon: Cloud,
    border: "border-amber-600/25",
    iconClass: "bg-amber-500/10 text-amber-800 dark:text-amber-300",
  },
} as const;

export function DataUseNotice({
  processing,
  compact = false,
  className,
}: {
  processing: ToolProcessing;
  compact?: boolean;
  className?: string;
}) {
  const style = STYLE[processing.execution];
  const Icon = style.icon;
  const providers = processing.providers.map((provider) => provider.name).join(", ");

  return (
    <section
      aria-labelledby="data-use-heading"
      className={cn(
        "border-y bg-muted/20",
        style.border,
        compact ? "px-4 py-3" : "px-4 py-4 sm:px-5",
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg",
            style.iconClass,
          )}
        >
          <Icon className="size-4" strokeWidth={1.8} aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 id="data-use-heading" className="text-sm font-semibold">
            What leaves your device
          </h2>
          <p className="mt-1 max-w-4xl text-sm leading-relaxed text-muted-foreground">
            {processing.summary}
          </p>
          {!compact && processing.execution !== "on-device" ? (
            <dl className="mt-3 grid gap-2 text-xs text-muted-foreground sm:grid-cols-2">
              <div>
                <dt className="font-medium text-foreground">Data sent</dt>
                <dd className="mt-0.5">{processing.dataSent.join(", ")}</dd>
              </div>
              <div>
                <dt className="font-medium text-foreground">
                  {providers ? "Providers & retention" : "Retention"}
                </dt>
                <dd className="mt-0.5">
                  {providers ? `${providers}. ` : ""}
                  {processing.retention.details}
                </dd>
              </div>
            </dl>
          ) : null}
        </div>
      </div>
    </section>
  );
}
