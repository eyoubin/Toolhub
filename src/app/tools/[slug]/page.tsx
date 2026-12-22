import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ChevronRight } from "lucide-react";
import { tools, getTool } from "@/tools";
import { ToolRuntime } from "@/tools/runtime";
import { collectionLabel } from "@/lib/registry";
import {
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
  buildSoftwareApplicationJsonLd,
  createToolMetadata,
} from "@/lib/seo";
import { relatedTools } from "@/lib/catalog";
import { toolGuides } from "@/content/tool-guides";
import { ExecutionBadge } from "@/components/shared/execution-badge";
import { DataUseNotice } from "@/components/shared/data-use-notice";
import { ToolCard } from "@/components/catalog/tool-card";
import { ToolGuideSections } from "@/components/tools/tool-guide-sections";
import { VisitRecorder } from "@/components/tools/visit-recorder";
import { JsonLd } from "@/components/seo/json-ld";

export const dynamicParams = false;

export function generateStaticParams() {
  return tools.map((tool) => ({ slug: tool.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const tool = getTool(slug);
  if (!tool) return {};
  return createToolMetadata(tool);
}

const LAYOUT_WIDTH = {
  compact: "max-w-5xl",
  split: "max-w-7xl",
  "wide-data": "max-w-[90rem]",
} as const;

export default async function ToolPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const tool = getTool(slug);
  if (!tool) notFound();

  const Icon = tool.icon;
  const related = relatedTools(tool);
  const guide = toolGuides[tool.slug];
  const faqJsonLd = buildFaqJsonLd(guide.faqs);
  const breadcrumbs = buildBreadcrumbJsonLd([
    { name: "Tools", path: "/tools" },
    {
      name: collectionLabel(tool.collection),
      path: `/collections/${tool.collection}`,
    },
    { name: tool.name, path: tool.path },
  ]);

  return (
    <>
      <JsonLd data={[buildSoftwareApplicationJsonLd(tool), breadcrumbs, faqJsonLd].filter(Boolean) as ReturnType<typeof buildSoftwareApplicationJsonLd>[]} />
      <section className="border-b grid-paper">
        <div className="relative mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.15em] text-muted-foreground">
            <Link href="/tools" className="hover:text-foreground">Tools</Link>
            <ChevronRight className="size-3" strokeWidth={1.8} aria-hidden />
            <Link href={`/collections/${tool.collection}`} className="hover:text-foreground">
              {collectionLabel(tool.collection)}
            </Link>
          </nav>
          <div className="mt-7 grid gap-5 md:grid-cols-[auto_1fr_auto] md:items-start">
            <div className="flex size-12 items-center justify-center rounded-xl border bg-muted/45 text-link">
              <Icon className="size-6" strokeWidth={1.7} aria-hidden />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-semibold tracking-[-0.025em] sm:text-3xl">
                  {tool.name}
                </h1>
                {tool.status.state !== "stable" ? (
                  <span className="rounded-full border px-2.5 py-1 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                    {tool.status.state}
                  </span>
                ) : null}
              </div>
              <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                {tool.description}
              </p>
            </div>
            <ExecutionBadge mode={tool.processing.execution} />
          </div>
        </div>
      </section>

      <DataUseNotice processing={tool.processing} />
      <VisitRecorder slug={tool.slug} />

      <div className={`mx-auto ${LAYOUT_WIDTH[tool.layout]} px-4 py-8 sm:px-6 lg:px-8 lg:py-10`}>
        <ToolRuntime slug={tool.slug} />
      </div>

      <section className="border-t bg-card/35">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <div className="mb-12 min-w-0 lg:mb-16">
            <ToolGuideSections guide={guide} />
          </div>
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)]">
            <div className="min-w-0">
              <h2 className="text-xl font-semibold tracking-tight">Limits & methodology</h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                ToolHub publishes operational limits and processing details so
                results are easier to interpret and workflows remain predictable.
              </p>
              {tool.limits.length > 0 ? (
                <dl className="mt-6 divide-y border-y text-sm">
                  {tool.limits.map((limit) => (
                    <div key={limit.label} className="flex items-start justify-between gap-6 py-3">
                      <dt className="text-muted-foreground">{limit.label}</dt>
                      <dd className="font-mono text-xs font-medium text-right">{limit.value}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="mt-5 text-sm text-muted-foreground">
                  No network or provider limits apply to this local workspace.
                </p>
              )}
              <p className="mt-5 font-mono text-[11px] text-muted-foreground">
                Last reviewed {tool.reviewedAt}
              </p>
            </div>
            <div className="min-w-0">
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-xl font-semibold tracking-tight">Continue the workflow</h2>
                <Link href={`/collections/${tool.collection}`} className="hidden items-center gap-2 text-sm font-medium text-link hover:underline hover:underline-offset-4 sm:inline-flex">
                  View collection
                  <ArrowRight className="size-4" strokeWidth={1.8} aria-hidden />
                </Link>
              </div>
              {tool.nextSteps ? (
                <div className="rounded-xl border bg-background p-4">
                  <h3 className="text-sm font-semibold tracking-tight">
                    Next in this workflow
                  </h3>
                  <ul className="mt-3 space-y-2 text-sm">
                    {tool.nextSteps.map((step) => {
                      const next = getTool(step.slug);
                      if (!next) return null;
                      return (
                        <li key={step.slug} className="flex flex-wrap items-baseline gap-x-2">
                          <Link href={next.path} className="inline-flex items-center gap-1.5 font-medium text-link hover:underline hover:underline-offset-4">
                            {next.name}
                            <ArrowRight className="size-3.5" strokeWidth={1.8} aria-hidden />
                          </Link>
                          <span className="text-muted-foreground">{step.label}</span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ) : null}
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {related.map((item) => (
                  <ToolCard key={item.slug} tool={item} />
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}


