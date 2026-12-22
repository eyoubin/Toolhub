// Static regex explainer. Never compiles or evaluates the pasted pattern.
export type ExplainToken = {
  index: number;
  text: string;
  kind:
    | "literal"
    | "escape"
    | "char-class"
    | "group-open"
    | "group-close"
    | "alternation"
    | "quantifier"
    | "anchor"
    | "dot"
    | "backreference";
  explanation: string;
};

export type ExplainResult =
  | {
      ok: true;
      tokens: ExplainToken[];
      summary: string;
      warnings: string[];
      flagsExplained: { flag: string; meaning: string }[];
      stats: { tokens: number; groups: number; charClasses: number; quantifiers: number; length: number };
    }
  | { ok: false; message: string; index: number };

const FLAG_MEANINGS: Record<string, string> = {
  d: "indices",
  g: "global",
  i: "case-insensitive",
  m: "multiline anchors",
  s: "dot matches newline",
  u: "unicode",
  y: "sticky",
};

const ESCAPE_MEANINGS: Record<string, string> = {
  d: "a digit",
  D: "a non-digit",
  w: "a word character",
  W: "a non-word character",
  s: "whitespace",
  S: "non-whitespace",
  b: "a word boundary",
  B: "a non-word boundary",
  n: "a newline",
  t: "a tab",
  r: "a carriage return",
  f: "a form feed",
  v: "a vertical tab",
  "0": "a null character",
};

