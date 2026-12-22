import { cn } from "cn";

export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "grid size-8 grid-cols-2 gap-[3px] rounded-lg bg-primary p-[7px] text-primary-foreground",
        className,
      )}
      aria-hidden
    >
      <span className="rounded-[1px] bg-current" />
      <span className="rounded-[1px] border border-current" />
      <span className="rounded-[1px] border border-current" />
      <span className="rounded-[1px] bg-current" />
    </span>
  );
}
