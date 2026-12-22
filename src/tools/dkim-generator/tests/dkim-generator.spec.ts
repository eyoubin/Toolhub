import { describe, expect, it } from "vitest";
import {
  buildDkimRecord,
  buildTxtRecord,
  formatQuotedRecord,
  generateDkimKeypair,
  normalizeDomain,
  normalizeSelector,
  pemFromBytes,
  splitTxtQuoted,
  validateDomain,
  validateSelector,
} from "../engine";

const SAMPLE_KEY = "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAtestkeyA";

function unquote(chunks: string[]): string {
  return chunks.map((chunk) => chunk.slice(1, -1)).join("");
}

describe("selector validation", () => {
  it("accepts valid selectors and normalizes case and surrounding whitespace", () => {
    expect(validateSelector("mail")).toBeNull();
    expect(validateSelector("  Mail-2026_1  ")).toBeNull();
    expect(validateSelector("s1")).toBeNull();
    expect(validateSelector("a")).toBeNull();
    expect(normalizeSelector("  Mail-2026 ")).toBe("mail-2026");
  });

  it("rejects empty, whitespace, control characters, bad edges, and overlong values", () => {
    expect(validateSelector("")).not.toBeNull();
    expect(validateSelector("   ")).not.toBeNull();
    expect(validateSelector("my selector")).not.toBeNull();
    expect(validateSelector("sel\tect")).not.toBeNull();
    expect(validateSelector("sel\u0000ect")).not.toBeNull();
    expect(validateSelector("-mail")).not.toBeNull();
    expect(validateSelector("mail-")).not.toBeNull();
    expect(validateSelector(".mail")).not.toBeNull();
    expect(validateSelector("mail@example")).not.toBeNull();
    expect(validateSelector("a".repeat(64))).not.toBeNull();
    expect(validateSelector("a".repeat(63))).toBeNull();
  });
});

describe("domain validation", () => {
  it("accepts valid domains and normalizes to lowercase", () => {
    expect(validateDomain("example.com")).toBeNull();
    expect(validateDomain("mail.Example.COM")).toBeNull();
    expect(validateDomain("a.b-c.example.co.uk")).toBeNull();
    expect(validateDomain("example.com ")).toBeNull();
    expect(normalizeDomain("  Example.COM ")).toBe("example.com");
  });

  it("rejects empty, whitespace, bad labels, hyphens, dots, and overlong values", () => {
    expect(validateDomain("")).not.toBeNull();
    expect(validateDomain(" example.com")).toBeNull();
    expect(validateDomain("exa mple.com")).not.toBeNull();
    expect(validateDomain("example..com")).not.toBeNull();
    expect(validateDomain(".example.com")).not.toBeNull();
    expect(validateDomain("example.com.")).not.toBeNull();
    expect(validateDomain("-example.com")).not.toBeNull();
    expect(validateDomain("example-.com")).not.toBeNull();
    expect(validateDomain("example_bad.com")).not.toBeNull();
    expect(validateDomain("example.com\u0000")).not.toBeNull();
    expect(validateDomain(`${"a".repeat(64)}.com`)).not.toBeNull();
    expect(validateDomain(`${"a".repeat(62)}.${"b".repeat(62)}.${"c".repeat(62)}.${"d".repeat(62)}.com`)).not.toBeNull();
    expect(validateDomain("a".repeat(63) + ".com")).toBeNull();
  });
});

describe("TXT record formatting", () => {
  it("builds the DKIM1 TXT record value exactly", () => {
    expect(buildTxtRecord(SAMPLE_KEY)).toBe(`v=DKIM1; k=rsa; p=${SAMPLE_KEY}`);
  });

  it("returns one quoted chunk for records under 255 characters", () => {
    const record = "v=DKIM1; k=rsa; p=short";
    expect(splitTxtQuoted(record)).toEqual([`"${record}"`]);
    expect(formatQuotedRecord(record)).toBe(`"${record}"`);
  });

  it("splits long records into chunks of at most 255 characters and reconstructs the record", () => {
    const record = `v=DKIM1; k=rsa; p=${"A".repeat(800)}`;
    const chunks = splitTxtQuoted(record);
    expect(chunks.length).toBe(4);
    for (const chunk of chunks) {
      expect(chunk.startsWith('"')).toBe(true);
      expect(chunk.endsWith('"')).toBe(true);
      expect(chunk.length).toBeLessThanOrEqual(257);
      expect(chunk.length).toBeGreaterThanOrEqual(3);
    }
    expect(unquote(chunks)).toBe(record);
    expect(formatQuotedRecord(record)).toBe(chunks.join(" "));
  });

  it("supports custom chunk sizes and rejects invalid sizes", () => {
    expect(splitTxtQuoted("abcdefg", 3)).toEqual(['"abc"', '"def"', '"g"']);
    expect(() => splitTxtQuoted("abc", 0)).toThrow(RangeError);
    expect(() => splitTxtQuoted("abc", -2)).toThrow(RangeError);
    expect(() => splitTxtQuoted("abc", 1.5)).toThrow(RangeError);
  });
});

