"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Client-only entry: the tool is 100% browser-side (Web Worker, clipboard,
 * localStorage), so it skips SSR entirely and renders a skeleton on the server.
 */
const LatinCyrillicTool = dynamic(() => import("./latin-cyrillic-tool"), {
  ssr: false,
  loading: () => (
    <div className="space-y-4">
      <Skeleton className="h-10 w-full rounded-lg" />
      <Skeleton className="h-16 w-full rounded-lg" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-72 rounded-xl" />
        <Skeleton className="h-72 rounded-xl" />
      </div>
    </div>
  ),
});

export default function LatinCyrillicRoot() {
  return <LatinCyrillicTool />;
}
