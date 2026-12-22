import { createSeoMetadata } from "@/lib/seo";

export const metadata = createSeoMetadata({
  title: "Acceptable use",
  description:
    "Rules for authorized, responsible use of ToolHub network, security, content, and provider-backed workspaces.",
  path: "/acceptable-use",
  keywords: ["ToolHub acceptable use", "authorized network tools"],
});

export default function AcceptableUsePage() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <p className="font-mono text-xs font-medium tracking-[0.15em] text-muted-foreground uppercase">Trust center</p>
      <h1 className="mt-4 text-3xl font-semibold tracking-[-0.035em] sm:text-4xl">Use the workbench responsibly.</h1>
      <p className="mt-5 text-base leading-relaxed text-muted-foreground">
        ToolHub is intended for lawful professional work, education, research,
        and authorized diagnostics. You remain responsible for the inputs and
        targets you submit.
      </p>
      <div className="mt-12 space-y-10">
        <section>
          <h2 className="text-xl font-semibold">Authorization required</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Only scan ports, query infrastructure, or inspect systems that you
            own or are explicitly authorized to test. Do not use ToolHub for
            disruption, mass targeting, credential abuse, malware delivery, or
            evasion.
          </p>
        </section>
        <section>
          <h2 className="text-xl font-semibold">Provider and usage limits</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Network and provider-backed tools are rate- and size-limited. Do not
            bypass limits, automate abusive workloads, or submit data that you
            are not permitted to share with the disclosed provider.
          </p>
        </section>
        <section>
          <h2 className="text-xl font-semibold">Interpretation, not certification</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Results are operational aids, not legal, medical, financial, or
            compliance certification. Third-party and DNS data can be delayed,
            incomplete, or unavailable; verify critical decisions independently.
          </p>
        </section>
      </div>
    </article>
  );
}