export function explainRegex(pattern: string, flags = ""): ExplainResult {
  if (pattern.length > 500) {
    return { ok: false, message: "Pattern is longer than 500 characters.", index: 500 };
  }
  if (pattern === "") {
    return {
      ok: true,
      tokens: [],
      summary: "Matches an empty position (the empty pattern).",
      warnings: [],
      flagsExplained: [],
      stats: { tokens: 0, groups: 0, charClasses: 0, quantifiers: 0, length: 0 },
    };
  }
  const flagsExplained: { flag: string; meaning: string }[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < flags.length; i++) {
    const f = flags[i];
    if (!(f in FLAG_MEANINGS) || seen.has(f)) {
      return { ok: false, message: `Invalid or duplicate flag "${f}".`, index: i };
    }
    seen.add(f);
    flagsExplained.push({ flag: f, meaning: FLAG_MEANINGS[f] });
  }

  const tokens: ExplainToken[] = [];
  const warnings: string[] = [];
  const addWarning = (w: string) => {
    if (!warnings.includes(w)) warnings.push(w);
  };
  const stack: { index: number; textStart: number }[] = [];
  let groups = 0;
  let charClasses = 0;
  let quantifiers = 0;
  const push = (index: number, text: string, kind: ExplainToken["kind"], explanation: string) => {
    tokens.push({ index, text, kind, explanation });
  };
  let i = 0;
  let literalStart = -1;
  let literalText = "";
  const flushLiteral = () => {
    if (literalText) {
      push(literalStart, literalText, "literal", `the text "${literalText}"`);
      literalText = "";
      literalStart = -1;
    }
  };

  while (i < pattern.length) {
    const ch = pattern[i];
    if (ch === "\\") {
      flushLiteral();
      if (i + 1 >= pattern.length) {
        return { ok: false, message: "Escape at end of pattern.", index: i };
      }
      const next = pattern[i + 1];
      if (next >= "1" && next <= "9") {
        push(i, "\\" + next, "backreference", `backreference to group ${next}`);
        i += 2;
        continue;
      }
      if (next === "x") {
        const hex = pattern.slice(i + 2, i + 4);
        if (!/^[0-9a-fA-F]{2}$/.test(hex)) {
          return { ok: false, message: "Malformed \\x escape.", index: i };
        }
        push(i, pattern.slice(i, i + 4), "escape", `the character U+00${hex.toUpperCase()}`);
        i += 4;
        continue;
      }
      if (next === "u") {
        if (pattern[i + 2] === "{") {
          const end = pattern.indexOf("}", i + 3);
          if (end === -1) return { ok: false, message: "Unclosed \\u{...} escape.", index: i };
          push(i, pattern.slice(i, end + 1), "escape", "a Unicode code point");
          i = end + 1;
          continue;
        }
        const hex = pattern.slice(i + 2, i + 6);
        if (!/^[0-9a-fA-F]{4}$/.test(hex)) {
          return { ok: false, message: "Malformed \\u escape.", index: i };
        }
        push(i, pattern.slice(i, i + 6), "escape", `the character U+${hex.toUpperCase()}`);
        i += 6;
        continue;
      }
      if ((next === "p" || next === "P") && pattern[i + 2] === "{") {
        const end = pattern.indexOf("}", i + 3);
        if (end !== -1) {
          push(
            i,
            pattern.slice(i, end + 1),
            "escape",
            next === "p" ? "a Unicode property match" : "a negated Unicode property match",
          );
          i = end + 1;
          continue;
        }
      }
      if (next === "k" && pattern[i + 2] === "<") {
        const end = pattern.indexOf(">", i + 3);
        if (end !== -1) {
          push(
            i,
            pattern.slice(i, end + 1),
            "backreference",
            `backreference to named group ${pattern.slice(i + 3, end)}`,
          );
          i = end + 1;
          continue;
        }
      }
      push(i, "\\" + next, "escape", ESCAPE_MEANINGS[next] ?? `an escaped literal "${next}"`);
      i += 2;
      continue;
    }
    if (ch === "[") {
      flushLiteral();
      let j = i + 1;
      if (pattern[j] === "^") j++;
      if (pattern[j] === "]") j++;
      let closed = -1;
      while (j < pattern.length) {
        if (pattern[j] === "\\") {
          j += 2;
          continue;
        }
        if (pattern[j] === "]") {
          closed = j;
          break;
        }
        j++;
      }
      if (closed === -1) return { ok: false, message: "Unclosed character class.", index: i };
      const raw = pattern.slice(i, closed + 1);
      push(i, raw, "char-class", `one character from ${raw}`);
      charClasses++;
      i = closed + 1;
      continue;
    }
    if (ch === "(") {
      flushLiteral();
      let prefix = "(";
      let explanation = "start of a capturing group";
      if (pattern.startsWith("(?:", i)) {
        prefix = "(?:";
        explanation = "start of a non-capturing group";
      } else if (pattern.startsWith("(?=", i)) {
        prefix = "(?=";
        explanation = "start of a positive lookahead";
      } else if (pattern.startsWith("(?!", i)) {
        prefix = "(?!";
        explanation = "start of a negative lookahead";
      } else if (pattern.startsWith("(?<=", i)) {
        prefix = "(?<=";
        explanation = "start of a positive lookbehind";
      } else if (pattern.startsWith("(?<!", i)) {
        prefix = "(?<!";
        explanation = "start of a negative lookbehind";
      } else if (pattern.startsWith("(?<", i)) {
        const end = pattern.indexOf(">", i + 3);
        if (end !== -1 && end - i > 3) {
          prefix = pattern.slice(i, end + 1);
          explanation = `start of named group "${pattern.slice(i + 3, end)}"`;
        }
      }
      if (prefix === "(" || pattern.startsWith("(?<", i)) {
        if (prefix === "(" || /^\(\?<[A-Za-z_][A-Za-z0-9_]*>$/.test(prefix)) groups++;
      }
      stack.push({ index: i, textStart: i + prefix.length });
      push(i, prefix, "group-open", explanation);
      i += prefix.length;
      continue;
    }
    if (ch === ")") {
      flushLiteral();
      if (stack.length === 0) {
        return { ok: false, message: "Unmatched closing parenthesis.", index: i };
      }
      const open = stack.pop();
      push(i, ")", "group-close", "end of group");
      i++;
      let k = i;
      if (pattern[k] === "*" || pattern[k] === "+" || pattern[k] === "?") k++;
      else if (pattern[k] === "{") {
        const end = pattern.indexOf("}", k);
        if (end !== -1) k = end + 1;
      }
      if (k > i && open) {
        const inner = pattern.slice(open.textStart, i - 1);
        if (/[*+]|\{\d/.test(inner)) {
          addWarning("Nested quantifiers can cause catastrophic backtracking.");
        } else if (inner.includes("|")) {
          addWarning("An alternation inside a repeated group can backtrack heavily.");
        }
      }
      continue;
    }
    if (ch === "|") {
      flushLiteral();
      push(i, "|", "alternation", "either the expression on the left or the right");
      i++;
      continue;
    }
    if (ch === "*" || ch === "+" || ch === "?") {
      flushLiteral();
      const prev = tokens.length > 0 ? tokens[tokens.length - 1] : undefined;
      if (!prev || prev.kind === "group-open" || prev.kind === "alternation" || prev.kind === "quantifier") {
        return { ok: false, message: "Quantifier has nothing to repeat.", index: i };
      }
      const start = i;
      let text = ch;
      let explanation =
        ch === "*"
          ? "zero or more of the previous element"
          : ch === "+"
            ? "one or more of the previous element"
            : "zero or one of the previous element";
      i++;
      if (pattern[i] === "?") {
        text += "?";
        explanation += " (lazy)";
        i++;
      }
      push(start, text, "quantifier", explanation);
      quantifiers++;
      continue;
    }
    if (ch === "{") {
      const m = /^\{\d+(?:,\d*)?\}/.exec(pattern.slice(i));
      if (!m) {
        if (!literalText) literalStart = i;
        literalText += ch;
        i++;
        continue;
      }
      flushLiteral();
      const prev = tokens.length > 0 ? tokens[tokens.length - 1] : undefined;
      if (!prev || prev.kind === "group-open" || prev.kind === "alternation" || prev.kind === "quantifier") {
        return { ok: false, message: "Quantifier has nothing to repeat.", index: i };
      }
      const start = i;
      let text = m[0];
      let explanation = `repeat the previous element with ${text}`;
      i += text.length;
      if (pattern[i] === "?") {
        text += "?";
        explanation += " (lazy)";
        i++;
      }
      push(start, text, "quantifier", explanation);
      quantifiers++;
      continue;
    }
    if (ch === "^") {
      flushLiteral();
      push(i, "^", "anchor", "Start of text");
      i++;
      continue;
    }
    if (ch === "$") {
      flushLiteral();
      push(i, "$", "anchor", "End of text");
      i++;
      continue;
    }
    if (ch === ".") {
      flushLiteral();
      push(i, ".", "dot", "any character");
      i++;
      continue;
    }
    if (!literalText) literalStart = i;
    literalText += ch;
    i++;
  }
  flushLiteral();
  if (stack.length > 0) {
    return { ok: false, message: "Unclosed group.", index: stack[0].index };
  }
  const dotStars = pattern.match(/\.\*|\.\+/g) ?? [];
  if (dotStars.length >= 2) {
    addWarning("Repeated wildcard quantifiers can backtrack heavily.");
  }
  const topLevel: string[] = [];
  let depth = 0;
  for (const t of tokens) {
    if (t.kind === "group-open") {
      if (depth === 0) topLevel.push("a group");
      depth++;
      continue;
    }
    if (t.kind === "group-close") {
      depth--;
      continue;
    }
    if (depth === 0) {
      topLevel.push(t.kind === "literal" ? `the text "${t.text}"` : t.explanation);
    }
  }
  const summary = topLevel.length > 0 ? `Matches: ${topLevel.join(", ")}.` : "Matches an empty position.";
  return {
    ok: true,
    tokens,
    summary,
    warnings,
    flagsExplained,
    stats: { tokens: tokens.length, groups, charClasses, quantifiers, length: pattern.length },
  };
}