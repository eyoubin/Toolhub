"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, History } from "lucide-react";
import { getTool } from "@/tools";
import {
  RECENT_TOOLS_CAP,
  RECENT_TOOLS_STORAGE_KEY,
  parseRecentTools,
} from "@/lib/recent-tools";

const EMPTY_SLUGS: string[] = [];

let cachedRaw: string | null | undefined;
let cachedSlugs: string[] = EMPTY_SLUGS;

const noopSubscribe = () => () => {};

/** Client-only snapshot; identity-stable so useSyncExternalStore stays quiet. */
const getRecentSlugs = (): string[] => {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(RECENT_TOOLS_STORAGE_KEY);
  } catch {
    raw = null;
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedSlugs = parseRecentTools(raw).map((entry) => entry.slug);
  }
  return cachedSlugs;
};

const getServerSlugs = (): string[] => EMPTY_SLUGS;

/**
 * Client island on the home view. Reads `toolhub.recent` from localStorage
 * through useSyncExternalStore, so server render and first client render
 * agree (an empty list) and the section stays hidden for no-JS visitors.
 */
export function RecentTools() {
  const slugs = React.useSyncExternalStore(
    noopSubscribe,
    getRecentSlugs,
    getServerSlugs,
  );

  const recent = slugs
    .map((slug) => getTool(slug))
    .filter((tool): tool is NonNullable<typeof tool> => tool !== undefined)
    .slice(0, RECENT_TOOLS_CAP);

  if (recent.length === 0) return null;

  return (
    <section aria-labelledby="recent-tools-heading" className="border-b">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2">
          <History className="size-4 text-link" strokeWidth={1.8} aria-hidden />
          <h2 id="recent-tools-heading" className="text-sm font-semibold">
            Recent workspaces
          </h2>
        </div>
        <ul className="mt-4 flex flex-wrap gap-2.5">
          {recent.map((tool) => {
            const Icon = tool.icon;
            return (
              <li key={tool.slug}>
                <Link
                  href={tool.path}
                  className="group inline-flex items-center gap-2.5 rounded-xl border border-border/80 bg-card px-3.5 py-2.5 text-sm transition-[border-color,background-color] hover:border-primary/35 hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  <Icon className="size-4 text-link" strokeWidth={1.7} aria-hidden />
                  <span className="font-medium">{tool.name}</span>
                  <ArrowUpRight
                    className="size-3.5 text-muted-foreground transition-colors group-hover:text-link"
                    strokeWidth={1.7}
                    aria-hidden
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
