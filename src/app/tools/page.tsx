import { ToolDirectory } from "@/components/catalog/tool-directory";
import { tools } from "@/tools";
import { createSeoMetadata } from "@/lib/seo";

export const metadata = createSeoMetadata({
  title: "All professional tools",
  description: `Browse ${tools.length} focused workspaces for email, network, content, and developer operations, with clear processing and retention disclosures.`,
  path: "/tools",
  keywords: [
    "online tools",
    "developer utilities",
    "network tools",
    "email tools",
  ],
});

export default function ToolsPage() {
  return (
    <>
      <section className="grid-paper border-b">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <p className="font-mono text-xs font-medium tracking-[0.15em] text-muted-foreground uppercase">
            Workspace index
          </p>
          <h1 className="mt-4 text-3xl font-semibold tracking-[-0.035em] sm:text-4xl">
            All tools, organized for the work.
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            Filter by workflow or execution model. Every result states whether it
            runs on-device, through ToolHub&apos;s server, or with an external
            provider.
          </p>
        </div>
      </section>
      <ToolDirectory />
    </>
  );
}