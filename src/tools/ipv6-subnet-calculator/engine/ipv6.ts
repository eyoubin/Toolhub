/**
 * IPv6 address parsing and subnet math on BigInt, so every prefix from /0 to
 * /128 stays exact. Follows the count-capping conventions of the
 * ip-range-lookup engine: huge totals are reported as theoretical values and
 * listings are capped with an explicit omitted count.
 */

export const MAX_PREFIX = 128;
export const MAX_SPLIT_DELTA = 32;
export const MAX_LISTED_SUBNETS = 256;

export interface PrefixInfo {
  cidr: string;
  prefix: number;
  address: string;
  network: string;
  firstAddress: string;
  lastAddress: string;
  compressed: string;
  expanded: string;
  totalAddresses: bigint;
  /** Host-address convention: 2^(128-n) - 2, with /127 = 2 and /128 = 1. */
  hostAddresses: bigint;
  hostConvention: "standard" | "point-to-point" | "single";
}

export interface SplitRow {
  subnet: string;
  firstAddress: string;
  lastAddress: string;
}

export interface SplitOutcome {
  rows: SplitRow[];
  theoreticalTotal: bigint;
  selected: number;
  omitted: bigint;
  truncated: boolean;
}

export type ParseSuccess = { ok: true; value: bigint };
export type ParseFailure = { ok: false; error: string };
export type ParseResult = ParseSuccess | ParseFailure;

const HEX_RE = /^[0-9a-fA-F]{1,4}$/;
const IPV4_OCTET_RE = /^\d{1,3}$/;

/** Insert thin thousands separators so BigInt totals stay readable. */
export function groupDigits(value: bigint): string {
  const digits = value.toString();
  let out = "";
  for (let i = 0; i < digits.length; i += 1) {
    if (i > 0 && (digits.length - i) % 3 === 0) out += ",";
    out += digits[i];
  }
  return out;
}

function ipv4TailToHextets(tail: string): ParseResult {
  const parts = tail.split(".");
  if (parts.length !== 4) {
    return { ok: false, error: `Embedded IPv4 tail "${tail}" must have four octets.` };
  }
  let value = 0;
  for (const part of parts) {
    if (!IPV4_OCTET_RE.test(part)) {
      return { ok: false, error: `Embedded IPv4 tail "${tail}" has an invalid octet "${part}".` };
    }
    const octet = Number(part);
    if (octet > 255) {
      return { ok: false, error: `Embedded IPv4 tail "${tail}" has octet ${octet} above 255.` };
    }
    value = value * 256 + octet;
  }
  return { ok: true, value: BigInt(value >>> 0) };
}

function hextet(group: string, index: number): ParseResult {
  if (!HEX_RE.test(group)) {
    if (group === "") {
      return { ok: false, error: `Empty address group at position ${index + 1}.` };
    }
    if (group.length > 4) {
      return { ok: false, error: `Group "${group}" is longer than four hex digits.` };
    }
    return { ok: false, error: `Group "${group}" is not valid hexadecimal.` };
  }
  return { ok: true, value: BigInt(parseInt(group, 16)) };
}

function hextetsToValue(groups: readonly bigint[]): bigint {
  let value = BigInt(0);
  for (const group of groups) {
    value = (value << BigInt(16)) | group;
  }
  return value;
}

/**
 * Parse an IPv6 address (no prefix part). Accepts the full form, ::-compressed
 * forms with at most one "::", and an embedded IPv4 dotted tail in the last 32
 * bits (e.g. ::ffff:192.0.2.1), which is returned as a standard IPv6 value.
 */
