import { getStandard } from "../data/standards";
import { convert } from "./transliterator";
import { swapTwins } from "./homoglyphs";
import { analyzeText } from "./detector";
import { normalizeText } from "./normalizer";
import { generateTestText } from "./generator";
import { diffTexts } from "./diff";
import type { WorkerRequest, WorkerResult } from "./protocol";

/** Shared by the Web Worker and the main-thread fallback. */
export function runOperation(request: WorkerRequest): WorkerResult {
  const { type, payload } = request;
  switch (type) {
    case "convert": {
      const standard = getStandard(payload.standardId);
      if (!standard) throw new Error(`Unknown standard: ${payload.standardId}`);
      return convert(payload.text, standard, payload.direction, {
        preserveExcluded: payload.preserveExcluded,
      });
    }
    case "twins":
      return swapTwins(payload.text, payload.direction, payload.scope);
    case "analyze":
      return analyzeText(payload.text);
    case "normalize":
      return normalizeText(payload.text, payload.strategy, payload.scope);
    case "generate":
      return generateTestText(payload.text, {
        ratio: payload.ratio,
        scope: payload.scope,
      });
    case "diff":
      return { segments: diffTexts(payload.before, payload.after) };
  }
}

export { convert } from "./transliterator";
export { swapTwins, HOMOGLYPHS } from "./homoglyphs";
export { analyzeText } from "./detector";
export { normalizeText } from "./normalizer";
export { generateTestText, GeneratorSafetyError } from "./generator";
export { diffTexts } from "./diff";
export type * from "./types";
export type * from "./protocol";
export type { HomoglyphScope } from "./homoglyphs";
export type { NormalizeStrategy } from "./normalizer";
