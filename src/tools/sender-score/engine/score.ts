/**
 * Summarizes blocklist outcomes without treating failed/refused lookups as
 * clean. A real listing always wins; otherwise any non-conclusive row makes
 * the aggregate verdict inconclusive.
 */
export function summarizeListStatuses(
  statuses: ReadonlyArray<"listed" | "clean" | "blocked" | "error">,
): {
  listedCount: number;
  conclusiveCount: number;
  inconclusiveCount: number;
  verdict: "listed" | "clean" | "inconclusive";
} {
  const listedCount = statuses.filter((status) => status === "listed").length;
  const conclusiveCount = statuses.filter(
    (status) => status === "listed" || status === "clean",
  ).length;
  const inconclusiveCount = statuses.length - conclusiveCount;
  return {
    listedCount,
    conclusiveCount,
    inconclusiveCount,
    verdict:
      listedCount > 0
        ? "listed"
        : inconclusiveCount > 0
          ? "inconclusive"
          : "clean",
  };
}

/** Parsing of the official senderscore.org report page (server-rendered). */
export interface ParsedScore {
  /** 0–100 when Return Path's network has data for the IP. */
  score: number | null;
  /** Verdict word from the page, e.g. "GOOD" or "INSUFFICIENT DATA". */
  label: string | null;
}

const DASH = "\u2013";

function decodeFragment(fragment: string): string {
  return fragment
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#8211;|&ndash;/gi, DASH)
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Extract the score from the report page. The page renders either a
 * number ("94") with a verdict word ("GOOD"), or a dash placeholder with
 * "INSUFFICIENT DATA" when the IP is not in Return Path's network.
 * Anything unexpected (layout change, challenge page) parses to nulls —
 * callers must treat that as "unavailable", never as a real value.
 */
export function parseSenderScoreHtml(html: string): ParsedScore {
  const numMatch = html.match(/ss-score__num[^>]*>([\s\S]*?)<\/div>/);
  const wordMatch = html.match(/ss-score__word[^>]*>([\s\S]*?)<\/div>/);
  const rawNum = numMatch ? decodeFragment(numMatch[1] ?? "") : "";
  const rawWord = wordMatch ? decodeFragment(wordMatch[1] ?? "") : "";
  const parsed = Number.parseInt(rawNum, 10);
  const score =
    Number.isInteger(parsed) && parsed >= 0 && parsed <= 100 ? parsed : null;
  const label = rawWord.length > 0 && rawWord !== DASH ? rawWord : null;
  return { score, label };
}
