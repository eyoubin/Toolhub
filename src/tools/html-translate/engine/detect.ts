export interface DetectResult {
  code: string;
  name: string;
  /** 0..1 share of supporting evidence; heuristic only. */
  confidence: number;
}

/**
 * Dependency-free language detection for the visible text content.
 * Cyrillic languages are separated by their distinctive letters; Latin
 * languages are scored against stopword profiles. The translation provider
 * re-detects authoritatively at translate time — this powers the live chip.
 */

const CYRILLIC_RULES: { code: string; name: string; re: RegExp }[] = [
  { code: "uk", name: "Ukrainian", re: /[іїєґ]/ },
  { code: "sr", name: "Serbian", re: /[ђћџ]/ },
  { code: "mk", name: "Macedonian", re: /[ѕѓќ]/ },
];

const LATIN_PROFILES: { code: string; name: string; words: string[] }[] = [
  { code: "en", name: "English", words: ["the", "and", "of", "to", "is", "with", "for"] },
  { code: "da", name: "Danish", words: ["og", "er", "til", "af", "det", "ikke", "den", "at", "dig"] },
  { code: "de", name: "German", words: ["der", "die", "und", "das", "mit", "nicht", "ist"] },
  { code: "fr", name: "French", words: ["le", "la", "les", "des", "et", "est", "une"] },
  { code: "es", name: "Spanish", words: ["el", "los", "las", "una", "para", "con", "por"] },
  { code: "it", name: "Italian", words: ["il", "lo", "che", "di", "per", "con", "sono"] },
  { code: "pt", name: "Portuguese", words: ["que", "não", "uma", "com", "para", "mais"] },
  { code: "nl", name: "Dutch", words: ["het", "een", "van", "niet", "zijn", "met", "uw", "hebben"] },
  { code: "sv", name: "Swedish", words: ["och", "att", "det", "är", "inte", "som"] },
  { code: "no", name: "Norwegian", words: ["og", "er", "til", "ikke", "som", "har", "av", "deg"] },
  { code: "fi", name: "Finnish", words: ["ja", "on", "että", "ei", "hän", "se"] },
  { code: "pl", name: "Polish", words: ["nie", "się", "jest", "dla", "oraz"] },
  { code: "cs", name: "Czech", words: ["je", "na", "se", "pro", "ale"] },
  { code: "tr", name: "Turkish", words: ["ve", "bir", "bu", "için", "ile"] },
  { code: "hu", name: "Hungarian", words: ["egy", "az", "és", "van", "nincs"] },
  { code: "ro", name: "Romanian", words: ["și", "este", "pentru", "din", "care"] },
  { code: "id", name: "Indonesian", words: ["yang", "dan", "dengan", "untuk", "pada"] },
];

const NON_LATIN: { code: string; name: string; re: RegExp }[] = [
  { code: "el", name: "Greek", re: /[\u0370-\u03ff]/ },
  { code: "ar", name: "Arabic", re: /[\u0600-\u06ff]/ },
  { code: "he", name: "Hebrew", re: /[\u0590-\u05ff]/ },
  { code: "hi", name: "Hindi", re: /[\u0900-\u097f]/ },
  { code: "th", name: "Thai", re: /[\u0e00-\u0e7f]/ },
  { code: "ko", name: "Korean", re: /[\uac00-\ud7af\u1100-\u11ff]/ },
  { code: "ja", name: "Japanese", re: /[\u3040-\u30ff]/ },
  { code: "hy", name: "Armenian", re: /[\u0530-\u058f]/ },
  { code: "ka", name: "Georgian", re: /[\u10a0-\u10ff]/ },
];

export function detectLanguage(text: string): DetectResult | null {
  const sample = text.slice(0, 20_000);
  const letters = sample.replace(/[^\p{L}]/gu, "");
  if (letters.length < 12) return null;

  const cyr = (sample.match(/[\u0400-\u04ff]/g) ?? []).length;
  if (cyr > letters.length * 0.3) {
    for (const rule of CYRILLIC_RULES) {
      if (rule.re.test(sample)) {
        return { code: rule.code, name: rule.name, confidence: 0.8 };
      }
    }
    const hasRussianMarkers = /[ыэё]/.test(sample);
    const hardSign = (sample.match(/ъ/g) ?? []).length;
    if (!hasRussianMarkers && hardSign >= 1) {
      return { code: "bg", name: "Bulgarian", confidence: 0.7 };
    }
    return { code: "ru", name: "Russian", confidence: 0.75 };
  }

  for (const rule of NON_LATIN) {
    const hits = (sample.match(new RegExp(rule.re.source, "g")) ?? []).length;
    if (hits > letters.length * 0.3) {
      return { code: rule.code, name: rule.name, confidence: 0.8 };
    }
  }
  // Han-only text (no kana matched above) is Chinese.
  const han = (sample.match(/[\u4e00-\u9fff]/g) ?? []).length;
  if (han > letters.length * 0.3) {
    return { code: "zh-CN", name: "Chinese (Simplified)", confidence: 0.6 };
  }

  const words = sample.toLowerCase().match(/[\p{L}]+/gu) ?? [];
  if (words.length < 4) return null;
  let best: { code: string; name: string; hits: number } | null = null;
  for (const profile of LATIN_PROFILES) {
    const hits = words.filter((w) => profile.words.includes(w)).length;
    if (!best || hits > best.hits) {
      best = { code: profile.code, name: profile.name, hits };
    }
  }
  if (!best || best.hits < 2) return null;
  return {
    code: best.code,
    name: best.name,
    confidence: Math.min(0.9, best.hits / Math.min(words.length, 12)),
  };
}
