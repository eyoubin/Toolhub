import { describe, expect, it } from "vitest";
import { convert } from "../engine/transliterator";
import { analyzeText } from "../engine/detector";
import { standards } from "../data/standards";

const BUDGET_MS = 2000;

function buildLargeText(chars: number): string {
  const unit =
    "The quick brown fox jumps over the lazy dog. Съешь же ещё этих мягких булок. ";
  const repeats = Math.ceil(chars / unit.length);
  return unit.repeat(repeats).slice(0, chars);
}

/** Best-of-N keeps the budget honest on noisy CI machines. */
function bestOfN(run: () => void, times: number): number {
  const samples: number[] = [];
  for (let i = 0; i < times; i++) {
    const started = performance.now();
    run();
    samples.push(performance.now() - started);
  }
  return Math.min(...samples);
}

describe("500k-character performance budget", () => {
  const large = buildLargeText(500_000);
  const standard = standards[0]!;

  it("converts 500k chars (latin→cyrillic) under 2000 ms", () => {
    const ms = bestOfN(
      () =>
        convert(large, standard, "latin-to-cyrillic", { preserveExcluded: true }),
      3,
    );
    expect(ms).toBeLessThan(BUDGET_MS);
  }, 15_000);

  it("converts 500k chars (cyrillic→latin) under 2000 ms", () => {
    const cyrillic = convert(large, standard, "latin-to-cyrillic", {
      preserveExcluded: true,
    }).output;
    const ms = bestOfN(
      () =>
        convert(cyrillic, standard, "cyrillic-to-latin", {
          preserveExcluded: true,
        }),
      3,
    );
    expect(cyrillic.length).toBeGreaterThan(490_000);
    expect(ms).toBeLessThan(BUDGET_MS);
  }, 15_000);

  it("analyzes 500k chars under 2000 ms", () => {
    const ms = bestOfN(() => analyzeText(large), 3);
    // The unit text is ~20% spaces, which the analyzer does not count.
    expect(analyzeText(large).stats.total).toBeGreaterThan(350_000);
    expect(ms).toBeLessThan(BUDGET_MS);
  }, 15_000);
});
