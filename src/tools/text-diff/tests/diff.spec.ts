import { describe, expect, it } from "vitest";
import { diffText } from "../engine/diff";

describe("diffText — lines mode", () => {
  it("reports identical text as all-equal", () => {
    const result = diffText("a\nb\nc", "a\nb\nc");
    expect(result.unchanged).toBe(3);
    expect(result.added).toBe(0);
    expect(result.removed).toBe(0);
  });
  it("detects an added line", () => {
    const result = diffText("a\nc", "a\nb\nc");
    expect(result.added).toBe(1);
    expect(result.removed).toBe(0);
    const addedRow = result.rows.find((r) => r.type === "added");
    expect(addedRow?.right).toBe("b");
    expect(addedRow?.rightLine).toBe(2);
  });
  it("detects a removed line", () => {
    const result = diffText("a\nb\nc", "a\nc");
    expect(result.removed).toBe(1);
    expect(result.rows.find((r) => r.type === "removed")?.left).toBe("b");
  });
  it("treats reordering as remove + add", () => {
    // Minimal LCS keeps one line matched, so a swap is one removal + one addition.
    const result = diffText("a\nb", "b\na");
    expect(result.added).toBe(1);
    expect(result.removed).toBe(1);
    expect(result.unchanged).toBe(1);
  });
  it("ignores case when asked", () => {
    const strict = diffText("Hello\nworld", "hello\nworld");
    expect(strict.added + strict.removed).toBeGreaterThan(0);
    const relaxed = diffText("Hello\nworld", "hello\nworld", { ignoreCase: true });
    expect(relaxed.added).toBe(0);
    expect(relaxed.removed).toBe(0);
  });
  it("ignores whitespace differences when asked", () => {
    const relaxed = diffText("a  \nb", "a\nb", { ignoreWhitespace: true });
    expect(relaxed.added).toBe(0);
    expect(relaxed.removed).toBe(0);
  });
  it("handles CRLF line endings", () => {
    const result = diffText("a\r\nb\r\nc", "a\nb\nc");
    expect(result.unchanged).toBe(3);
  });
});

describe("diffText — words mode", () => {
  it("marks changed words inline", () => {
    const result = diffText("buy red shoes now", "buy blue shoes today", { mode: "words" });
    expect(result.added).toBe(2); // blue, today
    expect(result.removed).toBe(2); // red, now
    const removed = result.inline.filter((s) => s.type === "removed").map((s) => s.value.trim());
    const added = result.inline.filter((s) => s.type === "added").map((s) => s.value.trim());
    expect(removed).toContain("red");
    expect(added).toContain("blue");
    const equal = result.inline.filter((s) => s.type === "equal").map((s) => s.value.trim());
    expect(equal).toContain("shoes");
  });
  it("whitespace runs match each other", () => {
    const result = diffText("a  b", "a b", { mode: "words" });
    expect(result.added).toBe(0);
    expect(result.removed).toBe(0);
  });
});

describe("diffText — characters mode", () => {
  it("diffs single characters", () => {
    const result = diffText("abc", "abd", { mode: "chars" });
    expect(result.added).toBe(1);
    expect(result.removed).toBe(1);
    expect(result.inline.find((s) => s.type === "added")?.value).toBe("d");
  });
});

describe("guards", () => {
  it("throws on oversized input instead of hanging", () => {
    const big = Array.from({ length: 7000 }, () => "line").join("\n");
    expect(() => diffText(big, big)).toThrow(/too large/i);
  });
});
