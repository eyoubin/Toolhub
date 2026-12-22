import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";
import { collectionLabel } from "@/lib/registry";
import { ExecutionBadge } from "@/components/shared/execution-badge";
import { cn } from "cn";

export function ToolCard({
  tool,
  featured = false,
  className,
}: {
  tool: ToolDescriptor;
  featured?: boolean;
  className?: string;
}) {
  const Icon = tool.icon;

  return (
    <Link
      href={tool.path}
      className={cn(
        "group relative flex min-h-52 flex-col border border-border/80 bg-card px-5 py-5 transition-[border-color,background-color,transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-[0_18px_50px_-30px_oklch(0.38_0.12_250/0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:translate-y-0",
        featured ? "rounded-2xl" : "rounded-2xl",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-4">
        <span className="flex size-10 items-center justify-center rounded-lg border bg-muted/45 text-link">
          <Icon className="size-[19px]" strokeWidth={1.7} aria-hidden />
        </span>
        <ArrowUpRight
          className="size-4 text-muted-foreground transition-[transform,color] group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-link"
          strokeWidth={1.7}
          aria-hidden
        />
      </div>
      <div className="mt-5">
        <p className="text-[11px] font-medium tracking-wide text-muted-foreground">
          {collectionLabel(tool.collection)}
        </p>
        <h3 className="mt-1.5 text-base font-semibold tracking-tight text-card-foreground">
          {tool.name}
        </h3>
        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted-foreground">
          {tool.description}
        </p>
      </div>
      <div className="mt-auto flex items-end justify-between gap-3 pt-5">
        <ExecutionBadge mode={tool.processing.execution} compact />
        {tool.status.state !== "stable" ? (
          <span className="rounded-full border px-2 py-1 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
            {tool.status.state}
          </span>
        ) : null}
      </div>
    </Link>
  );
}
