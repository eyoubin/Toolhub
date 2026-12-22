import { describe, expect, it } from "vitest";
import { countMatches, findAndReplace } from "../engine/find-replace";

describe("Find & Replace", () => {
  it("counts matches case-insensitively by default", () => {
    // "p>" appears 4 times in <P>a</P><p>b</p> (case-insensitive).
    expect(countMatches("<P>a</P><p>b</p>", { find: "p>", replace: "", caseSensitive: false })).toBe(4);
  });
  it("respects case sensitivity", () => {
    // case-sensitive "p>": only in "</p>" and "<p>" — the uppercase <P> doesn't match.
    expect(countMatches("<P>a</P><p>b</p>", { find: "p>", replace: "", caseSensitive: true })).toBe(2);
  });
  it("replaces all occurrences", () => {
    const result = findAndReplace("aXbXc", { find: "X", replace: "-", caseSensitive: true });
    expect(result.output).toBe("a-b-c");
    expect(result.matches).toBe(2);
  });
  it("replaces only the first with scope=one", () => {
    const result = findAndReplace("aXbXc", { find: "X", replace: "-", caseSensitive: true }, "one");
    expect(result.output).toBe("a-bXc");
    expect(result.matches).toBe(1);
  });
  it("returns -1 when nothing matches", () => {
    const result = findAndReplace("abc", { find: "zz", replace: "y", caseSensitive: false });
    expect(result.matches).toBe(0);
    expect(result.firstIndex).toBe(-1);
    expect(result.output).toBe("abc");
  });
  it("escapes regex metacharacters in the search term", () => {
    const result = findAndReplace("a.b.c", { find: ".", replace: "-", caseSensitive: true });
    expect(result.output).toBe("a-b-c");
    expect(result.matches).toBe(2);
  });
});
