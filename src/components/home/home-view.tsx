import Link from "next/link";
import { ArrowRight, Search, ShieldCheck, Workflow } from "lucide-react";
import { tools } from "@/tools";
import { TOOL_COLLECTIONS } from "@/lib/registry";
import { FEATURED_TOOL_SLUGS, toolsBySlug } from "@/lib/catalog";
import { CollectionCard } from "@/components/catalog/collection-card";
import { ToolCard } from "@/components/catalog/tool-card";
import { ExecutionBadge } from "@/components/shared/execution-badge";
import { RecentTools } from "./recent-tools";

const COLLECTION_HUES = ["cyan", "mint", "citron", "orchid"] as const;

export function HomeView() {
  const featuredTools = toolsBySlug(FEATURED_TOOL_SLUGS);

  return (
    <>
      <section className="relative overflow-hidden border-b">
        <div className="grid-paper absolute inset-0" aria-hidden />
        <div className="workbench-grid absolute inset-0 opacity-55" aria-hidden />
        <div className="relative mx-auto grid min-h-[34rem] max-w-7xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(20rem,0.85fr)] lg:px-8 lg:py-20">
          <div className="max-w-3xl">
            <p className="font-mono text-xs font-medium tracking-[0.15em] text-muted-foreground uppercase">
              Precision workbench · {tools.length} utilities
            </p>
            <h1 className="mt-5 max-w-3xl text-4xl font-semibold leading-[1.02] tracking-[-0.045em] text-balance sm:text-5xl lg:text-6xl">
              Useful tools.{" "}
              <span className="inline-flex flex-col">
                Clear data
                <span className="brushstroke mt-1.5" aria-hidden />
              </span>{" "}
              boundaries.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Focused workspaces for email, network, content, and developer
              operations—organized by task and explicit about what leaves your
              device.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/tools"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground transition-[transform,background-color] hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:translate-y-px"
              >
                Browse all tools
                <ArrowRight className="size-4" strokeWidth={1.8} aria-hidden />
              </Link>
              <Link
                href="#collections"
                className="inline-flex h-11 items-center justify-center rounded-full border bg-background/75 px-5 text-sm font-medium transition-[transform,background-color,border-color] hover:border-primary/30 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:translate-y-px"
              >
                Explore collections
              </Link>
            </div>
          </div>

          <div className="relative border-y border-primary/20 bg-background/75 py-6 backdrop-blur-sm lg:border lg:p-6">
            <div className="flex items-center justify-between gap-4">
              <p className="text-sm font-semibold">Find a workspace</p>
              <span className="font-mono text-[11px] text-muted-foreground">
                Ctrl K
              </span>
            </div>
            <Link
              href="/tools"
              className="mt-4 flex min-h-12 items-center gap-3 rounded-xl border bg-card px-4 text-sm text-muted-foreground transition-[border-color,background-color] hover:border-primary/30 hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Search className="size-4" strokeWidth={1.8} aria-hidden />
              Search by task, format, or protocol…
            </Link>
            <div className="mt-6 grid gap-3">
              <div className="flex items-start gap-3 border-t pt-4">
                <Workflow className="mt-0.5 size-4 text-link" strokeWidth={1.8} aria-hidden />
                <div>
                  <p className="text-sm font-medium">Built around workflows</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    Collections replace the old flat category wall.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 border-t pt-4">
                <ShieldCheck className="mt-0.5 size-4 text-link" strokeWidth={1.8} aria-hidden />
                <div>
                  <p className="text-sm font-medium">Local-first, not vague</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    Every tool declares its execution and retention model.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-b bg-card/35">
        <div className="mx-auto grid max-w-7xl gap-5 px-4 py-7 sm:px-6 md:grid-cols-[auto_1fr] md:items-center lg:px-8">
          <div>
            <h2 className="text-sm font-semibold">Know before you run</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              The same language appears on every tool page.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 md:justify-end">
            <ExecutionBadge mode="on-device" />
            <ExecutionBadge mode="server" />
            <ExecutionBadge mode="external-provider" />
          </div>
        </div>
      </section>

      <section id="collections" className="scroll-mt-20 border-b">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Start with the job, not the jargon.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
              {TOOL_COLLECTIONS.length} focused collections bring related operations together and
              expose the tools that belong in the same workflow.
            </p>
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {TOOL_COLLECTIONS.map((collection, index) => (
              <CollectionCard
                key={collection.id}
                collection={collection}
                accentHue={COLLECTION_HUES[index % COLLECTION_HUES.length]}
              />
            ))}
          </div>
        </div>
      </section>

      <RecentTools />
      <section>
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                Featured workspaces
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                A practical cross-section of the catalog, from campaign quality
                to DNS diagnostics and structured data.
              </p>
            </div>
            <Link href="/tools" className="inline-flex items-center gap-2 text-sm font-medium text-link hover:underline hover:underline-offset-4">
              View all {tools.length} tools
              <ArrowRight className="size-4" strokeWidth={1.8} aria-hidden />
            </Link>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {featuredTools.map((tool) => (
              <div key={tool.slug} className="shot-shadow rounded-2xl">
                <ToolCard tool={tool} featured />
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-y bg-[#0a0d16] text-[#fcfcfd]">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-[1fr_auto] md:items-center lg:px-8">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">
              Trust is part of the interface.
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#fcfcfd]/75">
              ToolHub distinguishes device processing, first-party server work,
              and external providers before you submit anything.
            </p>
          </div>
          <Link
            href="/privacy"
            className="inline-flex h-11 items-center justify-center rounded-full border border-[#fcfcfd]/40 px-5 text-sm font-medium text-[#fcfcfd] transition-[transform,background-color,border-color] hover:border-[#fcfcfd]/70 hover:bg-[#fcfcfd]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fcfcfd] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0d16] active:translate-y-px"
          >
            Review data handling
          </Link>
        </div>
      </section>
    </>
  );
}
