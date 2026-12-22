"use client";

import * as React from "react";
import { Keyboard } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const OPEN_EVENT = "toolhub:open-shortcuts";

const noopSubscribe = () => () => {};
const getPaletteShortcut = () =>
  /Mac|iP(hone|ad|od)/.test(navigator.platform) ? "⌘K" : "Ctrl K";
const getServerPaletteShortcut = () => "Ctrl K";

const isTextEntryTarget = (target: EventTarget | null): boolean => {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    /^(input|textarea|select)$/i.test(target.tagName)
  );
};

interface ShortcutRow {
  keys: string[];
  description: string;
}

/**
 * Global keyboard-shortcuts reference. Rendered beside the command palette in
 * the header; the footer trigger opens it through a custom window event.
 *
 * Accessibility is delegated to Radix Dialog (role="dialog", aria-modal,
 * focus trap, Esc to close, focus restored to the trigger on dismiss).
 * prefers-reduced-motion is honored globally in globals.css and reinforced
 * with motion-reduce utilities on the dialog content.
 */
export function ShortcutsOverlay() {
  const [open, setOpen] = React.useState(false);
  const paletteShortcut = React.useSyncExternalStore(
    noopSubscribe,
    getPaletteShortcut,
    getServerPaletteShortcut,
  );

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (event.key !== "?") return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (isTextEntryTarget(event.target)) return;
      event.preventDefault();
      setOpen(true);
    };
    const onOpenRequest = () => setOpen(true);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener(OPEN_EVENT, onOpenRequest);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener(OPEN_EVENT, onOpenRequest);
    };
  }, []);

  const shortcuts: ShortcutRow[] = [
    {
      keys: [paletteShortcut],
      description: "Search every workspace from anywhere",
    },
    { keys: ["Esc"], description: "Close the open dialog or menu" },
    { keys: ["?"], description: "Show this shortcut reference" },
  ];

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className="text-muted-foreground"
        aria-label="Keyboard shortcuts"
        onClick={() => setOpen(true)}
      >
        <Keyboard aria-hidden />
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="gap-0 overflow-hidden p-0 motion-reduce:animate-none motion-reduce:transition-none sm:max-w-md">
          <DialogHeader className="border-b px-4 py-3">
            <DialogTitle className="text-sm font-semibold">
              Keyboard shortcuts
            </DialogTitle>
            <DialogDescription className="text-xs">
              Global shortcuts that work anywhere in ToolHub.
            </DialogDescription>
          </DialogHeader>
          <ul className="divide-y px-4 py-1">
            {shortcuts.map((shortcut) => (
              <li
                key={shortcut.description}
                className="flex items-center justify-between gap-6 py-2.5"
              >
                <span className="text-sm text-muted-foreground">
                  {shortcut.description}
                </span>
                <span className="flex shrink-0 gap-1">
                  {shortcut.keys.map((key) => (
                    <kbd
                      key={key}
                      className="pointer-events-none rounded border bg-muted px-1.5 font-mono text-[10px] font-medium"
                    >
                      {key}
                    </kbd>
                  ))}
                </span>
              </li>
            ))}
          </ul>
          <p className="border-t px-4 py-3 text-xs leading-relaxed text-muted-foreground">
            Per-workspace shortcuts are shown inside each tool when available.
          </p>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Footer discoverability trigger; opens the header-mounted overlay. */
export function ShortcutsFooterButton() {
  return (
    <Button
      type="button"
      variant="ghost"
      size="xs"
      className="text-muted-foreground"
      aria-label="Keyboard shortcuts"
      onClick={() => window.dispatchEvent(new CustomEvent(OPEN_EVENT))}
    >
      <Keyboard aria-hidden />
      Shortcuts
    </Button>
  );
}
