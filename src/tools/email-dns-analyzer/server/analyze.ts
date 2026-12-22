import { Resolver } from "node:dns";
import {
  DKIM_SELECTORS,
  isProbablyDkimKey,
  parseDmarc,
  parseSpf,
  type DmarcParse,
  type SpfParse,
} from "../engine/records";

/**
 * DNS-backed email authentication report: SPF (with include-chain lookup
 * counting), DKIM (common-selector scan), DMARC and MX for one domain.
 * No third-party API — plain resolver queries.
 */

const MAX_INCLUDE_DEPTH = 12;

export interface DkimHit {
  selector: string;
  record: string;
}

export interface DnsReport {
  domain: string;
  spf: SpfParse | null;
  spfRecords: string[];
  dmarc: DmarcParse | null;
  dmarcRecords: string[];
  dkim: DkimHit[];
  mx: { priority: number; host: string }[];
  errors: string[];
  ms: number;
}

function newResolver(): Resolver {
  return new Resolver({ timeout: 3, tries: 1 });
}

function resolveTxt(resolver: Resolver, name: string): Promise<string[]> {
  return new Promise((resolve, reject) => {
    resolver.resolveTxt(name, (err, chunks) => {
      if (err) reject(err);
      // TXT records arrive as arrays of 255-char chunks — join them.
      else resolve(chunks.map((parts) => parts.join("")));
    });
  });
}

function resolveMx(resolver: Resolver, domain: string): Promise<{ priority: number; host: string }[]> {
  return new Promise((resolve, reject) => {
    resolver.resolveMx(domain, (err, records) => {
      if (err) reject(err);
      else {
        resolve(
          (records ?? [])
            .map((r) => ({ priority: r.priority, host: r.exchange.toLowerCase() }))
            .sort((a, b) => a.priority - b.priority),
        );
      }
    });
  });
}

/** Walk an SPF record's include/redirect tree, counting DNS lookups. */
async function walkSpf(
  resolver: Resolver,
  record: string,
  depth: number,
  chain: string[],
): Promise<{ parse: SpfParse; chain: string[] }> {
  const parse = parseSpf(record);
  const nextChain = [...chain, record];
  if (depth > MAX_INCLUDE_DEPTH) {
    parse.warnings.push(`Include chain deeper than ${MAX_INCLUDE_DEPTH} levels — stopped walking.`);
    return { parse, chain: nextChain };
  }
  for (const mechanism of parse.mechanisms) {
    if (mechanism.type !== "include" || !mechanism.value) continue;
    try {
      const txts = await resolveTxt(resolver, mechanism.value);
      const inner = txts.find((t) => t.trim().toLowerCase().startsWith("v=spf1"));
      if (!inner) {
        parse.warnings.push(`include:${mechanism.value} has no SPF record — that include contributes nothing (or is broken).`);
        continue;
      }
      const innerResult = await walkSpf(resolver, inner, depth + 1, nextChain);
      parse.lookupCount += innerResult.parse.lookupCount;
      nextChain.push(...innerResult.chain.filter((r) => !nextChain.includes(r)));
      if (innerResult.parse.allPolicy === "+all") {
        parse.warnings.push(`include:${mechanism.value} ends in +all — it passes everyone!`);
      }
    } catch (error) {
      const code = (error as { code?: string }).code ?? "";
      if (code !== "ENOTFOUND" && code !== "ENODATA") {
        parse.warnings.push(`include:${mechanism.value} lookup failed (${code || "network error"}).`);
      }
    }
  }
  return { parse, chain: nextChain };
}

export async function emailDnsHandler(req: Request): Promise<Response> {
  if (req.method !== "POST") {
    return Response.json({ error: "POST only" }, { status: 405 });
  }
  let body: { domain?: string } | null = null;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const domain = (typeof body?.domain === "string" ? body.domain : "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "");
  if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(domain)) {
    return Response.json(
      { error: "Enter a valid domain, e.g. example.com (no mail:, no path)." },
      { status: 400 },
    );
  }

  const started = performance.now();
  const resolver = newResolver();
  const errors: string[] = [];

  const [spfTxts, dmarcTxts, mx, ...dkimResults] = await Promise.all([
    resolveTxt(resolver, domain).catch((error) => {
      errors.push(`TXT lookup failed: ${(error as { code?: string }).code ?? "error"}`);
      return [] as string[];
    }),
    resolveTxt(resolver, `_dmarc.${domain}`).catch(() => [] as string[]),
    resolveMx(resolver, domain).catch(() => [] as { priority: number; host: string }[]),
    ...DKIM_SELECTORS.map((selector) =>
      resolveTxt(resolver, `${selector}._domainkey.${domain}`)
        .then((txts) => {
          const record = txts.join("");
          return isProbablyDkimKey(record) ? { selector, record } : null;
        })
        .catch(() => null),
    ),
  ]);

  const spfRecords = spfTxts.filter((t) => t.trim().toLowerCase().startsWith("v=spf1"));
  let spf: SpfParse | null = null;
  if (spfRecords.length === 1) {
    spf = (await walkSpf(resolver, spfRecords[0] as string, 0, [])).parse;
  } else if (spfRecords.length > 1) {
    errors.push(
      `Found ${spfRecords.length} SPF records — RFC 7208 allows exactly one. Receiving servers treat this as permerror; merge them into a single record.`,
    );
  }

  const dmarcRecords = dmarcTxts.filter((t) => t.trim().toLowerCase().startsWith("v=dmarc1"));
  const dmarc = dmarcRecords.length >= 1 ? parseDmarc(dmarcRecords[0] as string) : null;
  if (dmarcRecords.length > 1) {
    errors.push(`Found ${dmarcRecords.length} DMARC records — only one is allowed.`);
  }

  const dkim = dkimResults.filter((hit): hit is DkimHit => hit !== null);

  return Response.json({
    domain,
    spf,
    spfRecords,
    dmarc,
    dmarcRecords,
    dkim,
    mx,
    errors,
    ms: Math.round(performance.now() - started),
  } satisfies DnsReport);
}
