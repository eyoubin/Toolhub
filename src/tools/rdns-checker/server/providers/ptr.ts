import { Resolver } from "node:dns";

/**
 * Engine A — Reverse DNS (PTR). Supports IPv4 and IPv6 via the system
 * resolver (Node expands IPv6 nibbles internally). The resolver is
 * injectable so tests can stub DNS.
 */

export interface PtrResult {
  ptrs: string[];
  status: "ok" | "none" | "error";
  ms: number;
}

export type ResolveFn = (ip: string) => Promise<string[]>;

export function systemResolve(): ResolveFn {
  const resolver = new Resolver({ timeout: 3000, tries: 2 });
  return (ip: string) =>
    new Promise<string[]>((resolve, reject) => {
      resolver.reverse(ip, (err, hostnames) => {
        if (err) reject(err);
        else resolve(hostnames ?? []);
      });
    });
}

export function ptrTimeout(ms: number): Promise<never> {
  return new Promise((_, reject) =>
    setTimeout(() => reject(new Error("timeout")), ms),
  );
}

/** Reverse DNS name for v4 (in-addr.arpa) or v6 (nibbles, ip6.arpa). */
export function reverseName(ip: string): string | null {
  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ip);
  if (v4) {
    const octets = v4.slice(1).map(Number);
    if (octets.some((o) => o > 255)) return null;
    return `${octets[3]}.${octets[2]}.${octets[1]}.${octets[0]}.in-addr.arpa`;
  }
  // IPv6: expand to 32 nibbles (handles :: compression).
  const expanded = expandIPv6(ip);
  if (!expanded) return null;
  return `${expanded.split("").reverse().join(".")}.ip6.arpa`;
}

/** Expand an IPv6 address (with :: compression) into 32 hex nibbles. */
export function expandIPv6(ip: string): string | null {
  if (!/^[0-9a-f:.]+$/i.test(ip)) return null;
  let head = ip;
  let tail = "";
  if (ip.includes("::")) {
    const parts = ip.split("::");
    if (parts.length !== 2) return null;
    head = parts[0] ?? "";
    tail = parts[1] ?? "";
  }
  const headGroups = head === "" ? [] : head.split(":");
  const tailGroups = tail === "" ? [] : tail.split(":");
  const missing = 8 - headGroups.length - tailGroups.length;
  if (ip.includes("::") ? missing < 0 : headGroups.length + tailGroups.length !== 8) {
    return null;
  }
  const groups: string[] = [
    ...headGroups,
    ...Array.from({ length: Math.max(0, missing) }, () => "0"),
    ...tailGroups,
  ];
  if (groups.length !== 8) return null;
  const nibbles: string[] = [];
  for (const group of groups) {
    if (!/^[0-9a-f]{1,4}$/i.test(group)) return null;
    for (const nib of group.toLowerCase().padStart(4, "0")) nibbles.push(nib);
  }
  return nibbles.join("");
}



export async function lookupPtr(
  ip: string,
  opts: { resolve?: ResolveFn; timeoutMs?: number } = {},
): Promise<PtrResult> {
  const started = performance.now();
  const resolve = opts.resolve ?? systemResolve();
  const timeoutMs = opts.timeoutMs ?? 4000;
  try {
    const ptrs = await Promise.race([
      resolve(ip),
      ptrTimeout(timeoutMs),
    ]);
    const ms = performance.now() - started;
    return {
      ptrs: ptrs.map((p) => p.replace(/\.$/, "")),
      status: ptrs.length > 0 ? "ok" : "none",
      ms,
    };
  } catch (error) {
    const code = error instanceof Error && "code" in error
      ? String((error as { code?: string }).code)
      : "";
    if (code === "ENOTFOUND" || code === "ENODATA") {
      return { ptrs: [], status: "none", ms: performance.now() - started };
    }
    return { ptrs: [], status: "error", ms: performance.now() - started };
  }
}
