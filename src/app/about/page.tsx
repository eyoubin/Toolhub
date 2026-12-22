import Link from "next/link";
import { createSeoMetadata } from "@/lib/seo";
import { ArrowRight } from "lucide-react";
import { TOOL_COLLECTIONS } from "@/lib/registry";
import { tools } from "@/tools";

export const metadata = createSeoMetadata({
  title: "About ToolHub",
  description:
    "Why ToolHub organizes professional utilities around focused workflows and explicit data boundaries.",
  path: "/about",
  keywords: ["about ToolHub", "precision web tools", "local-first tools"],
});

export default function AboutPage() {
  return (
    <article className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <p className="font-mono text-xs font-medium tracking-[0.15em] text-muted-foreground uppercase">About ToolHub</p>
      <h1 className="mt-4 max-w-4xl text-3xl font-semibold tracking-[-0.04em] sm:text-5xl">
        A precision workbench, not a pile of demos.
      </h1>
      <p className="mt-6 max-w-3xl text-base leading-relaxed text-muted-foreground sm:text-lg">
        ToolHub brings small but consequential operations into focused,
        keyboard-friendly workspaces. The product is local-first, transparent
        about network use, and organized around the job someone is trying to
        finish.
      </p>

      <section className="mt-14 grid gap-px overflow-hidden rounded-2xl border bg-border md:grid-cols-3">
        <div className="bg-card p-6">
          <p className="font-mono text-3xl font-semibold tabular-nums">{tools.length}</p>
          <h2 className="mt-5 text-base font-semibold">Live workspaces</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Purpose-built interfaces with copy, export, validation, and error states.
          </p>
        </div>
        <div className="bg-card p-6">
          <p className="font-mono text-3xl font-semibold tabular-nums">{TOOL_COLLECTIONS.length}</p>
          <h2 className="mt-5 text-base font-semibold">Operational collections</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Email, network, text, developer, file, and media workflows with contextual links.
          </p>
        </div>
        <div className="bg-card p-6">
          <p className="font-mono text-3xl font-semibold tabular-nums">3</p>
          <h2 className="mt-5 text-base font-semibold">Execution models</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            On-device, server lookup, and external provider—named before use.
          </p>
        </div>
      </section>

      <section className="mt-14 border-t pt-10">
        <h2 className="text-2xl font-semibold tracking-tight">Design principles</h2>
        <div className="mt-6 grid gap-8 md:grid-cols-3">
          <div><h3 className="font-semibold">Focused</h3><p className="mt-2 text-sm leading-relaxed text-muted-foreground">One workspace should make one operational job easier to understand and complete.</p></div>
          <div><h3 className="font-semibold">Inspectable</h3><p className="mt-2 text-sm leading-relaxed text-muted-foreground">Limits, providers, retention, and incomplete checks belong in the interface.</p></div>
          <div><h3 className="font-semibold">Composable</h3><p className="mt-2 text-sm leading-relaxed text-muted-foreground">Related tools and stable collections create workflows instead of dead ends.</p></div>
        </div>
        <Link href="/tools" className="mt-10 inline-flex items-center gap-2 text-sm font-medium text-link hover:underline hover:underline-offset-4">
          Browse the workbench
          <ArrowRight className="size-4" strokeWidth={1.8} aria-hidden />
        </Link>
      </section>
    </article>
  );
}
