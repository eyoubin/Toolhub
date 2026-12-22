import { describe, expect, it } from "vitest";
import { convert } from "../engine/transliterator";
import { standards } from "../data/standards";

const byId = (id: string) => {
  const standard = standards.find((s) => s.meta.id === id);
  if (!standard) throw new Error(`missing standard ${id}`);
  return standard;
};

const l2c = (id: string, text: string) =>
  convert(text, byId(id), "latin-to-cyrillic", { preserveExcluded: false }).output;
const c2l = (id: string, text: string) =>
  convert(text, byId(id), "cyrillic-to-latin", { preserveExcluded: false }).output;

describe("Russian GOST 7.79 System B", () => {
  it("greedy digraph precedence: shch before sh", () => {
    expect(l2c("ru-gost-b", "shchuka")).toBe("щука");
    expect(l2c("ru-gost-b", "shapka")).toBe("шапка");
  });
  it("greedy digraph precedence: ts vs t+s", () => {
    expect(l2c("ru-gost-b", "tsar")).toBe("цар");
  });
  it("common words", () => {
    expect(l2c("ru-gost-b", "privet mir")).toBe("привет мир");
    expect(l2c("ru-gost-b", "spasibo")).toBe("спасибо");
  });
  it("yo/yu/ya mapping", () => {
    expect(l2c("ru-gost-b", "yolka yulya yama")).toBe("ёлка юля яма");
  });
  it("capitalized names keep case", () => {
    expect(l2c("ru-gost-b", "Ivanov")).toBe("Иванов");
    expect(l2c("ru-gost-b", "SHCHUKA")).toBe("ЩУКА");
    expect(l2c("ru-gost-b", "Shchuka")).toBe("Щука");
  });
  it("word-initial е → ye (Cyrillic → Latin)", () => {
    expect(c2l("ru-gost-b", "Екатеринбург")).toBe("Yekaterinburg");
  });
  it("post-vocalic е → ye", () => {
    expect(c2l("ru-gost-b", "Достоевский")).toBe("Dostoyevskij");
  });
  it("interior е stays e", () => {
    expect(c2l("ru-gost-b", "привет")).toBe("privet");
  });
  it("щ → shch with case", () => {
    expect(c2l("ru-gost-b", "Щука")).toBe("Shchuka");
    expect(c2l("ru-gost-b", "ЩУКА")).toBe("SHCHUKA");
  });
  it("punctuation preserved", () => {
    expect(c2l("ru-gost-b", "Привет, мир!")).toBe("Privet, mir!");
  });
  it("ь and ъ", () => {
    expect(c2l("ru-gost-b", "объезд")).toBe("ob''ezd");
    expect(c2l("ru-gost-b", "соль")).toBe("sol'");
  });
});

describe("Russian ISO 9:1995", () => {
  it("univocal mapping", () => {
    expect(c2l("ru-iso-9", "Щука")).toBe("Ŝuka");
    expect(c2l("ru-iso-9", "Царь")).toBe("Car\u2032");
  });
  it("round-trips losslessly", () => {
    const text = "Съешь же ещё этих мягких французских булок, да выпей чаю";
    expect(l2c("ru-iso-9", c2l("ru-iso-9", text))).toBe(text);
  });
  it("case handling", () => {
    expect(l2c("ru-iso-9", "Ŝuka")).toBe("Щука");
  });
});

describe("Russian BGN/PCGN", () => {
  it("й → y", () => {
    expect(c2l("ru-bgn-pcgn", "Йошкар-Ола")).toBe("Yoshkar-Ola");
  });
  it("word-initial е → ye", () => {
    expect(c2l("ru-bgn-pcgn", "Евгений")).toBe("Yevgeniy");
  });
  it("ы → y on the way back", () => {
    expect(l2c("ru-bgn-pcgn", "syr")).toBe("сыр");
  });
});

