import { describe, expect, it } from "vitest";
import {
  detectSpamLanguage,
  resolveSpamLanguage,
} from "../engine/detect";
import { findTermMatches, getLanguage } from "../engine/dictionaries";

describe("detectSpamLanguage", () => {
  it.each([
    ["en", "Click here — limited time offer!"],
    ["fr", "Cliquez ici — offre limitée!"],
    ["nl", "Klik hier — beperkte tijd!"],
    ["da", "Klik her — begrænset tid!"],
    ["sv", "Klicka här — begränsad tid!"],
  ])("detects short %s promotional copy", (language, text) => {
    const result = detectSpamLanguage(text);
    expect(result?.code).toBe(language);
    expect(result?.confidence).toBeGreaterThan(0.4);
  });

  it.each([
    [
      "en",
      "The project update is ready and the documents are available for the team to review.",
    ],
    [
      "fr",
      "Le document est disponible et les informations sont prêtes pour une nouvelle vérification.",
    ],
    [
      "nl",
      "Het document is klaar en een overzicht van uw gegevens is beschikbaar voor controle.",
    ],
    [
      "da",
      "Det er en opdatering til dig, og den er klar til at blive gennemgået.",
    ],
    [
      "sv",
      "Det är en uppdatering som är klar och den kan granskas av hela gruppen.",
    ],
  ])("detects normal %s prose", (language, text) => {
    expect(detectSpamLanguage(text)?.code).toBe(language);
  });

  it("detects French without accents", () => {
    expect(detectSpamLanguage("Felicitations, offre limitee!")?.code).toBe("fr");
  });

  it("returns null for empty, token-only and ambiguous shared vocabulary", () => {
    expect(detectSpamLanguage("")).toBeNull();
    expect(detectSpamLanguage("[username] (Aa,22) 2026")).toBeNull();
    expect(detectSpamLanguage("bonus viagra")).toBeNull();
  });

  it("does not force unsupported prose into a supported pack", () => {
    expect(
      detectSpamLanguage(
        "Der schnelle Fuchs springt über den Hund und das Dokument ist heute verfügbar.",
      ),
    ).toBeNull();
  });

  it("does not alter the analyzer's full dictionary matcher cache", () => {
    detectSpamLanguage("bonus viagra");
    const matches = findTermMatches("bonus viagra", getLanguage("en"));
    expect(matches.map((match) => match.entry.term)).toEqual(["bonus", "viagra"]);
  });

  it("caps repeated-term evidence", () => {
    const repeated = Array.from({ length: 30 }, () => "klik hier").join(" ");
    const result = detectSpamLanguage(repeated);
    expect(result?.code).toBe("nl");
    expect(result?.confidence).toBeLessThanOrEqual(0.98);
  });
});

describe("resolveSpamLanguage", () => {
  it("uses detected language in Auto mode", () => {
    const result = resolveSpamLanguage("Cliquez ici — offre limitée!", "auto");
    expect(result.code).toBe("fr");
    expect(result.automatic).toBe(true);
    expect(result.fallback).toBe(false);
  });

  it("uses a disclosed English fallback when detection is inconclusive", () => {
    const result = resolveSpamLanguage("[username] 123", "auto");
    expect(result.code).toBe("en");
    expect(result.detection).toBeNull();
    expect(result.fallback).toBe(true);
  });

  it("always honors a manual selection", () => {
    const result = resolveSpamLanguage("Cliquez ici — offre limitée!", "nl");
    expect(result.code).toBe("nl");
    expect(result.automatic).toBe(false);
    expect(result.detection).toBeNull();
  });
});
