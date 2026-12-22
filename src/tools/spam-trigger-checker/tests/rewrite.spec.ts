// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { cleanCreative } from "../engine/rewrite";

describe("cleanCreative", () => {
  it("replaces spam phrases before single words", () => {
    const result = cleanCreative("Click here to claim your FREE bonus!");
    expect(result.text).toMatch(/see details/i);
    expect(result.text).not.toMatch(/click here/i);
  });

  it("prefers the phrase-level replacement and keeps its capital letter", () => {
    const result = cleanCreative("Free shipping today.");
    expect(result.text.startsWith("Shipping included")).toBe(true);
  });

  it("calms shouted words and repeated punctuation", () => {
    const result = cleanCreative("ACT NOW!!! Limited time!!?");
    expect(result.text).not.toMatch(/\p{Lu}{4,}/u);
    expect(result.text).not.toMatch(/[!?]{2,}/);
  });

  it("keeps only the first exclamation mark", () => {
    const result = cleanCreative("Great news! Read more! Thanks!");
    expect(result.text.match(/!/g)?.length).toBe(1);
  });

  it("strips complete emoji sequences and collapses double spaces", () => {
    const result = cleanCreative("Hello 👍🏽  family 👨‍👩‍👧‍👦 ❤️");
    expect(result.text).not.toMatch(/[\p{Extended_Pictographic}\p{Emoji_Modifier}\u200D\uFE0F]/u);
    expect(result.text).not.toMatch(/ {2,}/);
    expect(result.changes.some((change) => change.kind === "emoji")).toBe(true);
  });

  it("lowers the spam score for a dirty creative", () => {
    const dirty =
      "URGENT!!! Dear friend, you have won a FREE bonus. Act now — limited time offer, 100% guaranteed!!!";
    const result = cleanCreative(dirty);
    expect(result.after.score).toBeLessThan(result.before.score);
    expect(result.changes.length).toBeGreaterThan(0);
  });

  it("leaves clean text untouched", () => {
    const clean = "Hi Maria, attached is the project plan we discussed.";
    const result = cleanCreative(clean);
    expect(result.text).toBe(clean);
    expect(result.changes).toHaveLength(0);
  });

  it("uses the selected French dictionary and keeps accented output", () => {
    const result = cleanCreative("OFFRE LIMITÉE!!! Cliquez ici", false, "fr");
    expect(result.before.language).toBe("fr");
    expect(result.text).toMatch(/Offre actuelle/i);
    expect(result.text).toMatch(/voir les détails/i);
    expect(result.after.score).toBeLessThan(result.before.score);
  });

  it("matches French text typed without accents", () => {
    const result = cleanCreative("Felicitations, offre limitee!", false, "fr");
    expect(result.text).toMatch(/Bonne nouvelle/i);
    expect(result.text).toMatch(/offre actuelle/i);
  });
});