export function parseIpv6Address(input: string): ParseResult {
  const text = input.trim();
  if (!text) return { ok: false, error: "Enter an IPv6 address." };
  if (text.includes("%")) {
    return { ok: false, error: "Zone indices (e.g. %eth0) are not supported." };
  }

  // Lift an embedded IPv4 tail into two hextets so the rest of the parser only
  // sees colon-separated hex groups.
  let work = text;
  const lastColon = text.lastIndexOf(":");
  const tail = lastColon === -1 ? text : text.slice(lastColon + 1);
  if (tail.includes(".")) {
    if (lastColon === -1) {
      return { ok: false, error: "This looks like an IPv4 address; enter an IPv6 address." };
    }
    const converted = ipv4TailToHextets(tail);
    if (!converted.ok) return converted;
    const hi = converted.value >> BigInt(16);
    const lo = converted.value & BigInt(0xffff);
    work = `${text.slice(0, lastColon + 1)}${hi.toString(16)}:${lo.toString(16)}`;
  }

  if (work.split("::").length - 1 > 1) {
    return { ok: false, error: "Only one '::' compression is allowed." };
  }

  const groups: bigint[] = [];
  const doubleColon = work.indexOf("::");
  if (doubleColon === -1) {
    const parts = work.split(":");
    if (parts.length !== 8) {
      return {
        ok: false,
        error: `Expected 8 groups in the full form, found ${parts.length}.`,
      };
    }
    for (const [index, part] of parts.entries()) {
      const parsed = hextet(part, index);
      if (!parsed.ok) return parsed;
      groups.push(parsed.value);
    }
  } else {
    const headPart = work.slice(0, doubleColon);
    const tailPart = work.slice(doubleColon + 2);
    const head = headPart === "" ? [] : headPart.split(":");
    const rest = tailPart === "" ? [] : tailPart.split(":");
    const missing = 8 - head.length - rest.length;
    if (missing < 1) {
      return {
        ok: false,
        error: "'::' must replace at least one group; this address is already complete.",
      };
    }
    for (const [index, part] of head.entries()) {
      const parsed = hextet(part, index);
      if (!parsed.ok) return parsed;
      groups.push(parsed.value);
    }
    for (let i = 0; i < missing; i += 1) groups.push(BigInt(0));
    for (const [index, part] of rest.entries()) {
      const parsed = hextet(part, head.length + missing + index);
      if (!parsed.ok) return parsed;
      groups.push(parsed.value);
    }
  }

  return { ok: true, value: hextetsToValue(groups) };
}

/** Expand to the full eight-group lowercase form. */
export function expandAddress(value: bigint): string {
  const groups: string[] = [];
  for (let shift = BigInt(112); shift >= BigInt(0); shift -= BigInt(16)) {
    groups.push(((value >> shift) & BigInt(0xffff)).toString(16).padStart(4, "0"));
  }
  return groups.join(":");
}

/** Compress RFC 5952-style: lowercase, no leading zeros, one longest zero run. */
export function compressAddress(value: bigint): string {
  const groups: string[] = [];
  for (let shift = BigInt(112); shift >= BigInt(0); shift -= BigInt(16)) {
    groups.push(((value >> shift) & BigInt(0xffff)).toString(16));
  }
  let bestStart = -1;
  let bestLength = 1;
  let index = 0;
  while (index < groups.length) {
    if (groups[index] !== "0") {
      index += 1;
      continue;
    }
    let end = index;
    while (end < groups.length && groups[end] === "0") end += 1;
    const length = end - index;
    if (length > bestLength) {
      bestStart = index;
      bestLength = length;
    }
    index = end;
  }
  if (bestStart === -1 || bestLength < 2) return groups.join(":");
  const head = groups.slice(0, bestStart).join(":");
  const tail = groups.slice(bestStart + bestLength).join(":");
  if (head === "") return `::${tail}`;
  if (tail === "") return `${head}::`;
  return `${head}::${tail}`;
}

export interface PrefixInput {
  value: bigint;
  prefix: number;
}

export function parsePrefixInput(input: string): { ok: true; parsed: PrefixInput } | { ok: false; error: string } {
  const trimmed = input.trim();
  if (!trimmed) return { ok: false, error: "Enter an IPv6 address with an optional /prefix." };
  const slash = trimmed.indexOf("/");
  const addressPart = slash === -1 ? trimmed : trimmed.slice(0, slash);
  const prefixPart = slash === -1 ? undefined : trimmed.slice(slash + 1);
  if (prefixPart !== undefined && !/^\d{1,3}$/.test(prefixPart)) {
    return { ok: false, error: `Prefix "/${prefixPart}" must be a number from 0 to 128.` };
  }
  const parsed = parseIpv6Address(addressPart);
  if (!parsed.ok) return parsed;
  const prefix = prefixPart === undefined ? MAX_PREFIX : Number(prefixPart);
  if (prefix > MAX_PREFIX) {
    return { ok: false, error: `Prefix /${prefix} is above the maximum /128.` };
  }
  return { ok: true, parsed: { value: parsed.value, prefix } };
}

