import Link from "next/link";
import {
  ArrowRight,
  Braces,
  FileText,
  FolderOpen,
  Link2,
  MailCheck,
  Network,
} from "lucide-react";
import {
  TOOL_COLLECTIONS,
  type ToolCollection,
} from "@/lib/registry";
import { toolsForCollection } from "@/lib/catalog";
import { cn } from "cn";

const COLLECTION_ICON = {
  "email-deliverability": MailCheck,
  "network-dns": Network,
  "text-content": FileText,
  "developer-data": Braces,
  "files-documents": FolderOpen,
  "media-links": Link2,
} satisfies Record<ToolCollection, typeof MailCheck>;

const COLLECTION_ACCENT: Record<ToolCollection, string> = {
  "email-deliverability": "bg-cyan-500/10 text-cyan-700 dark:text-cyan-300",
  "network-dns": "bg-blue-500/10 text-blue-700 dark:text-blue-300",
  "text-content": "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  "developer-data": "bg-orange-500/10 text-orange-800 dark:text-orange-300",
  "files-documents": "bg-violet-500/10 text-violet-700 dark:text-violet-300",
  "media-links": "bg-rose-500/10 text-rose-700 dark:text-rose-300",
};

export type CollectionAccentHue = "cyan" | "mint" | "citron" | "orchid";

const ACCENT_HUE_CLASS: Record<CollectionAccentHue, string> = {
  cyan: "card-arc card-arc-cyan glow-cyan",
  mint: "card-arc card-arc-mint glow-mint",
  citron: "card-arc card-arc-citron glow-citron",
  orchid: "card-arc card-arc-orchid glow-orchid",
};

export function CollectionCard({
  collection,
  accentHue,
  className,
}: {
  collection: (typeof TOOL_COLLECTIONS)[number];
  accentHue?: CollectionAccentHue;
  className?: string;
}) {
  const Icon = COLLECTION_ICON[collection.id];
  const collectionTools = toolsForCollection(collection.id);

  return (
    <Link
      href={`/collections/${collection.id}`}
      className={cn(
        "group flex min-h-60 flex-col rounded-2xl border bg-card p-5 transition-[border-color,background-color,transform,box-shadow] hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-[0_18px_50px_-30px_oklch(0.38_0.12_250/0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:translate-y-0",
        accentHue ? ACCENT_HUE_CLASS[accentHue] : undefined,
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <span
          className={cn(
            "flex size-10 items-center justify-center rounded-lg",
            COLLECTION_ACCENT[collection.id],
          )}
        >
          <Icon className="size-[19px]" strokeWidth={1.7} aria-hidden />
        </span>
        <span className="font-mono text-xs tabular-nums text-muted-foreground">
          {String(collectionTools.length).padStart(2, "0")} tools
        </span>
      </div>
      <h3 className="mt-5 text-lg font-semibold tracking-tight">
        {collection.label}
      </h3>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        {collection.description}
      </p>
      <div className="mt-auto flex items-end justify-between gap-3 pt-5">
        <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
          {collectionTools.slice(0, 3).map((tool) => tool.name).join(" · ")}
        </p>
        <ArrowRight
          className="size-4 shrink-0 text-muted-foreground transition-[transform,color] group-hover:translate-x-1 group-hover:text-link"
          strokeWidth={1.7}
          aria-hidden
        />
      </div>
    </Link>
  );
}
