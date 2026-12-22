"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ToolError({ reset }: { reset: () => void }) {
  return (
    <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="border-y border-destructive/25 py-8">
        <AlertTriangle className="size-5 text-destructive" strokeWidth={1.7} aria-hidden />
        <h1 className="mt-5 text-2xl font-semibold tracking-tight">
          This workspace stopped unexpectedly.
        </h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">
          Retry the workspace. ToolHub will not automatically repeat a network
          request until you choose its action again.
        </p>
        <Button type="button" className="mt-6" onClick={reset}>
          <RotateCcw strokeWidth={1.8} aria-hidden />
          Retry workspace
        </Button>
      </div>
    </section>
  );
}
