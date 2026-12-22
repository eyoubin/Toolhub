import Link from "next/link";
import { ArrowRight, SearchX } from "lucide-react";

export default function NotFound() {
  return (
    <section className="relative overflow-hidden border-b">
      <div className="workbench-grid absolute inset-0 opacity-45" aria-hidden />
      <div className="relative mx-auto flex min-h-[32rem] max-w-5xl flex-col justify-center px-4 py-16 sm:px-6 lg:px-8">
        <span className="flex size-11 items-center justify-center rounded-xl border bg-card text-link">
          <SearchX className="size-5" strokeWidth={1.7} aria-hidden />
        </span>
        <p className="mt-8 font-mono text-xs font-medium tracking-[0.15em] text-muted-foreground uppercase">
          Error 404
        </p>
        <h1 className="mt-4 max-w-2xl text-3xl font-semibold tracking-[-0.04em] sm:text-5xl">
          This workspace is off the grid.
        </h1>
        <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground">
          The page may have moved, the URL may be incomplete, or the workspace
          is not part of the public catalog.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/tools"
            className="inline-flex h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            Browse all tools
            <ArrowRight className="size-4" strokeWidth={1.8} aria-hidden />
          </Link>
          <Link
            href="/"
            className="inline-flex h-11 items-center rounded-full border bg-background px-5 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            Back to ToolHub
          </Link>
        </div>
      </div>
    </section>
  );
}
