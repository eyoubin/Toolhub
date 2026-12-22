import { Resolver } from "node:dns";
import {
  DNSBLS,
  SPAMHAUS_CANARY,
  classifyCodes,
  reverseForZone,
  type Dnsbl,
} from "../engine/dnsbl";
import { summarizeListStatuses } from "../engine/score";
import { parseCidr } from "../../ip-range-lookup/engine/ip";
import { fetchSenderScore, type SenderScoreData } from "./score";

/**
 * Sender reputation report: DNS blocklists (via the system resolver),
 * rDNS and RIPEstat ASN/geo for a single IPv4 address. The official
 * Sender Score number is only on senderscore.org (linked in the UI) —
 * their report endpoint is session-protected, so we provide the
 * reliable DNS-based essentials instead of scraping it.
 *
 * Spamhaus refuses DNS queries from public/unauthorized resolvers and
 * answers 127.255.255.x — a rejection code, NOT a listing. Before
 * trusting a ZEN answer we run their documented canary query
 * (2.0.0.127 → 127.0.0.2); if the canary fails the row is reported as
 * "blocked" with a link to the official lookup instead of a false
 * listed/clean verdict. Setting SPAMHAUS_DQS_KEY in .env.local switches
 * to the authorized Data Query Service zone and makes ZEN verifiable.
 */

const LIST_TIMEOUT_MS = 4000;
const RIPESTAT_TIMEOUT_MS = 15_000;

export interface ListResult {
  name: string;
  listed: boolean;
  codes: string[];
  meaning: string;
  status: "listed" | "clean" | "blocked" | "error";
  officialUrl?: string;
}

export interface ReputationReport {
  ip: string;
  rdns: string[];
  asn: number | null;
  holder: string;
  country: string;
  lists: ListResult[];
  listedCount: number;
  conclusiveCount: number;
  inconclusiveCount: number;
  verdict: "listed" | "clean" | "inconclusive";
  officialUrl: string;
  score: SenderScoreData;
  ms: number;
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const DQS_KEY = (process.env.SPAMHAUS_DQS_KEY ?? "").trim().replace(/\.$/, "");
const SPAMHAUS_ZONE = DQS_KEY
  ? `${DQS_KEY}.zen.dqs.spamhaus.org`
  : "zen.spamhaus.org";

function queryZone(query: string): Promise<string[]> {
  const resolver = new Resolver({ timeout: 3, tries: 1 });
  return Promise.race([
    new Promise<string[]>((resolve, reject) => {
      resolver.resolve4(query, (err, addresses) => {
        if (err) reject(err);
        else resolve(addresses);
      });
    }),
    new Promise<string[]>((_, reject) =>
      setTimeout(() => reject(new Error("timeout")), LIST_TIMEOUT_MS),
    ),
  ]);
}

function blockedResult(dnsbl: Dnsbl, ip: string, codes: string[], meaning: string): ListResult {
  return {
    name: dnsbl.name,
    listed: false,
    codes,
    meaning,
    status: "blocked",
    officialUrl: dnsbl.checkUrl?.(ip),
  };
}

/** Spamhaus ZEN: canary first, then the real query against the
 * authorized (DQS) or public zone. */
async function checkSpamhaus(ip: string, dnsbl: Dnsbl): Promise<ListResult> {
  try {
    const canary = await queryZone(`${SPAMHAUS_CANARY}.${SPAMHAUS_ZONE}`);
    if (!canary.some((c) => c === "127.0.0.2")) {
      return blockedResult(
        dnsbl,
        ip,
        canary,
        "Spamhaus refused DNS queries from this server's resolver (public resolvers are blocked) — not a listing; use the official check",
      );
    }
  } catch {
    return blockedResult(
      dnsbl,
      ip,
      [],
      "Spamhaus unreachable via DNS from this server — cannot verify; use the official check",
    );
  }
  return checkList(ip, dnsbl, SPAMHAUS_ZONE);
}

async function checkList(ip: string, dnsbl: Dnsbl, zoneOverride?: string): Promise<ListResult> {
  const zone = zoneOverride ?? dnsbl.zone;
  const query = reverseForZone(ip, zone);
  if (!query) {
    return { name: dnsbl.name, listed: false, codes: [], meaning: "", status: "error" };
  }
  try {
    const codes = await queryZone(query);
    const verdict = classifyCodes(zone, codes);
    if (verdict.blocked) {
      return blockedResult(dnsbl, ip, codes, verdict.meaning);
    }
    return {
      name: dnsbl.name,
      listed: verdict.listed,
      codes: verdict.listed ? codes : [],
      meaning: verdict.meaning,
      status: verdict.listed ? "listed" : "clean",
    };
  } catch (error) {
    const code =
      error instanceof Error && "code" in error
        ? String((error as { code?: string }).code)
        : "";
    if (code === "ENOTFOUND" || code === "ENODATA") {
      return { name: dnsbl.name, listed: false, codes: [], meaning: "", status: "clean" };
    }
    return { name: dnsbl.name, listed: false, codes: [], meaning: "", status: "error" };
  }
}

async function ripestat(dataCall: string, resource: string): Promise<unknown> {
  const url =
    `https://stat.ripe.net/data/${dataCall}/data.json` +
    `?resource=${encodeURIComponent(resource)}&sourceapp=toolhub`;
  let lastError: Error = new Error("lookup failed");
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": "ToolHub/1.0" },
        signal: AbortSignal.timeout(RIPESTAT_TIMEOUT_MS),
      });
      if (res.status === 429 || res.status >= 500) {
        lastError = new Error(`RIPEstat returned ${res.status}`);
        await delay(800 * Math.pow(2, attempt));
        continue;
      }
      if (!res.ok) throw new Error(`RIPEstat returned ${res.status}`);
      return await res.json();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      if (/timeout|network|fetch failed/i.test(lastError.message)) {
        await delay(800 * Math.pow(2, attempt));
        continue;
      }
      throw lastError;
    }
  }
  throw lastError;
}

