import { describe, expect, it } from "vitest";
import { parseSenderScoreHtml, summarizeListStatuses } from "../engine/score";

/** The real markup from senderscore.org (verified via headless dumps). */
const NUMERIC_PAGE = `
  <div class="ss-score">
    <div class="ss-score__num">94</div>
    <div class="ss-score__word">GOOD</div>
  </div>
`;

const INSUFFICIENT_PAGE = `
  <div class="ss-score">
    <div class="ss-score__num">\u2013</div>
    <div class="ss-score__word">INSUFFICIENT DATA</div>
  </div>
`;

describe("parseSenderScoreHtml", () => {
  it("extracts a numeric score with its verdict word", () => {
    expect(parseSenderScoreHtml(NUMERIC_PAGE)).toEqual({
      score: 94,
      label: "GOOD",
    });
  });
  it("maps the dash placeholder to score null but keeps the label", () => {
    const parsed = parseSenderScoreHtml(INSUFFICIENT_PAGE);
    expect(parsed.score).toBeNull();
    expect(parsed.label).toBe("INSUFFICIENT DATA");
  });
  it("strips nested markup and entities", () => {
    const parsed = parseSenderScoreHtml(
      `<div class="ss-score__num"><span>87&nbsp;</span></div>` +
        `<div class="ss-score__word">EXCELLENT &amp; TRUSTED</div>`,
    );
    expect(parsed.score).toBe(87);
    expect(parsed.label).toBe("EXCELLENT & TRUSTED");
  });
  it("rejects out-of-range and non-numeric values", () => {
    expect(parseSenderScoreHtml(`<div class="ss-score__num">940</div>`).score).toBeNull();
    expect(parseSenderScoreHtml(`<div class="ss-score__num">abc</div>`).score).toBeNull();
  });
  it("returns nulls for challenge pages or changed markup", () => {
    const parsed = parseSenderScoreHtml("<html><body>403 Forbidden</body></html>");
    expect(parsed).toEqual({ score: null, label: null });
  });
  it("treats a bare dash label as no label", () => {
    const parsed = parseSenderScoreHtml(
      `<div class="ss-score__num">\u2013</div><div class="ss-score__word">\u2013</div>`,
    );
    expect(parsed).toEqual({ score: null, label: null });
  });
});

describe("summarizeListStatuses", () => {
  it("reports clean only when every lookup is conclusive and unlisted", () => {
    expect(summarizeListStatuses(["clean", "clean"])).toEqual({
      listedCount: 0,
      conclusiveCount: 2,
      inconclusiveCount: 0,
      verdict: "clean",
    });
  });

  it("does not present refused or failed checks as clean", () => {
    expect(summarizeListStatuses(["clean", "blocked", "error"])).toEqual({
      listedCount: 0,
      conclusiveCount: 1,
      inconclusiveCount: 2,
      verdict: "inconclusive",
    });
  });

  it("lets a confirmed listing take precedence over inconclusive checks", () => {
    expect(summarizeListStatuses(["listed", "blocked", "clean"])).toEqual({
      listedCount: 1,
      conclusiveCount: 2,
      inconclusiveCount: 1,
      verdict: "listed",
    });
  });
});
