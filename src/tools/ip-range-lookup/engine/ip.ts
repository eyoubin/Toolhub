/** IPv4 parsing, CIDR splitting and CSV export for the IP Range Lookup tool. */

export const CHUNK_PREFIXES: readonly number[] = Array.from(
  { length: 17 },
  (_, index) => index + 16,
);
export const DEFAULT_CHUNK_PREFIX = 24;
export const MAX_PUBLIC_CHUNKS = 256;

export interface ParsedCidr {
  cidr: string;
  prefix: number;
  first: string;
  last: string;
  count: number;
}

export interface ParseResult {
  valid: ParsedCidr[];
  invalid: { raw: string; reason: string }[];
}

export function ipToNumber(ip: string): number | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  let n = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const value = Number(part);
    if (value > 255) return null;
    n = n * 256 + value;
  }
  return n >>> 0;
}

export function numberToIp(n: number): string {
  return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join(".");
}

export function parseCidr(raw: string): ParsedCidr | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.includes(":")) return null; // IPv6 unsupported (v1)
  const [ipPart, prefixPart] = trimmed.split("/");
  const ipNumber = ipToNumber(ipPart);
  if (ipNumber === null) return null;
  let prefix = 32;
  if (prefixPart !== undefined) {
    if (!/^\d{1,2}$/.test(prefixPart)) return null;
    prefix = Number(prefixPart);
    if (prefix > 32) return null;
  }
  // Normalize host bits to zero so blocks align.
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  const network = (ipNumber & mask) >>> 0;
  const size = 2 ** (32 - prefix);
  return {
    cidr: `${numberToIp(network)}/${prefix}`,
    prefix,
    first: numberToIp(network),
    last: numberToIp(network + size - 1),
    count: size,
  };
}

/** Standard longest-prefix expansion of an inclusive IP range. */
export function rangeToCidrs(startNumber: number, endNumber: number): string[] {
  const cidrs: string[] = [];
  let current = startNumber >>> 0;
  const end = endNumber >>> 0;
  while (current <= end) {
    // Grow the block while it stays aligned and inside the range.
    let size = 32;
    while (size > 0) {
      const blockSize = 2 ** (32 - size);
      const aligned = (current & (blockSize - 1)) === 0;
      if (aligned && current + blockSize - 1 <= end) {
        size -= 1; // try bigger
      } else {
        break;
      }
    }
    // size is now one step too big — step back to the largest valid block.
    // (size 0 = the whole space, which only the full range can reach.)
    if (size > 0) size += 1;
    cidrs.push(`${numberToIp(current)}/${size}`);
    current = current + 2 ** (32 - size);
  }
  return cidrs;
}