async function networkInfo(ip: string): Promise<{
  asn: number | null;
  holder: string;
  country: string;
}> {
  const info: { asn: number | null; holder: string; country: string } = {
    asn: null,
    holder: "",
    country: "",
  };
  try {
    const overview = (await ripestat("prefix-overview", ip)) as {
      data?: { asns?: { asn: number; holder: string }[] };
    };
    const asnEntry = overview.data?.asns?.[0];
    if (asnEntry) {
      info.asn = asnEntry.asn;
      info.holder = asnEntry.holder ?? "";
    }
  } catch {
    // optional
  }
  try {
    const whois = (await ripestat("whois", ip)) as {
      data?: { records?: { key?: string; value?: string }[][] };
    };
    for (const group of whois.data?.records ?? []) {
      for (const record of group) {
        if (record.key?.toLowerCase() === "country" && record.value) {
          info.country = record.value.toLowerCase();
          break;
        }
      }
      if (info.country) break;
    }
  } catch {
    // optional
  }
  return info;
}

export async function senderScoreHandler(req: Request): Promise<Response> {
  if (req.method !== "POST") {
    return Response.json({ error: "POST only" }, { status: 405 });
  }
  let body: { ip?: string } | null = null;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const parsed = parseCidr(typeof body?.ip === "string" ? body.ip : "");
  if (!parsed || parsed.prefix !== 32) {
    return Response.json(
      { error: "Provide a single IPv4 address (e.g. 103.102.135.250)" },
      { status: 400 },
    );
  }
  const ip = parsed.first;

  const started = performance.now();
  const [lists, rdns, net, score] = await Promise.all([
    Promise.all(
      DNSBLS.map((dnsbl) =>
        dnsbl.zone === "zen.spamhaus.org" ? checkSpamhaus(ip, dnsbl) : checkList(ip, dnsbl),
      ),
    ),
    (async () => {
      try {
        return await dnsReverse(ip);
      } catch {
        return [] as string[];
      }
    })(),
    networkInfo(ip),
    fetchSenderScore(ip),
  ]);

  const summary = summarizeListStatuses(lists.map((list) => list.status));
  return Response.json({
    ip,
    rdns,
    asn: net.asn,
    holder: net.holder,
    country: net.country,
    lists,
    ...summary,
    officialUrl: `https://senderscore.org/assess/get-your-score/report/?lookup=${ip}&authenticated=true`,
    score,
    ms: Math.round(performance.now() - started),
  });
}

import { promises as dnsPromises } from "node:dns";

function dnsReverse(ip: string): Promise<string[]> {
  return Promise.race([
    dnsPromises.reverse(ip),
    new Promise<string[]>((_, reject) =>
      setTimeout(() => reject(new Error("timeout")), 4000),
    ),
  ]);
}
