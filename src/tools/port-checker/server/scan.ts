import net from "node:net";
import {
  isPublicIPv4,
  serviceName,
  type PortScanRow,
} from "../engine/ports";

/**
 * TCP connect scanner. Opens a raw socket to each ip:port pair and
 * classifies the result:
 *  - connect succeeded          → open
 *  - RST received (ECONNREFUSED)→ closed
 *  - no answer within timeout   → timeout (filtered / host down)
 *
 * The public-IP guard prevents scanning private or internal networks (SSRF).
 */

const MAX_COMBOS = 5000;
const CONCURRENCY = 60;
const RETRY_CONCURRENCY = 25;
const DEFAULT_TIMEOUT_MS = 3000;
const MAX_TIMEOUT_MS = 15_000;

export interface ScanResult {
  ip: string;
  port: number;
  status: "open" | "closed" | "timeout";
  service: string;
}

function checkPort(
  ip: string,
  port: number,
  timeoutMs: number,
): Promise<ScanResult["status"]> {
  return new Promise((resolve) => {
    if (!isPublicIPv4(ip)) {
      resolve("timeout");
      return;
    }
    const socket = new net.Socket();
    let settled = false;
    const done = (status: ScanResult["status"]) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(status);
    };
    socket.setTimeout(timeoutMs);
    socket.once("connect", () => done("open"));
    socket.once("timeout", () => done("timeout"));
    socket.once("error", (err: NodeJS.ErrnoException) => {
      done(err.code === "ECONNREFUSED" ? "closed" : "timeout");
    });
    try {
      socket.connect(port, ip);
    } catch {
      done("timeout");
    }
  });
}

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const workers = Array.from(
    { length: Math.min(limit, items.length) },
    async () => {
      while (next < items.length) {
        const index = next++;
        results[index] = await fn(items[index] as T);
      }
    },
  );
  await Promise.all(workers);
  return results;
}

export async function portScanHandler(req: Request): Promise<Response> {
  if (req.method !== "POST") {
    return Response.json({ error: "POST only" }, { status: 405 });
  }
  let body: {
    combos?: { ip?: unknown; port?: unknown }[];
    timeoutMs?: unknown;
  } | null = null;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const combos = body?.combos;
  if (!Array.isArray(combos) || combos.length === 0) {
    return Response.json({ error: "combos must be a non-empty array" }, { status: 400 });
  }
  if (combos.length > MAX_COMBOS) {
    return Response.json(
      { error: `Max ${MAX_COMBOS} ip:port combos per request` },
      { status: 413 },
    );
  }

  const parsed: { ip: string; port: number }[] = [];
  let skipped = 0;
  for (const combo of combos) {
    const ip = typeof combo?.ip === "string" ? combo.ip : "";
    const port = Number(combo?.port);
    if (!isPublicIPv4(ip)) {
      // Skip private/invalid targets (never scan internal networks) —
      // report the skip so the client can show it, without failing the batch.
      skipped += 1;
      continue;
    }
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      return Response.json({ error: `Invalid port: ${port}` }, { status: 400 });
    }
    parsed.push({ ip, port });
  }
  if (parsed.length === 0) {
    return Response.json(
      {
        error:
          skipped > 0
            ? `All ${skipped} targets were private or invalid — nothing scanned (internal networks are refused).`
            : "No valid scan targets.",
      },
      { status: 400 },
    );
  }

  const timeoutMs = Math.min(
    Math.max(Number(body?.timeoutMs) || DEFAULT_TIMEOUT_MS, 500),
    MAX_TIMEOUT_MS,
  );

  const started = performance.now();

  // Pass 1: full-speed sweep.
  const pass1 = await mapWithConcurrency(parsed, CONCURRENCY, async (target) => {
    const status = await checkPort(target.ip, target.port, timeoutMs);
    return {
      ip: target.ip,
      port: target.port,
      status,
      service: serviceName(target.port),
    } satisfies PortScanRow;
  });

  // Pass 2: re-check "timeout" results with a longer window and lower
  // concurrency — a dropped SYN once doesn't mean the port is filtered.
  const timeouts = pass1.filter((r) => r.status === "timeout");
  if (timeouts.length > 0) {
    const retryTimeout = Math.min(timeoutMs * 2, MAX_TIMEOUT_MS);
    const rechecked = await mapWithConcurrency(timeouts, RETRY_CONCURRENCY, async (target) => {
      const status = await checkPort(target.ip, target.port, retryTimeout);
      return {
        ip: target.ip,
        port: target.port,
        status,
        service: target.service,
      } satisfies PortScanRow;
    });
    const byKey = new Map(rechecked.map((r) => [`${r.ip}:${r.port}`, r]));
    for (let i = 0; i < pass1.length; i++) {
      const row = pass1[i] as PortScanRow;
      if (row.status !== "timeout") continue;
      const better = byKey.get(`${row.ip}:${row.port}`);
      if (better && better.status !== "timeout") pass1[i] = better;
    }
  }

  const scanned = pass1;

  return Response.json({
    results: scanned,
    skipped,
    ms: Math.round(performance.now() - started),
  });
}