describe("Ukrainian National 2010", () => {
  it("official names", () => {
    expect(c2l("ua-national-2010", "Київ")).toBe("Kyiv");
    expect(c2l("ua-national-2010", "Харків")).toBe("Kharkiv");
    expect(c2l("ua-national-2010", "Юрій")).toBe("Yurii");
    expect(c2l("ua-national-2010", "Марія")).toBe("Mariia");
  });
  it("word-initial я/ю/є/ї → ya/yu/ye/yi", () => {
    expect(c2l("ua-national-2010", "Ялта")).toBe("Yalta");
    expect(c2l("ua-national-2010", "Єнакієве")).toBe("Yenakiieve");
  });
  it("interior я/ю → ia/iu", () => {
    expect(c2l("ua-national-2010", "Любов")).toBe("Liubov");
  });
  it("г→h, ґ→g", () => {
    const input = String.fromCodePoint(0x413, 0x430, 0x434, 0x44f, 0x447, 0x20, 0x490, 0x443, 0x434, 0x437, 0x438, 0x43a);
    expect(c2l("ua-national-2010", input)).toBe("Hadiach Gudzyk");
  });
});

describe("Ukrainian BGN/PCGN", () => {
  it("и→y + ї→yi yields the classic map-style Kyyiv", () => {
    // BGN/PCGN 1965 literally produces "Kyyiv"; modern "Kyiv" is the 2010 system.
    expect(c2l("ua-bgn-pcgn", "Київ")).toBe("Kyyiv");
  });
});

describe("Bulgarian Streamlined 2009", () => {
  it("щ → sht and ъ → a", () => {
    expect(c2l("bg-streamlined-2009", "Щъркел")).toBe("Shtarkel");
  });
  it("ъ → a, ь → y", () => {
    expect(c2l("bg-streamlined-2009", "Ъгъл")).toBe("Agal");
  });
  it("common words (the famous Balgariya quirk)", () => {
    expect(c2l("bg-streamlined-2009", "България")).toBe("Balgariya");
    expect(l2c("bg-streamlined-2009", "Zdravey")).toBe("Здравей");
  });
});

describe("Serbian Gaj", () => {
  it("round-trips losslessly with diacritics", () => {
    const text = "Ђура Џаковић чека Љиљану на Његошевој";
    expect(l2c("sr-gaj", c2l("sr-gaj", text))).toBe(text);
  });
  it("digraphs lj, nj, dž", () => {
    expect(c2l("sr-gaj", "љљњњџџ")).toBe("ljljnjnjdždž");
    expect(l2c("sr-gaj", "ljiljan")).toBe("љиљан");
  });
  it("ASCII fallback", () => {
    expect(c2l("sr-gaj-ascii", "Ђура Џаковић")).toBe("Djura Dzakovic");
  });
});

describe("Exclusion filters", () => {
  it("skips URLs when preserveExcluded is on", () => {
    const result = convert(
      "visit https://example.com/privet today",
      byId("ru-gost-b"),
      "latin-to-cyrillic",
      { preserveExcluded: true },
    );
    expect(result.output).toContain("https://example.com/privet");
    expect(result.output).not.toContain("https://example.com/привет");
    expect(result.output.startsWith("висит ")).toBe(true);
  });
  it("converts URLs wholesale when preserveExcluded is off", () => {
    const result = convert(
      "https://ex.com/privet",
      byId("ru-gost-b"),
      "latin-to-cyrillic",
      { preserveExcluded: false },
    );
    expect(result.output).toBe("хттпс://екс.сом/привет");
  });
  it("skips emails and inline code", () => {
    const result = convert(
      "mail ivan@example.com or `shch` block",
      byId("ru-gost-b"),
      "latin-to-cyrillic",
      { preserveExcluded: true },
    );
    expect(result.output).toContain("ivan@example.com");
    expect(result.output).toContain("`shch`");
  });
});

describe("Ambiguity detection", () => {
  it("flags ts/yo sequences", () => {
    const result = convert("tsar yo-yo", byId("ru-gost-b"), "latin-to-cyrillic", {
      preserveExcluded: false,
    });
    const sequences = result.ambiguityHits.map((h) => h.sequence);
    expect(sequences).toContain("ts");
    expect(sequences).toContain("yo");
  });
});
