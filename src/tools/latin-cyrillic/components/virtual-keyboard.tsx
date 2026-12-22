"use client";

import * as React from "react";
import { Keyboard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "cn";

const ROWS = [
  "абвгдеёжзий".split(""),
  "клмнопрстуф".split(""),
  "хцчшщъыьэюя".split(""),
];

export function VirtualKeyboard({
  onInsert,
}: {
  onInsert: (char: string) => void;
}) {
  const [open, setOpen] = React.useState(false);

  return (
    <div className="rounded-lg border bg-muted/30">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center gap-2 px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <Keyboard className="size-4" aria-hidden />
        Virtual Cyrillic keyboard
        <span className="ml-auto text-xs">{open ? "Hide" : "Show"}</span>
      </button>
      {open ? (
        <div className="space-y-1.5 border-t p-3">
          {ROWS.map((row, i) => (
            <div key={i} className="flex flex-wrap gap-1">
              {row.map((letter) => (
                <button
                  key={letter}
                  type="button"
                  onClick={() => onInsert(letter)}
                  aria-label={`Insert ${letter}`}
                  className={cn(
                    "h-8 min-w-8 rounded-md border bg-background px-2 font-mono text-sm",
                    "hover:bg-accent hover:text-accent-foreground active:translate-y-px",
                  )}
                >
                  {letter}
                </button>
              ))}
            </div>
          ))}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onInsert("CAPS")}
            className="mt-1 text-xs text-muted-foreground"
          >
            Toggle UPPERCASE
          </Button>
        </div>
      ) : null}
    </div>
  );
}
