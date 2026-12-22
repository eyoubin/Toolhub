import { describe, expect, it } from "vitest";
import { PLATFORM_PRESETS } from "../engine/presets";
import {
  splitThread,
  type SplitNumbering,
  type SplitResult,
} from "../engine/split";

function expectOk(result: SplitResult): Extract<SplitResult, { ok: true }> {
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error);
  return result;
}

describe("thread splitter", () => {
  it("exposes the platform presets", () => {
    expect(PLATFORM_PRESETS).toEqual({
      x: 280,
      bluesky: 300,
      mastodon: 500,
      linkedin: 3000,
    });
  });

  it("returns no posts for empty or whitespace-only input", () => {
    expect(splitThread("", { limit: 20, numbering: "1/n" })).toEqual({
      ok: true,
      posts: [],
      total: 0,
      warnings: [],
    });
    expect(splitThread("   \n\t", { limit: 20, numbering: "1/n" })).toEqual({
      ok: true,
      posts: [],
      total: 0,
      warnings: [],
    });
  });

  it("prefers a sentence boundary and numbers both posts", () => {
    const result = expectOk(
      splitThread("First thought. Second thought.", {
        limit: 20,
        numbering: "1/n",
      }),
    );
    expect(result.total).toBe(2);
    expect(result.posts.map((post) => post.text)).toEqual([
      "1/2 First thought.",
      "2/2 Second thought.",
    ]);
    expect(result.posts.map((post) => post.charCount)).toEqual([18, 19]);
    expect(result.warnings).toEqual([]);
  });

  it("prefers a paragraph boundary", () => {
    const result = expectOk(
      splitThread("First para.\n\nSecond para.", {
        limit: 20,
        numbering: "none",
      }),
    );
    expect(result.total).toBe(2);
    expect(result.posts.map((post) => post.body)).toEqual([
      "First para.",
      "Second para.",
    ]);
  });

  it("falls back to a word boundary", () => {
    const result = expectOk(
      splitThread("alpha beta gamma delta", {
        limit: 15,
        numbering: "none",
      }),
    );
    expect(result.total).toBe(2);
    expect(result.posts.map((post) => post.body)).toEqual([
      "alpha beta",
      "gamma delta",
    ]);
  });

  it("hard-splits an overlong token and warns", () => {
    const result = expectOk(
      splitThread("abcdefghijklmno", { limit: 10, numbering: "none" }),
    );
    expect(result.total).toBe(2);
    expect(result.posts[0]?.body).toBe("abcdefghij");
    expect(result.posts[0]?.hardSplit).toBe(true);
    expect(result.posts[1]?.body).toBe("klmno");
    expect(result.posts[1]?.hardSplit).toBe(false);
    expect(result.warnings).toHaveLength(1);
  });

  it("counts code points rather than UTF-16 units", () => {
    const source = String.fromCodePoint(0x1f600).repeat(12);
    const result = expectOk(splitThread(source, { limit: 10, numbering: "none" }));
    expect(result.total).toBe(2);
    expect(Array.from(result.posts[0]?.body ?? "")).toHaveLength(10);
    expect(Array.from(result.posts[1]?.body ?? "")).toHaveLength(2);
    expect(result.warnings).toHaveLength(1);
  });

  it("renders every numbering style", () => {
    expect(
      expectOk(splitThread("Hi.", { limit: 20, numbering: "1/n" })).posts[0]?.text,
    ).toBe("1/1 Hi.");
    expect(
      expectOk(splitThread("Hi.", { limit: 20, numbering: "bracket" })).posts[0]?.text,
    ).toBe("[1/1] Hi.");
    expect(
      expectOk(splitThread("Hi.", { limit: 20, numbering: "dot" })).posts[0]?.text,
    ).toBe("1. Hi.");
    expect(
      expectOk(splitThread("Hi.", { limit: 20, numbering: "none" })).posts[0]?.text,
    ).toBe("Hi.");
  });

  it("keeps a self-consistent total across two-digit numbering", () => {
    const text = "word ".repeat(30);
    const result = expectOk(splitThread(text, { limit: 20, numbering: "1/n" }));
    expect(result.total).toBeGreaterThanOrEqual(10);
    expect(result.posts).toHaveLength(result.total);
    for (const post of result.posts) {
      expect(post.total).toBe(result.total);
      expect(post.text.startsWith(`${post.index}/${result.total} `)).toBe(true);
      expect(post.charCount).toBeLessThanOrEqual(20);
    }
  });

  it("preserves non-boundary words across the split", () => {
    const text = "word ".repeat(30);
    const result = expectOk(splitThread(text, { limit: 20, numbering: "1/n" }));
    const reconstructed = result.posts
      .map((post) => post.body)
      .join(" ")
      .split(/\s+/)
      .filter(Boolean);
    expect(reconstructed).toEqual(text.split(/\s+/).filter(Boolean));
  });

  it("rejects invalid limits and numbering styles", () => {
    expect(splitThread("hello", { limit: 0, numbering: "1/n" }).ok).toBe(false);
    expect(splitThread("hello", { limit: 9, numbering: "1/n" }).ok).toBe(false);
    expect(splitThread("hello", { limit: 9.5, numbering: "1/n" }).ok).toBe(false);
    expect(
      splitThread("hello", { limit: Number.NaN, numbering: "1/n" }).ok,
    ).toBe(false);
    expect(
      splitThread("hello", {
        limit: 20,
        numbering: "bad" as SplitNumbering,
      }).ok,
    ).toBe(false);
  });

  it("is deterministic for the same input and options", () => {
    const first = splitThread("word ".repeat(20), {
      limit: 20,
      numbering: "bracket",
    });
    const second = splitThread("word ".repeat(20), {
      limit: 20,
      numbering: "bracket",
    });
    expect(first).toEqual(second);
  });
});

