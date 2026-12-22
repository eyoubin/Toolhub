import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import {
  TOOL_COLLECTIONS,
  type ToolCollection,
} from "@/lib/registry";
import { collectionGuides } from "@/content/collection-guides";
import { toolsForCollection } from "@/lib/catalog";
import { ToolCard } from "@/components/catalog/tool-card";
import { JsonLd } from "@/components/seo/json-ld";
import {
  buildBreadcrumbJsonLd,
  buildCollectionJsonLd,
  buildFaqJsonLd,
  createSeoMetadata,
  type JsonLdObject,
} from "@/lib/seo";

export const dynamicParams = false;

export function generateStaticParams() {
  return TOOL_COLLECTIONS.map((collection) => ({ slug: collection.id }));
}

function getCollection(slug: string) {
  return TOOL_COLLECTIONS.find((collection) => collection.id === slug);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const collection = getCollection(slug);
  if (!collection) return {};
  return createSeoMetadata({
    title: `${collection.label} tools`,
    description: collection.description,
    path: `/collections/${collection.id}`,
    keywords: [
      `${collection.label.toLowerCase()} tools`,
      collection.id.replace(/-/g, " "),
    ],
  });
}

export default async function CollectionPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const collection = getCollection(slug);
  if (!collection) notFound();

  const collectionId = collection.id as ToolCollection;
  const collectionTools = toolsForCollection(collectionId);
  const sibling = TOOL_COLLECTIONS.find((item) => item.id !== collection.id);
  const guide = collectionGuides[collectionId];
  const collectionSchema = buildCollectionJsonLd({
    name: `${collection.label} tools`,
    description: collection.description,
    path: `/collections/${collection.id}`,
    items: collectionTools.map((tool) => ({
      name: tool.name,
      path: tool.path,
      description: tool.description,
    })),
  });
  const breadcrumbSchema = buildBreadcrumbJsonLd([
    { name: "Tools", path: "/tools" },
    {
      name: collection.label,
      path: `/collections/${collection.id}`,
    },
  ]);
  const faqSchema = buildFaqJsonLd(guide.faqs);
  const jsonLdParts = [collectionSchema, breadcrumbSchema, faqSchema].filter(
    (part): part is JsonLdObject => Boolean(part),
  );

  return (
    <>
      <JsonLd data={jsonLdParts} />
      <section className="grid-paper border-b">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <Link
            href="/tools"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" strokeWidth={1.8} aria-hidden />
            All tools
          </Link>
          <p className="mt-10 font-mono text-xs font-medium tracking-[0.15em] text-muted-foreground uppercase">
            Collection Â· {String(collectionTools.length).padStart(2, "0")} workspaces
          </p>
          <h1 className="mt-4 max-w-4xl text-3xl font-semibold tracking-[-0.035em] sm:text-5xl">
            {collection.label}
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground">
            {collection.description}
          </p>
        </div>
      </section>

      <section className="shot-shadow mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {collectionTools.map((tool) => (
            <ToolCard key={tool.slug} tool={tool} />
          ))}
        </div>
      </section>

      <section className="border-y bg-muted/30">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <h2 className="text-xl font-semibold tracking-tight">
            How this collection is organized
          </h2>
          <p className="mt-4 max-w-3xl text-sm leading-relaxed text-muted-foreground">
            {guide.introduction}
          </p>

          <h3 className="mt-8 text-base font-semibold tracking-tight">
            Who it is for
          </h3>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground">
            {guide.audience}
          </p>

          <h3 className="mt-8 text-base font-semibold tracking-tight">
            Step-by-step workflow
          </h3>
          <ol className="mt-3 max-w-3xl list-decimal space-y-4 pl-5 text-sm leading-relaxed text-muted-foreground">
            {guide.workflow.map((step) => (
              <li key={step.title}>
                <p className="font-semibold text-foreground">{step.title}</p>
                <p className="mt-1">{step.body}</p>
              </li>
            ))}
          </ol>

          <h3 className="mt-8 text-base font-semibold tracking-tight">
            Frequently asked questions
          </h3>
          <dl className="mt-3 max-w-3xl space-y-5 text-sm leading-relaxed">
            {guide.faqs.map((faq) => (
              <div key={faq.question}>
                <dt className="font-medium text-foreground">{faq.question}</dt>
                <dd className="mt-1 text-muted-foreground">{faq.answer}</dd>
              </div>
            ))}
          </dl>

          {sibling ? (
            <Link
              href={`/collections/${sibling.id}`}
              className="mt-8 inline-flex items-center gap-2 text-sm font-medium text-link hover:underline hover:underline-offset-4"
            >
              Continue with {sibling.label}
              <ArrowRight className="size-4" strokeWidth={1.8} aria-hidden />
            </Link>
          ) : null}
        </div>
      </section>
    </>
  );
}