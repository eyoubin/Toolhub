/**
 * Google's translation endpoint trims the query, so leading/trailing
 * whitespace of a text node ("en ", " stipend") would vanish and adjacent
 * inline tags glue together in the output HTML. Capture the edges before
 * translating and re-attach them after.
 */
export interface EdgeSplit {
  lead: string;
  core: string;
  tail: string;
}

const EDGE_SPLIT = /^(\s*)([\s\S]*?)(\s*)$/;

export function splitEdgeWhitespace(text: string): EdgeSplit {
  const match = text.match(EDGE_SPLIT);
  if (!match) return { lead: "", core: text, tail: "" };
  return {
    lead: match[1] ?? "",
    core: match[2] ?? "",
    tail: match[3] ?? "",
  };
}

/** Re-attach the captured edges to a translated core. */
export function joinEdgeWhitespace(
  edges: { lead: string; tail: string },
  translatedCore: string,
): string {
  return edges.lead + translatedCore + edges.tail;
}
