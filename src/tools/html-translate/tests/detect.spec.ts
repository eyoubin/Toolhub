import { describe, expect, it } from "vitest";
import { detectLanguage } from "../engine/detect";
import { LANGUAGES, SOURCE_LANGUAGE_CODES } from "../engine/languages";

describe("Language list", () => {
  it("has unique codes with names", () => {
    const codes = LANGUAGES.map((l) => l.code);
    expect(new Set(codes).size).toBe(codes.length);
    for (const language of LANGUAGES) {
      expect(language.name.length).toBeGreaterThan(0);
      expect(language.native.length).toBeGreaterThan(0);
    }
  });
});

describe("Heuristic language detection", () => {
  it("detects Danish", () => {
    const result = detectLanguage(
      "Dit medlemskab er udløbet! Vi har forsøgt at kontakte dig, men har ikke modtaget noget svar.",
    );
    expect(result?.code).toBe("da");
  });
  it("detects English", () => {
    const result = detectLanguage(
      "The quick brown fox jumps over the lazy dog and nothing else happens here.",
    );
    expect(result?.code).toBe("en");
  });
  it("detects German", () => {
    const result = detectLanguage(
      "Der schnelle braune Fuchs springt über den faulen Hund und das ist gut so.",
    );
    expect(result?.code).toBe("de");
  });
  it("detects Russian", () => {
    const result = detectLanguage(
      "Привет мир, это быстрый тест проверки языка и ещё немного слов.",
    );
    expect(result?.code).toBe("ru");
  });
  it("detects Ukrainian by і/ї/є", () => {
    const result = detectLanguage(
      "Київ це столиця України, і це речення містить літери для перевірки.",
    );
    expect(result?.code).toBe("uk");
  });
  it("detects Bulgarian by ъ without Russian markers", () => {
    const result = detectLanguage(
      "България е красива страна с дълга история и култура.",
    );
    expect(result?.code).toBe("bg");
  });
  it("detects Greek", () => {
    const result = detectLanguage("Η γρήγορη καφέ αλεπού πήδηξε πάνω από τον τεμπέλη σκύλο.");
    expect(result?.code).toBe("el");
  });
  it("returns null for too little text", () => {
    expect(detectLanguage("ok")).toBeNull();
    expect(detectLanguage("")).toBeNull();
  });
  it("every detection result maps to a supported language", () => {
    for (const text of [
      "The quick brown fox jumps over the lazy dog here and there.",
      "Привет мир и ещё немного текста для проверки.",
    ]) {
      const result = detectLanguage(text);
      if (result) expect(SOURCE_LANGUAGE_CODES.has(result.code)).toBe(true);
    }
  });
});