function maskOf(prefix: number): bigint {
  if (prefix === 0) return BigInt(0);
  return ~((BigInt(1) << BigInt(MAX_PREFIX - prefix)) - BigInt(1)) & ((BigInt(1) << BigInt(128)) - BigInt(1));
}

/** Full network/range description for one address+prefix input. */
export function describePrefix(input: string): { ok: true; info: PrefixInfo } | { ok: false; error: string } {
  const parsed = parsePrefixInput(input);
  if (!parsed.ok) return parsed;
  const { value, prefix } = parsed.parsed;
  const mask = maskOf(prefix);
  const network = value & mask;
  const last = network | (mask ^ ((BigInt(1) << BigInt(128)) - BigInt(1)));
  const totalAddresses = BigInt(1) << BigInt(MAX_PREFIX - prefix);
  let hostAddresses = totalAddresses - BigInt(2);
  let hostConvention: PrefixInfo["hostConvention"] = "standard";
  if (prefix === MAX_PREFIX) {
    hostAddresses = BigInt(1);
    hostConvention = "single";
  } else if (prefix === 127) {
    hostAddresses = BigInt(2);
    hostConvention = "point-to-point";
  }
  return {
    ok: true,
    info: {
      cidr: `${compressAddress(network)}/${prefix}`,
      prefix,
      address: compressAddress(value),
      network: compressAddress(network),
      firstAddress: compressAddress(network),
      lastAddress: compressAddress(last),
      compressed: compressAddress(value),
      expanded: expandAddress(value),
      totalAddresses,
      hostAddresses,
      hostConvention,
    },
  };
}

export type SplitError =
  | { ok: false; error: string }
  | { ok: true; result: SplitOutcome };

/**
 * Split a prefix into equal /target child blocks. Enumerates at most
 * `limit` rows and reports the theoretical total plus the omitted count,
 * mirroring the ip-range-lookup split conventions.
 */
export function splitPrefix(
  input: string,
  targetPrefix: number,
  limit: number = MAX_LISTED_SUBNETS,
): SplitError {
  const parsed = parsePrefixInput(input);
  if (!parsed.ok) return parsed;
  const { value, prefix } = parsed.parsed;
  if (!Number.isInteger(targetPrefix) || targetPrefix < 0 || targetPrefix > MAX_PREFIX) {
    return { ok: false, error: `Target prefix must be between /0 and /${MAX_PREFIX}.` };
  }
  if (targetPrefix <= prefix) {
    return { ok: false, error: `Target prefix /${targetPrefix} must be longer than /${prefix}.` };
  }
  if (targetPrefix - prefix > MAX_SPLIT_DELTA) {
    return {
      ok: false,
      error: `Split depth is capped at ${MAX_SPLIT_DELTA} bits; /${prefix} to /${targetPrefix} is ${targetPrefix - prefix} bits.`,
    };
  }
  const mask = maskOf(prefix);
  const network = value & mask;
  const step = BigInt(1) << BigInt(MAX_PREFIX - targetPrefix);
  const theoreticalTotal = BigInt(1) << BigInt(targetPrefix - prefix);
  const publicLimit = Math.max(
    1,
    Math.min(MAX_LISTED_SUBNETS, Math.floor(Number.isFinite(limit) ? limit : MAX_LISTED_SUBNETS)),
  );
  const rowCount = theoreticalTotal < BigInt(publicLimit) ? Number(theoreticalTotal) : publicLimit;
  const rows: SplitRow[] = [];
  for (let i = BigInt(0); i < BigInt(rowCount); i += BigInt(1)) {
    const subnet = network + i * step;
    rows.push({
      subnet: `${compressAddress(subnet)}/${targetPrefix}`,
      firstAddress: compressAddress(subnet),
      lastAddress: compressAddress(subnet + step - BigInt(1)),
    });
  }
  const selected = rows.length;
  const omitted = theoreticalTotal - BigInt(selected);
  return {
    ok: true,
    result: {
      rows,
      theoreticalTotal,
      selected,
      omitted,
      truncated: omitted > BigInt(0),
    },
  };
}




