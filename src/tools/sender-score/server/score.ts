import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { parseSenderScoreHtml, type ParsedScore } from "../engine/score";

/**
 * Fetches the official Sender Score from senderscore.org by automating a local
 * browser against a third-party site. This is best-effort scraping: it can be
 * blocked or break when the site's markup changes, so every failure remains
 * explicitly unavailable/inconclusive rather than becoming a guessed score.
 * Their report page rejects common programmatic HTTP clients; Chrome or Edge
 * headless (--dump-dom) is used when locally available.
 *
 * The report URL is fixed and the only variable is a validated IPv4 address
 * supplied by the caller; this function never navigates to an arbitrary URL.
 * Results are cached 24h (scores update daily); failures are cached 5 minutes
 * so a broken environment doesn't spawn browsers on every click.
 */

const SCORE_TTL_MS = 24 * 60 * 60 * 1000;
const FAILURE_TTL_MS = 5 * 60 * 1000;
const BROWSER_TIMEOUT_MS = 25_000;

const BROWSER_CANDIDATES = [
  process.env.SENDERS_SCORE_BROWSER ?? "",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
].filter((p) => p.length > 0);

export interface SenderScoreData extends ParsedScore {
  /** Human note about where the value came from, shown in the UI. */
  note: string;
}

let cachedBrowserPath: string | null | undefined;

function findBrowser(): string | null {
  if (cachedBrowserPath !== undefined) return cachedBrowserPath;
  cachedBrowserPath =
    BROWSER_CANDIDATES.find((p) => p.length > 0 && existsSync(p)) ?? null;
  return cachedBrowserPath;
}

interface CacheEntry {
  data: SenderScoreData;
  expires: number;
}

const cache = new Map<string, CacheEntry>();
const inflight = new Map<string, Promise<SenderScoreData>>();

function cachedValue(ip: string): SenderScoreData | null {
  const entry = cache.get(ip);
  if (entry && entry.expires > Date.now()) return entry.data;
  if (entry) cache.delete(ip);
  return null;
}

function dumpDom(browserPath: string, url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(
      browserPath,
      [
        "--headless=new",
        "--disable-gpu",
        "--no-first-run",
        "--no-default-browser-check",
        "--disable-extensions",
        "--mute-audio",
        "--window-size=1280,1024",
        "--virtual-time-budget=15000",
        "--dump-dom",
        url,
      ],
      { windowsHide: true, stdio: ["ignore", "pipe", "ignore"] },
    );
    let out = "";
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        child.kill();
        reject(new Error("browser timeout"));
      }
    }, BROWSER_TIMEOUT_MS);
    child.stdout.on("data", (chunk: Buffer) => {
      out += chunk.toString("utf8");
    });
    child.once("error", (err) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(err);
      }
    });
    child.once("close", (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (code === 0 && out.length > 1000) resolve(out);
      else reject(new Error(`browser exited with code ${code}`));
    });
  });
}

function reportUrl(ip: string): string {
  return `https://senderscore.org/assess/get-your-score/report/?lookup=${ip}&authenticated=true`;
}

async function fetchScore(ip: string): Promise<SenderScoreData> {
  const browserPath = findBrowser();
  if (!browserPath) {
    return {
      score: null,
      label: null,
      note: "no local Chrome or Edge found to fetch the official page — use the official report",
    };
  }
  try {
    const html = await dumpDom(browserPath, reportUrl(ip));
    const parsed = parseSenderScoreHtml(html);
    if (parsed.score === null && parsed.label === null) {
      return {
        score: null,
        label: null,
        note: "official page returned no readable score — use the official report",
      };
    }
    return {
      ...parsed,
      note: "live from senderscore.org",
    };
  } catch {
    return {
      score: null,
      label: null,
      note: "official page unreachable right now — use the official report",
    };
  }
}

export function fetchSenderScore(ip: string): Promise<SenderScoreData> {
  const cached = cachedValue(ip);
  if (cached) return Promise.resolve(cached);
  const running = inflight.get(ip);
  if (running) return running;
  const promise = fetchScore(ip)
    .then((data) => {
      // Only cache definitive answers; "unreachable" retries sooner.
      const failure = data.score === null && data.label === null;
      cache.set(ip, {
        data,
        expires: Date.now() + (failure ? FAILURE_TTL_MS : SCORE_TTL_MS),
      });
      return data;
    })
    .finally(() => {
      inflight.delete(ip);
    });
  inflight.set(ip, promise);
  return promise;
}