export function parseInput(text: string): ParseResult {
  const valid: ParsedCidr[] = [];
  const invalid: { raw: string; reason: string }[] = [];
  const seen = new Set<string>();

  const tokens = text
    .replace(
      /(\d{1,3}(?:\.\d{1,3}){3})\s*-\s*(\d{1,3}(?:\.\d{1,3}){3})/g,
      "$1-$2",
    )
    .split(/[\s,;]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  for (const token of tokens) {
    const rangeMatch = /^(\d{1,3}(?:\.\d{1,3}){3})-(\d{1,3}(?:\.\d{1,3}){3})$/.exec(token);
    if (rangeMatch) {
      const start = ipToNumber(rangeMatch[1]);
      const end = ipToNumber(rangeMatch[2]);
      if (start === null || end === null || start > end) {
        invalid.push({ raw: token, reason: "invalid range" });
        continue;
      }
      if (end - start > 65535) {
        invalid.push({ raw: token, reason: "range too large (max 65,536 addresses)" });
        continue;
      }
      for (const cidr of rangeToCidrs(start, end)) {
        const parsed = parseCidr(cidr);
        if (parsed && !seen.has(parsed.cidr)) {
          seen.add(parsed.cidr);
          valid.push(parsed);
        }
      }
      continue;
    }

    const parsed = parseCidr(token);
    if (!parsed) {
      invalid.push({
        raw: token,
        reason: token.includes(":") ? "IPv6 not supported yet" : "invalid IPv4/CIDR",
      });
      continue;
    }
    if (!seen.has(parsed.cidr)) {
      seen.add(parsed.cidr);
      valid.push(parsed);
    }
  }
  return { valid, invalid };
}

export interface SplitResult {
  chunks: string[];
  theoreticalTotal: number;
  selected: number;
  omitted: number;
  truncated: boolean;
}

/** Split CIDRs into equal sub-blocks of targetPrefix (e.g. /24), capped. */
export function splitIntoChunks(
  cidrs: ParsedCidr[],
  targetPrefix: number,
  maxChunks: number,
): SplitResult {
  if (!CHUNK_PREFIXES.includes(targetPrefix)) {
    throw new RangeError("targetPrefix must be between 16 and 32");
  }

  const publicLimit = Math.min(
    MAX_PUBLIC_CHUNKS,
    Math.max(1, Math.floor(Number.isFinite(maxChunks) ? maxChunks : MAX_PUBLIC_CHUNKS)),
  );
  const step = 2 ** (32 - targetPrefix);
  const expandedRanges: { start: number; end: number }[] = [];
  const narrowerChunks: { cidr: string; start: number; end: number; index: number }[] = [];

  // Treat target-sized chunks as integer intervals. This makes totals cheap even
  // for /0 → /32, while still letting overlapping inputs collapse before capping.
  for (const cidr of cidrs) {
    const network = ipToNumber(cidr.first) as number;
    if (cidr.prefix <= targetPrefix) {
      const start = Math.floor(network / step);
      expandedRanges.push({
        start,
        end: start + 2 ** (targetPrefix - cidr.prefix) - 1,
      });
    } else {
      narrowerChunks.push({
        cidr: cidr.cidr,
        start: network,
        end: network + cidr.count - 1,
        index: Math.floor(network / step),
      });
    }
  }

  expandedRanges.sort((a, b) => a.start - b.start || a.end - b.end);
  const mergedRanges: { start: number; end: number }[] = [];
  for (const range of expandedRanges) {
    const previous = mergedRanges.at(-1);
    if (previous && range.start <= previous.end + 1) {
      previous.end = Math.max(previous.end, range.end);
    } else {
      mergedRanges.push({ ...range });
    }
  }

  narrowerChunks.sort((a, b) => a.start - b.start || b.end - a.end);
  const uniqueNarrower: typeof narrowerChunks = [];
  let coveredThrough = -1;
  let rangeIndex = 0;
  for (const chunk of narrowerChunks) {
    if (chunk.end <= coveredThrough) continue;
    coveredThrough = Math.max(coveredThrough, chunk.end);

    while (mergedRanges[rangeIndex] && mergedRanges[rangeIndex].end < chunk.index) {
      rangeIndex += 1;
    }
    const coveringRange = mergedRanges[rangeIndex];
    if (
      coveringRange &&
      coveringRange.start <= chunk.index &&
      chunk.index <= coveringRange.end
    ) {
      continue;
    }
    uniqueNarrower.push(chunk);
  }

  const theoreticalTotal =
    mergedRanges.reduce((total, range) => total + range.end - range.start + 1, 0) +
    uniqueNarrower.length;
  const segments: (
    | { kind: "range"; start: number; end: number }
    | { kind: "chunk"; start: number; cidr: string }
  )[] = [
    ...mergedRanges.map((range) => ({
      kind: "range" as const,
      start: range.start * step,
      end: range.end,
    })),
    ...uniqueNarrower.map((chunk) => ({
      kind: "chunk" as const,
      start: chunk.start,
      cidr: chunk.cidr,
    })),
  ];
  segments.sort((a, b) => a.start - b.start);

  const chunks: string[] = [];
  for (const segment of segments) {
    if (chunks.length >= publicLimit) break;
    if (segment.kind === "chunk") {
      chunks.push(segment.cidr);
      continue;
    }
    let index = segment.start / step;
    while (index <= segment.end && chunks.length < publicLimit) {
      chunks.push(`${numberToIp(index * step)}/${targetPrefix}`);
      index += 1;
    }
  }

  const selected = chunks.length;
  const omitted = theoreticalTotal - selected;
  return {
    chunks,
    theoreticalTotal,
    selected,
    omitted,
    truncated: omitted > 0,
  };
}

export interface LookupRow {
  prefix: string;
  asn: number | null;
  holder: string;
  country: string;
  announced: boolean;
  website?: string;
  error?: string;
}

export function toCsv(rows: LookupRow[]): string {
  const head = "prefix,country,asn,holder,website,announced";
  const body = rows
    .map((row) =>
      [
        row.prefix,
        row.country,
        row.asn === null ? "" : `AS${row.asn}`,
        `"${row.holder.replace(/"/g, '""')}"`,
        `"${(row.website ?? "").replace(/"/g, '""')}"`,
        row.announced ? "yes" : "no",
      ].join(","),
    )
    .join("\n");
  return `${head}\n${body}`;
}

const REGION_NAMES = (() => {
  try {
    return new Intl.DisplayNames(["en"], { type: "region" });
  } catch {
    return null;
  }
})();

export function countryName(code: string): string {
  if (!code || code.length !== 2) return code;
  return REGION_NAMES?.of(code.toUpperCase()) ?? code.toUpperCase();
}
