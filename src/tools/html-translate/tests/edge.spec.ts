import { describe, expect, it } from "vitest";
import { joinEdgeWhitespace, splitEdgeWhitespace } from "../engine/edge";

describe("Edge whitespace capture", () => {
  it("splits leading and trailing spaces off a segment", () => {
    expect(splitEdgeWhitespace(" stipend. ")).toEqual({
      lead: " ",
      core: "stipend.",
      tail: " ",
    });
    expect(splitEdgeWhitespace("en ")).toEqual({
      lead: "",
      core: "en",
      tail: " ",
    });
    expect(splitEdgeWhitespace(" een")).toEqual({
      lead: " ",
      core: "een",
      tail: "",
    });
  });
  it("keeps interior whitespace inside the core", () => {
    expect(splitEdgeWhitespace("postnummer  lotteri")).toEqual({
      lead: "",
      core: "postnummer  lotteri",
      tail: "",
    });
    expect(splitEdgeWhitespace("regel een\nregel twee ")).toEqual({
      lead: "",
      core: "regel een\nregel twee",
      tail: " ",
    });
  });
  it("handles all-whitespace segments with an empty core", () => {
    expect(splitEdgeWhitespace("  ")).toEqual({ lead: "  ", core: "", tail: "" });
    expect(splitEdgeWhitespace("\n\t")).toEqual({ lead: "\n\t", core: "", tail: "" });
  });
  it("leaves empty and clean segments untouched", () => {
    expect(splitEdgeWhitespace("")).toEqual({ lead: "", core: "", tail: "" });
    expect(splitEdgeWhitespace("en")).toEqual({ lead: "", core: "en", tail: "" });
  });
  it("survives a translator that trims its output", () => {
    // "en " → translate("en") → "til" — the space must come back.
    const split = splitEdgeWhitespace("en ");
    expect(joinEdgeWhitespace(split, split.core.trim())).toBe("en ");
    const split2 = splitEdgeWhitespace(" stipend");
    expect(joinEdgeWhitespace(split2, "stipend")).toBe(" stipend");
  });
});
