"use client";

import * as React from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { TOOL_COLLECTIONS } from "@/lib/registry";
import { Button } from "@/components/ui/button";

export function MobileNavigation() {
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <div className="lg:hidden">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={open ? "Close navigation" : "Open navigation"}
        aria-expanded={open}
        aria-controls="mobile-navigation"
        onClick={() => setOpen((value) => !value)}
      >
        {open ? (
          <X className="size-5" strokeWidth={1.8} aria-hidden />
        ) : (
          <Menu className="size-5" strokeWidth={1.8} aria-hidden />
        )}
      </Button>

      {open ? (
        <div
          id="mobile-navigation"
          className="fixed inset-x-0 top-14 z-40 border-b bg-background shadow-[0_24px_60px_-40px_oklch(0.25_0.08_250/0.6)]"
        >
          <nav aria-label="Mobile navigation" className="px-4 py-5">
            <Link
              href="/tools"
              onClick={() => setOpen(false)}
              className="flex min-h-11 items-center border-b py-2.5 text-sm font-semibold"
            >
              All tools
            </Link>
            <div className="grid gap-1 py-3">
              {TOOL_COLLECTIONS.map((collection) => (
                <Link
                  key={collection.id}
                  href={`/collections/${collection.id}`}
                  onClick={() => setOpen(false)}
                  className="rounded-lg px-3 py-3 text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="font-medium">{collection.label}</span>
                  <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
                    {collection.description}
                  </span>
                </Link>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2 border-t pt-4 text-sm">
              <Link
                href="/privacy"
                onClick={() => setOpen(false)}
                className="rounded-lg border px-3 py-2.5 text-center font-medium"
              >
                Data & privacy
              </Link>
              <Link
                href="/about"
                onClick={() => setOpen(false)}
                className="rounded-lg border px-3 py-2.5 text-center font-medium"
              >
                About
              </Link>
            </div>
          </nav>
        </div>
      ) : null}
    </div>
  );
}

