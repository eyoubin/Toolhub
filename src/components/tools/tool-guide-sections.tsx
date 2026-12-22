import type { ToolGuide } from "@/content/guide-types";

function ExampleBlock({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="font-mono text-[11px] uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <pre className="mt-2 max-w-full min-w-0 overflow-x-auto rounded-lg border bg-muted/40 p-3 font-mono text-[11px] leading-relaxed">
        {value}
      </pre>
    </div>
  );
}

export function ToolGuideSections({ guide }: { guide: ToolGuide }) {
  return (
    <div className="grid grid-cols-1 gap-10 lg:gap-12">
      <section aria-labelledby="guide-overview-heading" className="min-w-0">
        <h2 id="guide-overview-heading" className="text-xl font-semibold tracking-tight">
          What this workspace does
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          {guide.introduction}
        </p>
      </section>

      <section aria-labelledby="guide-steps-heading" className="min-w-0">
        <h2 id="guide-steps-heading" className="text-xl font-semibold tracking-tight">
          How to use it
        </h2>
        <ol className="mt-5 grid max-w-3xl grid-cols-1 gap-4">
          {guide.steps.map((step, index) => {
            const title = typeof step === "string" ? null : step.title;
            const body = typeof step === "string" ? step : step.body;
            return (
              <li key={title ?? body} className="flex items-start gap-3 text-sm">
                <span
                  aria-hidden
                  className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border bg-muted/40 font-mono text-[11px] font-medium"
                >
                  {index + 1}
                </span>
                <p className="leading-relaxed text-muted-foreground">
                  {title ? (
                    <>
                      <strong className="font-semibold text-foreground">{title}.</strong>{" "}
                    </>
                  ) : null}
                  {body}
                </p>
              </li>
            );
          })}
        </ol>
      </section>

      {guide.example ? (
        <section aria-labelledby="guide-example-heading" className="min-w-0">
          <h2 id="guide-example-heading" className="text-xl font-semibold tracking-tight">
            Worked example
          </h2>
          <div className="mt-5 grid max-w-3xl grid-cols-1 gap-5">
            <ExampleBlock label="Input" value={guide.example.input} />
            <ExampleBlock label="Output" value={guide.example.output} />
            <p className="text-sm leading-relaxed text-muted-foreground">
              {guide.example.explanation}
            </p>
          </div>
        </section>
      ) : null}

      <section aria-labelledby="guide-use-cases-heading" className="min-w-0">
        <h2 id="guide-use-cases-heading" className="text-xl font-semibold tracking-tight">
          Common uses
        </h2>
        <div className="mt-5 grid max-w-3xl grid-cols-1 gap-4 sm:grid-cols-2">
          {guide.useCases.map((useCase) => (
            <div key={useCase.title} className="min-w-0 rounded-lg border bg-card/50 p-4">
              <h3 className="text-sm font-semibold">{useCase.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                {useCase.body}
              </p>
              {useCase.audience ? (
                <p className="mt-2 font-mono text-[11px] text-muted-foreground">
                  For: {useCase.audience}
                </p>
              ) : null}
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="guide-limitations-heading" className="min-w-0">
        <h2 id="guide-limitations-heading" className="text-xl font-semibold tracking-tight">
          Where it stops
        </h2>
        <ul className="mt-5 grid max-w-3xl grid-cols-1 gap-2.5">
          {guide.limitations.map((limitation) => (
            <li
              key={limitation}
              className="flex items-start gap-2.5 text-sm leading-relaxed text-muted-foreground"
            >
              <span aria-hidden className="mt-[0.55rem] size-1 shrink-0 rounded-full bg-muted-foreground/60" />
              {limitation}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="guide-faq-heading" className="min-w-0">
        <h2 id="guide-faq-heading" className="text-xl font-semibold tracking-tight">
          Frequently asked questions
        </h2>
        <dl className="mt-5 max-w-3xl divide-y border-y">
          {guide.faqs.map((faq) => (
            <div key={faq.question} className="py-4">
              <dt className="text-sm font-semibold">{faq.question}</dt>
              <dd className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                {faq.answer}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
