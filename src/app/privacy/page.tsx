import Link from "next/link";
import { tools } from "@/tools";
import { ExecutionBadge } from "@/components/shared/execution-badge";
import { createSeoMetadata } from "@/lib/seo";

type CatalogEntry = (typeof tools)[number];
type WithStorage = Extract<CatalogEntry, { storage: { scope: "browser-local" } }>;

const storageTools = tools.filter(
  (tool): tool is WithStorage => "storage" in tool,
);

export const metadata = createSeoMetadata({
  title: "Data handling & privacy",
  description:
    "See how every ToolHub workspace processes data, which providers it uses, and how long ToolHub may retain results.",
  path: "/privacy",
  keywords: ["ToolHub privacy", "tool data processing", "local-first tools"],
});

export default function PrivacyPage() {
  return (
    <article className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <p className="font-mono text-xs font-medium tracking-[0.15em] text-muted-foreground uppercase">
        Trust center
      </p>
      <h1 className="mt-4 text-3xl font-semibold tracking-[-0.035em] sm:text-4xl">
        Data handling, workspace by workspace.
      </h1>
      <p className="mt-5 max-w-3xl text-base leading-relaxed text-muted-foreground">
        ToolHub is local-first, not local-only. This matrix is generated from the
        same catalog metadata used on every tool page. It describes application
        behavior; external providers may apply their own policies.
      </p>

      <section className="mt-12">
        <h2 className="text-xl font-semibold">Processing matrix</h2>
        <div className="mt-5 overflow-x-auto rounded-xl border bg-card">
          <table className="w-full min-w-[52rem] text-left text-sm">
            <caption className="sr-only">
              Processing and retention details for all ToolHub workspaces
            </caption>
            <thead className="border-b bg-muted/40 text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">Workspace</th>
                <th scope="col" className="px-4 py-3 font-medium">Execution</th>
                <th scope="col" className="px-4 py-3 font-medium">Data sent</th>
                <th scope="col" className="px-4 py-3 font-medium">Retention / provider</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {tools.map((tool) => (
                <tr key={tool.slug} className="align-top">
                  <td className="px-4 py-4">
                    <Link href={tool.path} className="font-medium hover:text-link">
                      {tool.name}
                    </Link>
                  </td>
                  <td className="px-4 py-4"><ExecutionBadge mode={tool.processing.execution} compact /></td>
                  <td className="max-w-xs px-4 py-4 leading-relaxed text-muted-foreground">
                    {tool.processing.dataSent.length > 0
                      ? tool.processing.dataSent.join(", ")
                      : "Nothing leaves the device"}
                  </td>
                  <td className="max-w-sm px-4 py-4 leading-relaxed text-muted-foreground">
                    {tool.processing.providers.length > 0
                      ? `${tool.processing.providers.map((provider) => provider.name).join(", ")}. `
                      : ""}
                    {tool.processing.retention.details}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-12 border-t pt-10">
        <h2 className="text-lg font-semibold">Browser storage</h2>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground">
          A few interface conveniences — like your recent-tools list — live in
          this browser&apos;s storage and never leave your device. Tools that
          store presets declare it here; this list is generated from the same
          catalog metadata as the matrix above.
        </p>
        {storageTools.length === 0 ? (
          <p className="mt-5 text-sm leading-relaxed text-muted-foreground">
            No workspaces currently store presets.
          </p>
        ) : (
          <ul className="mt-5 divide-y rounded-xl border bg-card">
            {storageTools.map((tool) => (
              <li key={tool.slug} className="px-4 py-4 sm:px-6">
                <p className="text-sm font-medium">
                  <Link href={tool.path} className="hover:text-link">
                    {tool.name}
                  </Link>
                  <span className="font-normal text-muted-foreground">
                    {" "}— {tool.storage.label}
                  </span>
                </p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  {tool.storage.detail}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-12">
        <div>
          <h2 className="text-lg font-semibold">Operational records</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Public hosting infrastructure can create ordinary security and error
            logs. ToolHub is designed not to log pasted content or generated
            outputs, and API telemetry should remain payload-free.
          </p>
        </div>
      </section>
    </article>
  );
}
