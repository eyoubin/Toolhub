"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { tools } from "@/tools";
import { TOOL_COLLECTIONS, searchTools } from "@/lib/registry";
import { en } from "@/i18n/dictionaries/en";
import { ExecutionBadge } from "@/components/shared/execution-badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";

const noopSubscribe = () => () => {};
const getShortcutSnapshot = () =>
  /Mac|iP(hone|ad|od)/.test(navigator.platform) ? "⌘K" : "Ctrl K";
const getServerShortcut = () => "Ctrl K";

export function CommandPalette() {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const router = useRouter();
  const shortcut = React.useSyncExternalStore(
    noopSubscribe,
    getShortcutSnapshot,
    getServerShortcut,
  );

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.key.toLowerCase() === "k" &&
        (event.metaKey || event.ctrlKey)
      ) {
        event.preventDefault();
        setOpen((value) => !value);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const select = React.useCallback(
    (slug: string) => {
      setOpen(false);
      router.push(`/tools/${slug}`);
    },
    [router],
  );

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        className="gap-2 font-normal text-muted-foreground"
        aria-label={en.search}
      >
        <Search aria-hidden />
        <span className="hidden sm:inline">{en.search}</span>
        <kbd className="pointer-events-none hidden rounded border bg-muted px-1.5 font-mono text-[10px] font-medium sm:inline-block">
          {shortcut}
        </kbd>
      </Button>

      {/* Title/description live INSIDE DialogContent (Radix requires it);
          shadcn's CommandDialog renders them outside the portal, which
          crashes the webview renderer in this environment. */}
      <Dialog
        open={open}
        onOpenChange={(value) => {
          setOpen(value);
          if (!value) setQuery("");
        }}
      >
        <DialogContent className="top-[15%] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-xl">
          <DialogHeader className="sr-only">
            <DialogTitle>{en.search}</DialogTitle>
            <DialogDescription>{en.searchDescription}</DialogDescription>
          </DialogHeader>
          <Command className="rounded-xl" shouldFilter={false}>
            <CommandInput
              placeholder={en.search}
              value={query}
              onValueChange={setQuery}
            />
            <CommandList className="max-h-96">
              <CommandEmpty>{en.searchEmpty}</CommandEmpty>
              {TOOL_COLLECTIONS.map((collection) => {
                const collectionTools = searchTools(tools, query).filter(
                  (tool) => tool.collection === collection.id,
                );
                if (collectionTools.length === 0) return null;
                return (
                  <CommandGroup key={collection.id} heading={collection.label}>
                    {collectionTools.map((tool) => (
                      <CommandItem
                        key={tool.slug}
                        value={tool.slug}
                        onSelect={() => select(tool.slug)}
                      >
                        <tool.icon aria-hidden />
                        <span>{tool.name}</span>
                        <ExecutionBadge
                          mode={tool.processing.execution}
                          compact
                          className="ml-auto"
                        />
                      </CommandItem>
                    ))}
                  </CommandGroup>
                );
              })}
            </CommandList>
          </Command>
        </DialogContent>
      </Dialog>
    </>
  );
}
