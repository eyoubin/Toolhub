/**
 * IPv4 subnet math. Pure integer arithmetic on 32-bit values, so it stays
 * correct for every prefix length including /0 and /32.
 */

export interface SubnetInfo {
  cidr: string;
  prefix: number;
  address: string;
  network: string;
  broadcast: string;
  firstHost: string;
  lastHost: string;
  netmask: string;
  wildcard: string;
  totalAddresses: number;
  usableHosts: number;
  ipClass: "A" | "B" | "C" | "D" | "E";
  isPrivate: boolean;
}

export function ipToInt(ip: string): number | null {
  const parts = ip.trim().split(".");
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const octet = Number(part);
    if (octet > 255) return null;
    value = value * 256 + octet;
  }
  return value >>> 0;
}

export function intToIp(value: number): string {
  return [24, 16, 8, 0].map((shift) => (value >>> shift) & 0xff).join(".");
}

export function prefixToMask(prefix: number): number {
  if (prefix === 0) return 0;
  return (0xffffffff << (32 - prefix)) >>> 0;
}

/** Parse "192.168.1.10/24" or a bare address (treated as /32). */
export function parseCidr(input: string): { address: number; prefix: number } | null {
  const [addressPart, prefixPart] = input.trim().split("/");
  const address = ipToInt(addressPart ?? "");
  if (address === null) return null;
  if (prefixPart === undefined) return { address, prefix: 32 };
  if (!/^\d{1,2}$/.test(prefixPart)) return null;
  const prefix = Number(prefixPart);
  if (prefix > 32) return null;
  return { address, prefix };
}

function classOf(first: number): SubnetInfo["ipClass"] {
  if (first < 128) return "A";
  if (first < 192) return "B";
  if (first < 224) return "C";
  if (first < 240) return "D";
  return "E";
}

function isPrivateAddress(value: number): boolean {
  const first = value >>> 24;
  const second = (value >>> 16) & 0xff;
  return (
    first === 10 ||
    (first === 172 && second >= 16 && second <= 31) ||
    (first === 192 && second === 168) ||
    first === 127 ||
    (first === 169 && second === 254)
  );
}

export function describeSubnet(input: string): SubnetInfo | null {
  const parsed = parseCidr(input);
  if (!parsed) return null;
  const { address, prefix } = parsed;
  const mask = prefixToMask(prefix);
  const network = (address & mask) >>> 0;
  const broadcast = (network | (~mask >>> 0)) >>> 0;
  const total = 2 ** (32 - prefix);

  let firstHost = network;
  let lastHost = broadcast;
  let usable = total;
  if (prefix === 31) {
    usable = 2;
  } else if (prefix === 32) {
    usable = 1;
    firstHost = network;
    lastHost = network;
  } else {
    usable = total - 2;
    firstHost = network + 1;
    lastHost = broadcast - 1;
  }

  return {
    cidr: `${intToIp(network)}/${prefix}`,
    prefix,
    address: intToIp(address),
    network: intToIp(network),
    broadcast: intToIp(broadcast),
    firstHost: intToIp(firstHost),
    lastHost: intToIp(lastHost),
    netmask: intToIp(mask),
    wildcard: intToIp(~mask >>> 0),
    totalAddresses: total,
    usableHosts: Math.max(usable, 0),
    ipClass: classOf(address >>> 24),
    isPrivate: isPrivateAddress(address),
  };
}

export interface SplitRow {
  network: string;
  broadcast: string;
  firstHost: string;
  lastHost: string;
}

/** Split a network into equal subnets of `newPrefix`. Capped to keep the table renderable. */
export function splitSubnet(input: string, newPrefix: number, limit = 256): SplitRow[] | null {
  const parsed = parseCidr(input);
  if (!parsed || newPrefix <= parsed.prefix || newPrefix > 32) return null;
  const mask = prefixToMask(parsed.prefix);
  const start = (parsed.address & mask) >>> 0;
  const step = 2 ** (32 - newPrefix);
  const count = Math.min(2 ** (newPrefix - parsed.prefix), limit);
  const rows: SplitRow[] = [];
  for (let i = 0; i < count; i++) {
    const network = start + i * step;
    const broadcast = network + step - 1;
    rows.push({
      network: intToIp(network),
      broadcast: intToIp(broadcast),
      firstHost: intToIp(newPrefix >= 31 ? network : network + 1),
      lastHost: intToIp(newPrefix >= 31 ? broadcast : broadcast - 1),
    });
  }
  return rows;
}
