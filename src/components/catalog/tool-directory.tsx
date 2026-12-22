"use client";

import * as React from "react";
import { Search, X } from "lucide-react";
import type {
  ToolCollection,
  ToolExecutionMode,
} from "@/lib/registry";
import {
  TOOL_COLLECTIONS,
  searchTools,
} from "@/lib/registry";
import { tools } from "@/tools";
import { ToolCard } from "@/components/catalog/tool-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const EXECUTION_FILTERS: Array<{
  id: ToolExecutionMode;
  label: string;
}> = [
  { id: "on-device", label: "On-device" },
  { id: "server", label: "Server lookup" },
  { id: "external-provider", label: "External provider" },
];

/** Explicit allow-list of shareable query params mapped to filter state. */
const FILTER_PARAMS = ["q", "collection", "execution"] as const;

export function ToolDirectory({
  initialQuery = "",
  initialCollection = null,
}: {
  initialQuery?: string;
  initialCollection?: ToolCollection | null;
}) {
  const [query, setQuery] = React.useState(initialQuery);
  const [collection, setCollection] = React.useState<ToolCollection | null>(
    initialCollection,
  );
  const [execution, setExecution] =
    React.useState<ToolExecutionMode | null>(null);

  // Hydrate filter state from the URL once on mount. Reading
  // window.location.search in an effect (never during render) avoids an SSR
  // hydration mismatch. Unknown params, and values that do not match a valid
  // facet, are ignored.

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const queryParam = params.get("q") ?? "";
    const collectionParam = params.get("collection");
    const executionParam = params.get("execution");

    // One-time URL hydration on mount; reading window during render would
    // break SSR hydration, so this cannot live in useState's initializer.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setQuery(queryParam);
    setCollection(
      collectionParam &&
        TOOL_COLLECTIONS.some((item) => item.id === collectionParam)
        ? (collectionParam as ToolCollection)
        : null,
    );
    setExecution(
      executionParam &&
        EXECUTION_FILTERS.some((item) => item.id === executionParam)
        ? (executionParam as ToolExecutionMode)
        : null,
    );
  }, []);

  // Reflect filter state into the address bar without navigation:
  // history.replaceState intentionally creates no history entry, so filter
  // tweaks never pollute back/forward. A full page load (e.g. from a shared
  // URL) reproduces the filtered view. Params at their default are omitted,
  // so the default state is a clean /tools with no query string.

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    for (const key of FILTER_PARAMS) params.delete(key);
    if (query) params.set("q", query);
    if (collection) params.set("collection", collection);
    if (execution) params.set("execution", execution);

    const queryString = params.toString();
    window.history.replaceState(
      null,
      "",
      queryString
        ? `${window.location.pathname}?${queryString}`
        : window.location.pathname,
    );
  }, [query, collection, execution]);

  const visible = React.useMemo(
    () =>
      searchTools(tools, query).filter(
        (tool) =>
          (!collection || tool.collection === collection) &&
          (!execution || tool.processing.execution === execution),
      ),
    [query, collection, execution],
  );

  const reset = () => {
    setQuery("");
    setCollection(null);
    setExecution(null);
  };

  const hasFilters = Boolean(query || collection || execution);

  return (
    <div>
      <div className="border-y bg-card/60">
        <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8">
          <div className="grid gap-4 lg:grid-cols-[minmax(16rem,1fr)_auto] lg:items-center">
            <label className="relative block">
              <span className="sr-only">Search all tools</span>
              <Search
                className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                strokeWidth={1.8}
                aria-hidden
              />
              <Input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search by task, format, or protocol…"
                className="h-11 rounded-xl bg-background pl-10 pr-10"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="absolute right-2 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label="Clear search"
                >
                  <X className="size-4" strokeWidth={1.8} aria-hidden />
                </button>
              ) : null}
            </label>
            <div className="flex flex-wrap gap-2" aria-label="Execution filters">
              {EXECUTION_FILTERS.map((item) => (
                <Button
                  key={item.id}
                  type="button"
                  variant={execution === item.id ? "default" : "outline"}
                  size="sm"
                  className="rounded-full"
                  aria-pressed={execution === item.id}
                  onClick={() =>
                    setExecution((current) =>
                      current === item.id ? null : item.id,
                    )
                  }
                >
                  {item.label}
                </Button>
              ))}
            </div>
          </div>
          <div
            className="mt-3 flex flex-wrap gap-2"
            aria-label="Collection filters"
          >
            <Button
              type="button"
              variant={collection === null ? "secondary" : "ghost"}
              size="sm"
              className="rounded-full"
              aria-pressed={collection === null}
              onClick={() => setCollection(null)}
            >
              All workspaces
            </Button>
            {TOOL_COLLECTIONS.map((item) => (
              <Button
                key={item.id}
                type="button"
                variant={collection === item.id ? "secondary" : "ghost"}
                size="sm"
                className="rounded-full"
                aria-pressed={collection === item.id}
                onClick={() =>
                  setCollection((current) =>
                    current === item.id ? null : item.id,
                  )
                }
              >
                {item.label}
              </Button>
            ))}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        <div className="mb-5 flex items-center justify-between gap-4">
          <p
            className="text-sm text-muted-foreground"
            aria-live="polite"
            aria-atomic="true"
          >
            <span className="font-mono font-medium tabular-nums text-foreground">
              {visible.length}
            </span>{" "}
            {visible.length === 1 ? "workspace" : "workspaces"}
          </p>
          {hasFilters ? (
            <Button type="button" variant="ghost" size="sm" onClick={reset}>
              Reset filters
            </Button>
          ) : null}
        </div>

        {visible.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {visible.map((tool) => (
              <ToolCard key={tool.slug} tool={tool} />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed px-6 py-16 text-center">
            <Search
              className="mx-auto size-6 text-muted-foreground"
              strokeWidth={1.6}
              aria-hidden
            />
            <h2 className="mt-4 text-base font-semibold">No matching workspaces</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
              Try a protocol, format, or action such as “DNS”, “convert”, or
              “clean”.
            </p>
            <Button type="button" variant="outline" className="mt-5" onClick={reset}>
              Show all tools
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}


