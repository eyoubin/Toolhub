import type {
  AmbiguityHit,
  Direction,
  RuleMapping,
  RuleSet,
  TransliterationStandard,
} from "./types";
import {
  collectProtectedSpans,
  DEFAULT_EXCLUSIONS,
  type ExclusionOptions,
} from "./exclusions";
import { findProtectedRanges, mergeRanges } from "@/lib/protected-tokens";

interface TrieNode {
  children: Map<string, TrieNode>;
  /** Rules whose `from` terminates at this node, in priority order. */
  rules: RuleMapping[];
  compiled: { rule: RuleMapping; before?: RegExp; after?: RegExp }[];
}

function newNode(): TrieNode {
  return { children: new Map(), rules: [], compiled: [] };
}

function insertRule(root: TrieNode, rule: RuleMapping): void {
  let node = root;
  for (const ch of rule.from) {
    let child = node.children.get(ch);
    if (!child) {
      child = newNode();
      node.children.set(ch, child);
    }
    node = child;
  }
  node.rules.push(rule);
}

function compileGuards(node: TrieNode): void {
  for (const rule of node.rules) {
    node.compiled.push({
      rule,
      before: rule.before ? new RegExp(`(?:${rule.before})$`, "iu") : undefined,
      after: rule.after ? new RegExp(`^(?:${rule.after})`, "iu") : undefined,
    });
  }
}

function buildTrie(ruleset: RuleSet): TrieNode {
  const root = newNode();
  const ordered: RuleMapping[] = [
    ...(ruleset.contextRules ?? []),
    ...(ruleset.greedyRules ?? []),
    ...Object.entries(ruleset.characterMap).map(([from, to]) => ({ from, to })),
  ];
  for (const rule of ordered) {
    if (rule.from.length === 0) continue;
    insertRule(root, rule);
  }
  const stack: TrieNode[] = [root];
  while (stack.length > 0) {
    const node = stack.pop() as TrieNode;
    compileGuards(node);
    for (const child of node.children.values()) stack.push(child);
  }
  return root;
}

const trieCache = new WeakMap<
  TransliterationStandard,
  Record<Direction, TrieNode>
>();

function getTrie(
  standard: TransliterationStandard,
  direction: Direction,
): TrieNode {
  let cached = trieCache.get(standard);
  if (!cached) {
    cached = {
      "latin-to-cyrillic": buildTrie(standard.l2c),
      "cyrillic-to-latin": buildTrie(standard.c2l),
    };
    trieCache.set(standard, cached);
  }
  return cached[direction];
}

/** Re-apply the source segment's case pattern (lower / Title / UPPER). */
function applyCase(segment: string, output: string, nextChar: string): string {
  const hasCased = /\p{L}/u.test(segment);
  if (!hasCased) return output;
  const firstIsUpper = segment[0] === segment[0]?.toUpperCase();
  const isAllUpper = segment === segment.toUpperCase() && firstIsUpper;
  const isTitle =
    segment.length > 1 &&
    firstIsUpper &&
    segment.slice(1) === segment.slice(1).toLowerCase();
  const singleUpperFollowedByLower =
    segment.length === 1 &&
    firstIsUpper &&
    /\p{Ll}/u.test(nextChar);
  if (isAllUpper && !singleUpperFollowedByLower) return output.toUpperCase();
  if (isTitle || singleUpperFollowedByLower) {
    return output.charAt(0).toUpperCase() + output.slice(1);
  }
  return output;
}

export interface ConvertOptions {
  preserveExcluded: boolean;
  exclusions?: ExclusionOptions;
}

export interface ConvertResult {
  output: string;
  ambiguityHits: AmbiguityHit[];
  ms: number;
}

const MAX_AMBIGUITY_HITS = 25;

export function convert(
  text: string,
  standard: TransliterationStandard,
  direction: Direction,
  options: ConvertOptions,
): ConvertResult {
  const started = performance.now();
  const trie = getTrie(standard, direction);
  const exclusionOptions = options.exclusions ?? DEFAULT_EXCLUSIONS;
  const spans = options.preserveExcluded
    ? collectProtectedSpans(text, exclusionOptions)
    : [];
  // App placeholders like [username] and {a,12} macros always pass through.
  const allSpans = mergeRanges([
    ...spans,
    ...findProtectedRanges(text),
  ]);
  let spanIndex = 0;

  const out: string[] = [];
  const ambiguityHits: AmbiguityHit[] = [];

  if (direction === "latin-to-cyrillic" && standard.ambiguities) {
    const folded = text.toLowerCase();
    for (const ambiguity of standard.ambiguities) {
      let from = 0;
      let at = folded.indexOf(ambiguity.sequence);
      while (at !== -1 && ambiguityHits.length < MAX_AMBIGUITY_HITS) {
        ambiguityHits.push({ ...ambiguity, index: at });
        from = at + ambiguity.sequence.length;
        at = folded.indexOf(ambiguity.sequence, from);
      }
    }
    ambiguityHits.sort((a, b) => a.index - b.index);
  }

  let i = 0;
  outer: while (i < text.length) {
    while (spanIndex < allSpans.length && (allSpans[spanIndex] as { end: number }).end <= i) spanIndex++;
    const span = allSpans[spanIndex];
    if (span && i >= span.start && i < span.end) {
      out.push(text.slice(i, span.end));
      i = span.end;
      continue;
    }

    // Walk the trie case-folded, collecting every node that ends a rule.
    let node = trie;
    const candidates: TrieNode[] = [];
    let j = i;
    while (j < text.length) {
      const ch = text[j] as string;
      let child = node.children.get(ch);
      if (!child) child = node.children.get(ch.toLowerCase());
      if (!child) break;
      node = child;
      j += 1;
      if (node.rules.length > 0) candidates.push(node);
    }

    for (let c = candidates.length - 1; c >= 0; c--) {
      const candidate = candidates[c] as TrieNode;
      for (const compiled of candidate.compiled) {
        const len = compiled.rule.from.length;
        const segment = text.slice(i, i + len);
        // Rules are authored lowercase; match against the folded segment.
        if (segment.toLowerCase() !== compiled.rule.from) continue;
        if (compiled.before && !compiled.before.test(text.slice(0, i))) {
          continue;
        }
        if (compiled.after && !compiled.after.test(text.slice(i + len))) {
          continue;
        }
        out.push(applyCase(segment, compiled.rule.to, text[i + len] ?? ""));
        i += len;
        continue outer;
      }
    }

    out.push(text[i] as string);
    i += 1;
  }

  return {
    output: out.join(""),
    ambiguityHits,
    ms: performance.now() - started,
  };
}
