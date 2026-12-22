import { MAX_MATCHES, MAX_SAMPLE_BYTES, inputByteLength } from "./types";
import type { PatternMatch, RegexPattern, TestPatternResult } from "./types";

function p(
  id: string,
  name: string,
  category: string,
  pattern: string,
  flags: string,
  description: string,
  matches: string[],
  nonMatches: string[],
  caveats: string
): RegexPattern {
  return { id, name, category, pattern, flags, description, matches, nonMatches, caveats };
}

export const PATTERNS: RegexPattern[] = [
  p("email-practical", "Practical email", "Contact & identity",
    "[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}", "",
    "Finds common email addresses such as name@example.com in free text.",
    ["ada@example.com", "first.last+tag@sub.example.co.uk"], ["not-an-email", "ada@example"],
    "Practical pattern, not full RFC 5322; does not verify the domain or mailbox exists."),
  p("phone-e164", "E.164 phone number", "Contact & identity",
    "\\+[1-9]\\d{1,14}", "",
    "Matches an international phone number written in E.164 form with a leading plus sign.",
    ["+14155552671", "+442071838750"], ["14155552671", "+0123"],
    "Syntactic shape only; no carrier or allocation validation, and matches inside longer digit runs unless you add boundaries."),

  p("url-http", "HTTP(S) URL", "Web & network",
    "https?://[A-Za-z0-9.-]+(?::\\d{1,5})?(?:/[A-Za-z0-9._~:/?#@!$&'()*+,;=%-]*)?", "",
    "Finds http and https URLs with an optional port and path, query, or fragment.",
    ["https://example.com/docs?page=2", "http://localhost:3000/"], ["ftp://example.com", "example.com/docs"],
    "Practical pattern, not full RFC 3986; may include trailing punctuation and does not support IPv6 hosts."),
  p("domain-name", "Domain name", "Web & network",
    "(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\\.)+[A-Za-z]{2,63}", "",
    "Matches a hostname or domain made of 1-63 character labels and a letters-only TLD of at least two characters.",
    ["example.com", "sub.example.co.uk"], ["localhost", "example.c"],
    "Syntactic label rules only; not anchored, so it can match inside a longer string, and it does not check registrability."),
  p("ipv4-address", "IPv4 address", "Web & network",
    "\\b(?:(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)\\.){3}(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)\\b", "",
    "Matches dotted-quad IPv4 addresses where each octet is between 0 and 255.",
    ["192.168.1.10", "0.0.0.0", "255.255.255.255"], ["256.1.1.1", "1.2.3", "01.2.3.4"],
    "Syntactic range check only; rejects leading zeros and does not validate private, public, or reachable networks."),
  p("mac-address", "MAC address", "Web & network",
    "(?:[0-9A-Fa-f]{2}[:-]){5}[0-9A-Fa-f]{2}", "",
    "Matches a 48-bit MAC address written as six hex pairs separated by colons or hyphens.",
    ["00:1A:2B:3C:4D:5E", "00-1a-2b-3c-4d-5e"], ["00:1A:2B:3C:4D", "GG:1A:2B:3C:4D:5E"],
    "Shape check only; mixed separators are allowed and there is no checksum or vendor validation."),

  p("uuid-v4", "UUID v4", "Data & formats",
    "[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-4[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}", "",
    "Matches a standard 36-character UUID string that carries the version 4 and variant bits.",
    ["550e8400-e29b-41d4-a716-446655440000"], ["550e8400-e29b-11d4-a716-446655440000", "not-a-uuid"],
    "Shape check only; version and variant nibbles are enforced, but there is no checksum."),
  p("iso-date", "ISO date (YYYY-MM-DD)", "Data & formats",
    "\\b\\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\\d|3[01])\\b", "",
    "Matches a calendar-style date in YYYY-MM-DD form with a month from 01 to 12 and a day from 01 to 31.",
    ["2026-12-20", "1999-01-31"], ["2026-13-01", "2026-00-10", "20-12-2026"],
    "Syntactic only: accepts impossible dates such as 2026-02-31 and does not check leap years."),
  p("iso-datetime", "ISO 8601 datetime (basic)", "Data & formats",
    "\\b\\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\\d|3[01])[T ](?:[01]\\d|2[0-3]):[0-5]\\d(?::[0-5]\\d(?:\\.\\d{1,9})?)?(?:Z|[+-](?:[01]\\d|2[0-3]):?[0-5]\\d)?\\b", "",
    "Matches a date and time with a T or space separator, optional seconds and fraction, and an optional UTC or numeric offset.",
    ["2026-12-20T14:30:00Z", "2026-12-20 14:30"], ["2026-12-20", "2026-12-20T25:00:00Z"],
    "Basic syntactic shape only; no calendar validation, leap seconds, or named time zones."),
  p("time-24h", "24-hour time", "Data & formats",
    "\\b(?:[01]\\d|2[0-3]):[0-5]\\d(?::[0-5]\\d)?\\b", "",
    "Matches a 24-hour clock time as HH:MM or HH:MM:SS.",
    ["09:30", "23:59:59", "00:00"], ["24:00", "12:60"],
    "Syntactic only; it can also match the time portion inside a longer date or timestamp."),
  p("hex-color", "Hex color", "Data & formats",
    "#(?:[0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})\\b", "",
    "Matches a CSS hex color written as #rgb or #rrggbb.",
    ["#fff", "#1A2b3C"], ["#ffff", "#12", "fff"],
    "Requires the leading # and supports only 3- or 6-digit forms, not 4- or 8-digit alpha hex."),
  p("semver", "Semantic version", "Data & formats",
    "\\bv?(?:0|[1-9]\\d*)\\.(?:0|[1-9]\\d*)\\.(?:0|[1-9]\\d*)(?:-(?:[0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*))?(?:\\+[0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*)?\\b", "",
    "Matches a SemVer version such as 1.2.3 with optional prerelease and build metadata.",
    ["1.2.3", "v2.0.0-beta.1+build.5"], ["1.2", "01.2.3"],
    "Shape check only; it does not enforce ordering rules for prerelease identifiers or anchor to a full line."),
  p("integer", "Integer", "Data & formats",
    "(?<![A-Za-z0-9_.])[+-]?\\d+(?![A-Za-z0-9_.])", "",
    "Matches a whole number with an optional sign, without grabbing part of a decimal or identifier.",
    ["42", "-7", "+100"], ["3.14", "abc123", "v2"],
    "Uses JavaScript lookbehind support; no thousands separators, and no range limit on the value."),
  p("decimal-number", "Decimal number", "Data & formats",
    "(?<![A-Za-z0-9_.])[+-]?\\d+\\.\\d+(?![A-Za-z0-9_.])", "",
    "Matches a decimal number with a leading sign and digits on both sides of the decimal point.",
    ["3.14", "-0.5"], ["42", "1.", "1.2.3"],
    "Requires a leading digit, so .5 is not matched; no exponent, thousands separators, or range validation."),
  p("url-slug", "URL slug", "Data & formats",
    "^[a-z0-9]+(?:-[a-z0-9]+)*$", "",
    "Validates a lowercase, hyphen-separated URL slug across the whole string.",
    ["hello-world", "product-2026"], ["Hello-World", "hello--world", "-lead", "trail-"],
    "Anchored full-string validation for ASCII lowercase slugs; no uppercase or Unicode characters."),

  p("jwt-shape", "JWT shape", "Tokens & security",
    "eyJ[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+", "",
    "Matches a three-part JSON Web Token string whose header begins with base64url-encoded eyJ.",
    ["eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U"],
    ["abc.def.ghi", "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0"],
    "Shape check only; it does not decode, verify the signature, check expiration, or prove validity."),
  p("github-classic-token", "GitHub classic token", "Tokens & security",
    "ghp_[A-Za-z0-9]{36}", "",
    "Matches the shape of a GitHub classic personal access token starting with ghp_.",
    ["ghp_1234567890abcdefghijklmnopqrstuvwxyz"], ["ghp_12345", "gho_1234567890abcdefghijklmnopqrstuvwxyz"],
    "Prefix and length shape only; it does not verify the token and does not cover other GitHub token prefixes."),
  p("aws-access-key-id", "AWS access key ID", "Tokens & security",
    "AKIA[0-9A-Z]{16}", "",
    "Matches the shape of an AWS access key ID starting with AKIA followed by 16 uppercase letters or digits.",
    ["AKIAIOSFODNN7EXAMPLE"], ["AKIA123", "ASIAIOSFODNN7EXAMPLE"],
    "Shape check only; it cannot tell whether a key exists, is active, or has been revoked."),
  p("pem-header", "PEM header line", "Tokens & security",
    "-----BEGIN [A-Z ]+-----", "",
    "Matches a PEM block header line such as -----BEGIN CERTIFICATE-----.",
    ["-----BEGIN CERTIFICATE-----", "-----BEGIN RSA PRIVATE KEY-----"], ["BEGIN CERTIFICATE", "-----BEGIN CERTIFICATE----"],
    "Header line only; it does not validate the base64 body, the matching END line, or the key format."),

  p("markdown-link", "Markdown link", "Text",
    "\\[[^\\]]+\\]\\([^)\\s]+\\)", "",
    "Matches a simple Markdown inline link made of bracketed text followed by a parenthesized target.",
    ["[docs](https://example.com/docs)"], ["[not a link]", "(docs)"],
    "Simple form only; it does not handle nested brackets, spaces or parentheses in URLs, or reference-style links."),
  p("hashtag", "Hashtag", "Text",
    "(?<![A-Za-z0-9_])#[A-Za-z0-9_]+", "",
    "Matches a hashtag made of ASCII letters, digits, or underscores that is not glued to a preceding word.",
    ["#regex", "#2026"], ["#", "abc#def", "#!"],
    "ASCII-only and simplified; real platform rules for Unicode letters and edge cases differ."),
  p("mention", "@mention", "Text",
    "(?<![A-Za-z0-9._%+-])@[A-Za-z0-9_]+", "",
    "Matches an @mention handle made of ASCII letters, digits, or underscores, while skipping email addresses.",
    ["@ada", "@tool_hub"], ["email@example.com", "@", "a@b"],
    "Simplified handle style; dots and hyphens are not included and Unicode handles are not supported."),
  p("double-quoted-string", "Double-quoted string", "Text",
    String.raw`"(?:[^"\\]|\\.)*"`, "",
    "Matches a double-quoted string literal, allowing backslash-escaped characters inside it.",
    ['"hello"', '"say \\"hi\\""'], ['"unterminated', "no quotes"],
    "Single-line double quotes only; it does not validate escape sequences or handle multiline strings."),
];

