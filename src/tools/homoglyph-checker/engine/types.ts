export const MAX_INPUT_BYTES = 64 * 1024;

export type ScriptName =
  | "Latin"
  | "Cyrillic"
  | "Greek"
  | "Armenian"
  | "Hebrew"
  | "Arabic"
  | "CJK"
  | "Hiragana"
  | "Katakana"
  | "Hangul"
  | "Devanagari"
  | "Thai"
  | "Common";

export type FindingSeverity = "high" | "warning" | "info";

export type FindingReason =
  | "mixed-script word"
  | "invisible character"
  | "bidi control"
  | "punycode domain";

export interface ConfusableEntry {
  name: string;
  script: ScriptName;
  looksLike: string;
}

export interface Finding {
  index: number;
  char: string;
  codePoint: string;
  name: string;
  script: ScriptName;
  looksLike: string;
  severity: FindingSeverity;
  context: string;
  reason: FindingReason;
}

export interface DomainReport {
  token: string;
  host: string;
  punycode: boolean;
  unicode: string | null;
  looksLike: string | null;
  findings: number;
}

export interface ScriptCount {
  script: ScriptName;
  count: number;
}

export type RiskLevel = "none" | "low" | "medium" | "high";

export interface AnalyzeOptions {
  maxBytes?: number;
  maxFindings?: number;
}

export interface AnalyzeSuccess {
  status: "success";
  findings: Finding[];
  scriptsDetected: ScriptCount[];
  wordsWithMixedScripts: number;
  domains: DomainReport[];
  invisibleCount: number;
  risk: RiskLevel;
  summary: string;
  warnings: string[];
}

export interface AnalyzeEmpty {
  status: "empty-input";
}

export interface AnalyzeTooLarge {
  status: "too-large";
  byteLength: number;
  maxBytes: number;
}

export type AnalyzeResult = AnalyzeSuccess | AnalyzeEmpty | AnalyzeTooLarge;