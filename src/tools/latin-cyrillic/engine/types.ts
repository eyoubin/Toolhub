export type Direction = "latin-to-cyrillic" | "cyrillic-to-latin";

/**
 * A single mapping. `from` is matched in the source script; `to` is emitted.
 * Guards (`before` / `after`) are JS regex sources evaluated against the
 * original text around the match position.
 */
export interface RuleMapping {
  /** Sequence in the SOURCE script: trigraph "shch", digraph "zh" or 1 char. */
  from: string;
  /** Replacement in the TARGET script. */
  to: string;
  /** Must match the text immediately BEFORE `from` (anchored lookbehind). */
  before?: string;
  /** Must match the text immediately AFTER `from` (anchored lookahead). */
  after?: string;
  /** Shown in the inspector, e.g. "word-initial е → ye". */
  note?: string;
}

export interface RuleSet {
  /** Multi-char sequences. The engine re-sorts longest-first defensively. */
  greedyRules?: RuleMapping[];
  /** Base 1:1 map, single characters only, keyed by lowercase source char. */
  characterMap: Record<string, string>;
  /** Conditional mappings — evaluated before greedy/base at each position. */
  contextRules?: RuleMapping[];
}

/** One ambiguous sequence → multiple valid renderings (drives the badge). */
export interface Ambiguity {
  sequence: string;
  candidates: string[];
  note: string;
}

export interface TransliterationStandard {
  meta: {
    id: string;
    name: string;
    language: string;
    languageTag: string;
    authority: string;
    year: number;
    reversible: boolean;
    defaultDirection: Direction;
    notes?: string;
  };
  l2c: RuleSet;
  c2l: RuleSet;
  /**
   * Case mirroring is automatic — the engine detects lower / Title / UPPER
   * per matched source segment and re-applies it to the output.
   */
  casePreservation: {
    styles: ["lower", "title", "upper"];
  };
  ambiguities?: Ambiguity[];
}

export interface AmbiguityHit extends Ambiguity {
  index: number;
}
