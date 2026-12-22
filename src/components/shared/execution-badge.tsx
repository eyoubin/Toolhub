import {
  Cloud,
  HardDrive,
  Network,
  type LucideIcon,
} from "lucide-react";
import { cn } from "cn";
import {
  executionLabel,
  type ToolExecutionMode,
} from "@/lib/registry";

const EXECUTION_STYLE: Record<
  ToolExecutionMode,
  { icon: LucideIcon; className: string; dot: string }
> = {
  "on-device": {
    icon: HardDrive,
    className:
      "border-emerald-600/25 bg-emerald-500/8 text-emerald-800 dark:text-emerald-300",
    dot: "bg-emerald-500",
  },
  server: {
    icon: Network,
    className:
      "border-blue-600/25 bg-blue-500/8 text-blue-800 dark:text-blue-300",
    dot: "bg-blue-500",
  },
  "external-provider": {
    icon: Cloud,
    className:
      "border-amber-600/25 bg-amber-500/8 text-amber-900 dark:text-amber-300",
    dot: "bg-amber-500",
  },
};

export function ExecutionBadge({
  mode,
  compact = false,
  className,
}: {
  mode: ToolExecutionMode;
  compact?: boolean;
  className?: string;
}) {
  const style = EXECUTION_STYLE[mode];
  const Icon = style.icon;

  return (
    <span
      className={cn(
        "inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium leading-none",
        style.className,
        className,
      )}
    >
      {compact ? (
        <span className={cn("size-1.5 rounded-full", style.dot)} aria-hidden />
      ) : (
        <Icon className="size-3" strokeWidth={1.8} aria-hidden />
      )}
      {executionLabel(mode)}
    </span>
  );
}
