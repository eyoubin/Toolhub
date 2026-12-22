import { describe, expect, it } from "vitest";
import {
  complianceOf,
  countOf,
  countText,
  isWithinTolerance,
} from "../engine/count";

describe("Text counting", () => {
  it("counts all four dimensions", () => {
    const counts = countText("Hello world. Nice day!\nStay warm.");
    expect(counts.words).toBe(6);
    expect(counts.sentences).toBe(3);
    expect(counts.lines).toBe(2);
    expect(counts.chars).toBe(33);
    expect(counts.charsNoSpaces).toBe(28);
  });
  it("empty text counts to zero", () => {
    const counts = countText("   \n  ");
    expect(counts.words).toBe(0);
    expect(counts.sentences).toBe(0);
    expect(counts.lines).toBe(0);
  });
  it("unicode sentences split on !? and …", () => {
    const counts = countText("Привет мир! Как дела? Всё хорошо…");
    expect(counts.sentences).toBe(3);
    expect(counts.words).toBe(6);
  });
});

describe("Constraint selection", () => {
  const counts = countText("One two three. Four five!");
  it("picks the right dimension", () => {
    expect(countOf(counts, "words")).toBe(5);
    expect(countOf(counts, "sentences")).toBe(2);
  });
});

describe("Tolerance (server retry rule)", () => {
  it("chars: ±2% or ±2", () => {
    expect(isWithinTolerance(500, 500, "chars")).toBe(true);
    expect(isWithinTolerance(495, 500, "chars")).toBe(true);
    expect(isWithinTolerance(510, 500, "chars")).toBe(true);
    expect(isWithinTolerance(520, 500, "chars")).toBe(false);
  });
  it("words: ±1", () => {
    expect(isWithinTolerance(99, 100, "words")).toBe(true);
    expect(isWithinTolerance(101, 100, "words")).toBe(true);
    expect(isWithinTolerance(102, 100, "words")).toBe(false);
  });
  it("sentences/lines: exact", () => {
    expect(isWithinTolerance(5, 5, "sentences")).toBe(true);
    expect(isWithinTolerance(4, 5, "sentences")).toBe(false);
    expect(isWithinTolerance(6, 5, "lines")).toBe(false);
  });
});

describe("Compliance verdicts (client panel)", () => {
  it("maps to exact/close/off", () => {
    expect(complianceOf(100, 100, "words")).toBe("exact");
    expect(complianceOf(101, 100, "words")).toBe("close");
    expect(complianceOf(105, 100, "words")).toBe("off");
    expect(complianceOf(98, 100, "chars")).toBe("close");
    expect(complianceOf(120, 100, "chars")).toBe("off");
    expect(complianceOf(4, 5, "lines")).toBe("close");
    expect(complianceOf(2, 5, "lines")).toBe("off");
  });
});
