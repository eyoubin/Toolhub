/**
 * Input validation shared by the client UI and the server handler, so both
 * reject the same names before any DNS query is sent.
 */

export const RECORD_TYPES = ["A", "AAAA", "MX", "NS", "TXT", "CNAME", "SOA", "CAA"] as const;

export type RecordType = (typeof RECORD_TYPES)[number];

export function isRecordType(value: string): value is RecordType {
  return (RECORD_TYPES as readonly string[]).includes(value);
}

const LABEL = /^[a-z0-9_]([a-z0-9_-]{0,61}[a-z0-9_])?$/;

/** Returns a lowercase hostname without scheme, path or trailing dot, or null if invalid. */
export function normalizeHostname(input: string): string | null {
  let name = input.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  if (name.endsWith(".")) name = name.slice(0, -1);
  if (name.length === 0 || name.length > 253) return null;
  return name.split(".").every((label) => LABEL.test(label)) ? name : null;
}
