"use client";

import * as React from "react";
import {
  RECENT_TOOLS_STORAGE_KEY,
  parseRecentTools,
  recordRecentToolVisit,
  serializeRecentTools,
} from "@/lib/recent-tools";

export function VisitRecorder({ slug }: { slug: string }) {
  React.useEffect(() => {
    try {
      const raw = window.localStorage.getItem(RECENT_TOOLS_STORAGE_KEY);
      const next = recordRecentToolVisit(parseRecentTools(raw), slug);
      window.localStorage.setItem(
        RECENT_TOOLS_STORAGE_KEY,
        serializeRecentTools(next),
      );
    } catch {
      // Private mode or storage disabled: recents stay best-effort.
    }
  }, [slug]);

  return null;
}
