import { createSeoMetadata } from "@/lib/seo";

export const metadata = createSeoMetadata({
  title: "Accessibility",
  description:
    "ToolHub's accessibility approach, supported interaction modes, and known improvement areas.",
  path: "/accessibility",
  keywords: ["ToolHub accessibility", "accessible web tools"],
});

export default function AccessibilityPage() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <p className="font-mono text-xs font-medium tracking-[0.15em] text-muted-foreground uppercase">Trust center</p>
      <h1 className="mt-4 text-3xl font-semibold tracking-[-0.035em] sm:text-4xl">A workbench that remains operable.</h1>
      <p className="mt-5 text-base leading-relaxed text-muted-foreground">
        ToolHub aims to support keyboard navigation, screen readers, zoom,
        reduced motion, and light or dark contrast preferences across every
        workspace.
      </p>
      <div className="mt-12 grid gap-8 sm:grid-cols-2">
        <section className="border-t pt-5">
          <h2 className="text-lg font-semibold">Interaction</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Primary navigation, search, dialogs, form controls, copy actions, and
            tool execution are designed for keyboard operation with visible
            focus states.
          </p>
        </section>
        <section className="border-t pt-5">
          <h2 className="text-lg font-semibold">Perception</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Status is not communicated by color alone. The interface supports
            system themes and suppresses nonessential motion when reduced motion
            is requested.
          </p>
        </section>
        <section className="border-t pt-5">
          <h2 className="text-lg font-semibold">Responsive use</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Workspaces reorganize for narrow screens rather than scaling down.
            Wide datasets remain scrollable with programmatic table context.
          </p>
        </section>
        <section className="border-t pt-5">
          <h2 className="text-lg font-semibold">Ongoing work</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Accessibility is maintained as an engineering requirement. Complex
            data tables, large-result virtualization, and provider error states
            remain areas for continuous review.
          </p>
        </section>
      </div>
    </article>
  );
}