describe("PEM encoding", () => {
  it("wraps base64 at 64 characters with headers and a trailing newline", () => {
    const bytes = new Uint8Array(160);
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = index;
    }
    const pem = pemFromBytes("PRIVATE KEY", bytes.buffer);
    expect(pem.startsWith("-----BEGIN PRIVATE KEY-----\n")).toBe(true);
    expect(pem.endsWith("-----END PRIVATE KEY-----\n")).toBe(true);

    const lines = pem.trimEnd().split("\n");
    expect(lines[0]).toBe("-----BEGIN PRIVATE KEY-----");
    expect(lines[lines.length - 1]).toBe("-----END PRIVATE KEY-----");
    const body = lines.slice(1, -1);
    expect(body.length).toBeGreaterThan(1);
    for (const line of body) {
      expect(line.length).toBeLessThanOrEqual(64);
      expect(line.length).toBeGreaterThan(0);
    }
    expect(atob(body.join(""))).toBe(String.fromCharCode(...bytes));
  });

  it("supports the PUBLIC KEY label", () => {
    const pem = pemFromBytes("PUBLIC KEY", new Uint8Array([1, 2, 3]).buffer);
    expect(pem).toBe("-----BEGIN PUBLIC KEY-----\nAQID\n-----END PUBLIC KEY-----\n");
  });
});

describe("buildDkimRecord", () => {
  it("builds normalized selector, domain, fqdn, and quoted chunks", () => {
    const result = buildDkimRecord({
      selector: "  Mail ",
      domain: "Example.COM",
      publicKeyBase64: SAMPLE_KEY,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.selector).toBe("mail");
    expect(result.domain).toBe("example.com");
    expect(result.fqdn).toBe("mail._domainkey.example.com");
    expect(result.recordValue).toBe(`v=DKIM1; k=rsa; p=${SAMPLE_KEY}`);
    expect(unquote(result.quotedChunks)).toBe(result.recordValue);
    expect(result.quotedRecord).toBe(result.quotedChunks.join(" "));
  });

  it("reports invalid selector, domain, and key errors", () => {
    expect(
      buildDkimRecord({ selector: "-bad", domain: "example.com", publicKeyBase64: SAMPLE_KEY }),
    ).toMatchObject({ ok: false, kind: "invalid-selector" });
    expect(
      buildDkimRecord({ selector: "mail", domain: "bad..com", publicKeyBase64: SAMPLE_KEY }),
    ).toMatchObject({ ok: false, kind: "invalid-domain" });
    expect(
      buildDkimRecord({ selector: "mail", domain: "example.com", publicKeyBase64: "" }),
    ).toMatchObject({ ok: false, kind: "invalid-key" });
    expect(
      buildDkimRecord({ selector: "mail", domain: "example.com", publicKeyBase64: "not base64!" }),
    ).toMatchObject({ ok: false, kind: "invalid-key" });
    expect(
      buildDkimRecord({ selector: "mail", domain: "example.com", publicKeyBase64: "abc" }),
    ).toMatchObject({ ok: false, kind: "invalid-key" });
  });
});

describe("generateDkimKeypair", () => {
  it("generates a 2048-bit RSA keypair, PEMs, and matching TXT record", async () => {
    const result = await generateDkimKeypair({ selector: "Mail", domain: "Example.COM" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.selector).toBe("mail");
    expect(result.domain).toBe("example.com");
    expect(result.fqdn).toBe("mail._domainkey.example.com");
    expect(result.publicKeyBase64.length).toBeGreaterThan(300);
    expect(result.publicKeyBase64).toMatch(/^[A-Za-z0-9+/]+={0,2}$/);
    expect(result.privateKeyPem.startsWith("-----BEGIN PRIVATE KEY-----\n")).toBe(true);
    expect(result.privateKeyPem.endsWith("-----END PRIVATE KEY-----\n")).toBe(true);
    expect(result.publicKeyPem.startsWith("-----BEGIN PUBLIC KEY-----\n")).toBe(true);
    expect(result.publicKeyPem.endsWith("-----END PUBLIC KEY-----\n")).toBe(true);

    const publicPemBody = result.publicKeyPem
      .replace("-----BEGIN PUBLIC KEY-----", "")
      .replace("-----END PUBLIC KEY-----", "")
      .replace(/\s+/g, "");
    expect(publicPemBody).toBe(result.publicKeyBase64);

    expect(result.record.recordValue.startsWith("v=DKIM1; k=rsa; p=")).toBe(true);
    expect(result.record.recordValue).toBe(`v=DKIM1; k=rsa; p=${result.publicKeyBase64}`);
    expect(result.record.fqdn).toBe("mail._domainkey.example.com");
    expect(unquote(result.record.quotedChunks)).toBe(result.record.recordValue);
    expect(result.record.quotedRecord).toBe(result.record.quotedChunks.join(" "));
    for (const chunk of result.record.quotedChunks) {
      expect(chunk.length).toBeLessThanOrEqual(257);
    }
  });

  it("rejects invalid or missing domain and invalid selector before generating", async () => {
    expect(await generateDkimKeypair({ selector: "mail" })).toMatchObject({
      ok: false,
      kind: "invalid-domain",
    });
    expect(await generateDkimKeypair({ selector: "mail", domain: "bad domain" })).toMatchObject({
      ok: false,
      kind: "invalid-domain",
    });
    expect(await generateDkimKeypair({ selector: "-bad", domain: "example.com" })).toMatchObject({
      ok: false,
      kind: "invalid-selector",
    });
  });
});