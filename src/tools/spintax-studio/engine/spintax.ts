/**
 * Spintax parser and generator for `{option a|option b|…}` syntax with
 * unlimited nesting.
 *
 * Token safety: braces WITHOUT a top-level pipe are NOT spintax — so
 * macro tokens like {a,12} pass through untouched. [square] tokens never
 * contain pipes and are preserved verbatim inside branches.
 */

export interface SpintaxError {
  message: string;
  position: number;
}

export type SpinNode =
  | { type: "text"; value: string }
  | { type: "spin"; start: number; options: SpinNode[][] };

export interface SpintaxParseResult {
  ok: boolean;
  errors: SpintaxError[];
  /** true when at least one {a|b} group exists */
  isSpintax: boolean;
  spinCount: number;
  combinations: number;
  tree: SpinNode[] | null;
}

export const COMBINATIONS_CAP = 9_007_199_254_740_991; // Number.MAX_SAFE_INTEGER

interface Frame {
  start: number;
  options: SpinNode[][];
  current: SpinNode[];
}

export function parseSpintax(text: string): SpintaxParseResult {
  const errors: SpintaxError[] = [];
  const root: SpinNode[] = [];
  const stack: Frame[] = [];
  let spinCount = 0;
  let buf = "";

  const flushText = (target: SpinNode[]) => {
    if (buf) {
      target.push({ type: "text", value: buf });
      buf = "";
    }
  };

  for (let i = 0; i < text.length; i++) {
    const ch = text.charAt(i);
    if (ch === "{") {
      const target = stack.length > 0 ? stack[stack.length - 1]!.current : root;
      flushText(target);
      stack.push({ start: i, options: [], current: [] });
    } else if (ch === "|") {
      if (stack.length === 0) {
        buf += ch; // a pipe outside spintax is just text
        continue;
      }
      const frame = stack[stack.length - 1]!;
      flushText(frame.current);
      frame.options.push(frame.current);
      frame.current = [];
    } else if (ch === "}") {
      if (stack.length === 0) {
        errors.push({ message: 'Closing "}" without a matching "{"', position: i });
        buf += ch;
        continue;
      }
      const frame = stack[stack.length - 1]!;
      flushText(frame.current);
      frame.options.push(frame.current);
      frame.current = [];
      const empty = frame.options.some((option) => option.length === 0);
      const parent = stack.length > 1 ? stack[stack.length - 2]!.current : root;
      if (frame.options.length < 2) {
        // {a,12} / {something} — no pipe at this level: literal text.
        const literal =
          "{" + frame.options.map((option) => stringify(option)).join("|") + "}";
        parent.push({ type: "text", value: literal });
      } else if (empty) {
        errors.push({
          message: `Spin group at position ${frame.start} has an empty option`,
          position: frame.start,
        });
        const literal =
          "{" + frame.options.map((option) => stringify(option)).join("|") + "}";
        parent.push({ type: "text", value: literal });
      } else {
        spinCount += 1;
        parent.push({ type: "spin", start: frame.start, options: frame.options });
      }
      stack.pop();
    } else {
      const target = stack.length > 0 ? stack[stack.length - 1]!.current : root;
      buf += ch;
      if (i === text.length - 1) flushText(target);
    }
  }
  if (buf && stack.length === 0) flushText(root);
  for (const frame of stack) {
    errors.push({
      message: `Spin group at position ${frame.start} is never closed`,
      position: frame.start,
    });
  }

  const isSpintax = spinCount > 0;
  const tree = errors.length === 0 ? root : null;
  return {
    ok: errors.length === 0,
    errors,
    isSpintax,
    spinCount,
    combinations: tree ? countCombinations(tree) : 0,
    tree,
  };
}

function stringify(nodes: SpinNode[]): string {
  return nodes
    .map((node) =>
      node.type === "text" ? node.value : `{${node.options.map(stringify).join("|")}}`,
    )
    .join("");
}

export function countCombinations(nodes: SpinNode[]): number {
  let total = 1;
  for (const node of nodes) {
    if (node.type !== "spin") continue;
    let nodeCombos = 0;
    for (const option of node.options) {
      const childCombos = countCombinations(option);
      if (total > COMBINATIONS_CAP || nodeCombos > COMBINATIONS_CAP) return COMBINATIONS_CAP;
      nodeCombos += Math.max(childCombos, 1);
    }
    total = total * nodeCombos;
    if (total > COMBINATIONS_CAP) return COMBINATIONS_CAP;
  }
  return total;
}

/** Deterministic PRNG (mulberry32) — same seed, same versions. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function render(nodes: SpinNode[], rng: () => number): string {
  let out = "";
  for (const node of nodes) {
    if (node.type === "text") {
      out += node.value;
    } else {
      const index = Math.floor(rng() * node.options.length);
      const option = node.options[Math.min(index, node.options.length - 1)] as SpinNode[];
      out += render(option, rng);
    }
  }
  return out;
}

export interface GenerateResult {
  versions: string[];
  errors: SpintaxError[];
  isSpintax: boolean;
  combinations: number;
  clampedTo: number | null;
}

/** Generate up to `count` unique versions; clamps to the combination count. */
export function generateUnique(
  text: string,
  count: number,
  seed: number,
): GenerateResult {
  const parsed = parseSpintax(text);
  if (!parsed.ok || !parsed.tree || !parsed.isSpintax) {
    return {
      versions: [],
      errors: parsed.errors,
      isSpintax: parsed.isSpintax,
      combinations: parsed.combinations,
      clampedTo: null,
    };
  }
  const limit = Math.max(1, Math.min(count, parsed.combinations));
  const rng = mulberry32(seed);
  const seen = new Set<string>();
  const versions: string[] = [];
  let attempts = 0;
  const maxAttempts = limit * 60 + 200;
  while (versions.length < limit && attempts < maxAttempts) {
    attempts += 1;
    const version = render(parsed.tree, rng);
    if (!seen.has(version)) {
      seen.add(version);
      versions.push(version);
    }
  }
  return {
    versions,
    errors: [],
    isSpintax: true,
    combinations: parsed.combinations,
    clampedTo: count > parsed.combinations ? limit : null,
  };
}
