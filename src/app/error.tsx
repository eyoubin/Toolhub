"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <section className="mx-auto flex min-h-[28rem] max-w-4xl flex-col justify-center px-4 py-16 sm:px-6 lg:px-8">
      <span className="flex size-11 items-center justify-center rounded-xl border border-destructive/25 bg-destructive/8 text-destructive">
        <AlertTriangle className="size-5" strokeWidth={1.7} aria-hidden />
      </span>
      <p className="mt-8 font-mono text-xs font-medium tracking-[0.15em] text-destructive uppercase">
        Workspace interrupted
      </p>
      <h1 className="mt-4 text-3xl font-semibold tracking-[-0.035em]">
        ToolHub could not finish this view.
      </h1>
      <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground">
        Your input has not been submitted again. Retry the view, or return to the
        tools directory if the problem continues.
      </p>
      <div className="mt-7">
        <Button type="button" onClick={reset}>
          <RotateCcw strokeWidth={1.8} aria-hidden />
          Retry
        </Button>
      </div>
    </section>
  );
}