export function categories(): string[] {
  return Array.from(new Set(PATTERNS.map((item) => item.category)));
}

export function listPatterns(options: { category?: string; query?: string } = {}): RegexPattern[] {
  const category = options.category && options.category.toLowerCase() !== "all" ? options.category : undefined;
  const query = options.query?.trim().toLowerCase() ?? "";
  return PATTERNS.filter((item) => {
    if (category && item.category !== category) return false;
    if (!query) return true;
    return [item.id, item.name, item.description, item.pattern, item.category].some((field) =>
      field.toLowerCase().includes(query)
    );
  });
}

export function testPattern(
  patternId: string,
  text: string,
  options: { maxMatches?: number; maxBytes?: number } = {}
): TestPatternResult {
  const pattern = PATTERNS.find((item) => item.id === patternId);
  if (!pattern) return { state: "unknown-pattern" };

  const maxBytes = options.maxBytes ?? MAX_SAMPLE_BYTES;
  const byteLength = inputByteLength(text);
  if (byteLength > maxBytes) return { state: "too-large", byteLength, maxBytes };

  const cap = Math.max(1, Math.floor(options.maxMatches ?? MAX_MATCHES));
  const flags = pattern.flags.includes("g") ? pattern.flags : pattern.flags + "g";
  const regex = new RegExp(pattern.pattern, flags);
  const matches: PatternMatch[] = [];
  let total = 0;

  let execResult = regex.exec(text);
  while (execResult !== null) {
    total += 1;
    if (matches.length < cap) {
      matches.push({
        value: execResult[0],
        index: execResult.index,
        groups: execResult.slice(1).map((group) => group ?? ""),
      });
    }
    if (execResult[0].length === 0) regex.lastIndex += 1;
    execResult = regex.exec(text);
  }

  const truncated = total > cap;
  const warnings = truncated ? [`Showing first ${cap} of ${total} matches.`] : [];
  return { state: "success", matches, total, truncated, warnings };
}
