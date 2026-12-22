import { Resolver } from "node:dns/promises";
import { isRecordType, normalizeHostname, type RecordType } from "../engine/validate";

/**
 * Plain DNS lookup through the server's own resolver (node:dns). No
 * third-party API. Answers reflect what this server's resolver returns,
 * not the caller's network.
 */

const TIMEOUT_MS = 4_000;

async function query(resolver: Resolver, name: string, type: RecordType): Promise<unknown[]> {
  switch (type) {
    case "A":
      return resolver.resolve4(name);
    case "AAAA":
      return resolver.resolve6(name);
    case "MX":
      return resolver.resolveMx(name);
    case "NS":
      return resolver.resolveNs(name);
    case "TXT":
      // TXT records arrive as arrays of 255-char chunks; join them back together.
      return (await resolver.resolveTxt(name)).map((chunks) => chunks.join(""));
    case "CNAME":
      return resolver.resolveCname(name);
    case "SOA":
      return [await resolver.resolveSoa(name)];
    case "CAA":
      return resolver.resolveCaa(name);
  }
}

export async function dnsLookupHandler(req: Request): Promise<Response> {
  if (req.method !== "POST") {
    return Response.json({ error: "POST only" }, { status: 405 });
  }
  let body: { name?: unknown; type?: unknown } | null = null;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const name = normalizeHostname(typeof body?.name === "string" ? body.name : "");
  if (!name) {
    return Response.json({ error: "Enter a valid hostname, e.g. example.com." }, { status: 400 });
  }
  const type = typeof body?.type === "string" ? body.type.trim().toUpperCase() : "";
  if (!isRecordType(type)) {
    return Response.json({ error: "Unsupported record type." }, { status: 400 });
  }

  const started = performance.now();
  const elapsed = () => Math.round(performance.now() - started);
  const resolver = new Resolver({ timeout: TIMEOUT_MS, tries: 2 });
  try {
    const answers = await query(resolver, name, type);
    return Response.json({ name, type, status: "ok", answers, ms: elapsed() });
  } catch (error) {
    const code = (error as { code?: string }).code ?? "";
    if (code === "ENODATA") {
      return Response.json({ name, type, status: "nodata", answers: [], ms: elapsed() });
    }
    if (code === "ENOTFOUND") {
      return Response.json({ name, type, status: "nxdomain", answers: [], ms: elapsed() });
    }
    if (code === "ETIMEOUT" || code === "ECONNREFUSED") {
      return Response.json({ error: "The DNS server did not answer in time. Try again." }, { status: 504 });
    }
    return Response.json({ error: `Lookup failed (${code || "network error"}).` }, { status: 502 });
  }
}
