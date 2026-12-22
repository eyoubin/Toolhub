export interface FindReplaceOptions {
  find: string;
  replace: string;
  caseSensitive: boolean;
}

export interface FindReplaceResult {
  output: string;
  matches: number;
  /** Character index of the first match, or -1. */
  firstIndex: number;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function countMatches(
  text: string,
  options: FindReplaceOptions,
): number {
  if (!options.find) return 0;
  const re = new RegExp(escapeRegExp(options.find), options.caseSensitive ? "g" : "gi");
  let count = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    count += 1;
    if (match[0].length === 0) re.lastIndex += 1;
  }
  return count;
}

export function findAndReplace(
  text: string,
  options: FindReplaceOptions,
  /** "all" replaces every match; "one" only the first. */
  scope: "all" | "one" = "all",
): FindReplaceResult {
  if (!options.find) {
    return { output: text, matches: 0, firstIndex: -1 };
  }
  const flags = options.caseSensitive ? "g" : "gi";
  const re = new RegExp(escapeRegExp(options.find), flags);
  const all = text.match(re) ?? [];
  const matches = scope === "all" ? all.length : Math.min(1, all.length);
  if (matches === 0) {
    return { output: text, matches: 0, firstIndex: -1 };
  }
  const firstIndex = text.search(re);
  // scope "one" must replace exactly once — a global regex would replace all.
  const replacementRe = new RegExp(
    escapeRegExp(options.find),
    scope === "all" ? flags : flags.replace("g", ""),
  );
  const output = text.replace(replacementRe, () => options.replace);
  return { output, matches, firstIndex };
}
