export const MAX_SAMPLE_BYTES = 200 * 1024;
export const MAX_PATTERN_LENGTH = 500;
export const MAX_MATCHES = 500;

export interface RegexPattern {
  id: string;
  name: string;
  category: string;
  pattern: string;
  flags: string;
  description: string;
  matches: string[];
  nonMatches: string[];
  caveats: string;
}

export interface PatternMatch {
  value: string;
  index: number;
  groups: string[];
}

export type TestPatternResult =
  | { state: "success"; matches: PatternMatch[]; total: number; truncated: boolean; warnings: string[] }
  | { state: "unknown-pattern" }
  | { state: "too-large"; byteLength: number; maxBytes: number };

export function inputByteLength(input: string): number {
  return new TextEncoder().encode(input).byteLength;
}
