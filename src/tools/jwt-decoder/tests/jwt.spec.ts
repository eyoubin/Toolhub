import { describe, expect, it } from "vitest";
import { base64UrlDecode, decodeJwt } from "../engine/jwt";

function b64url(value: unknown): string {
  return Buffer.from(JSON.stringify(value))
    .toString("base64")
    .replace(/=+$/, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

const NOW = new Date("2026-01-01T00:00:00Z");
const seconds = (date: Date) => Math.floor(date.getTime() / 1000);

describe("base64UrlDecode", () => {
  it("decodes URL-safe alphabet without padding", () => {
    expect(base64UrlDecode(b64url({ name: "Anika ✓" }))).toBe('{"name":"Anika ✓"}');
  });
});

describe("decodeJwt", () => {
  it("reads header, payload and signature", () => {
    const token = `${b64url({ alg: "HS256", typ: "JWT" })}.${b64url({ sub: "42" })}.sig`;
    const decoded = decodeJwt(token, NOW);
    expect(decoded.header).toEqual({ alg: "HS256", typ: "JWT" });
    expect(decoded.payload).toEqual({ sub: "42" });
    expect(decoded.signature).toBe("sig");
    expect(decoded.algorithm).toBe("HS256");
  });

  it("marks a token expired when exp is in the past", () => {
    const exp = seconds(new Date(NOW.getTime() - 60_000));
    const token = `${b64url({ alg: "none" })}.${b64url({ exp })}.`;
    const decoded = decodeJwt(token, NOW);
    expect(decoded.expired).toBe(true);
    expect(decoded.expiresInSeconds).toBe(-60);
  });

  it("reports time remaining for a valid token", () => {
    const exp = seconds(new Date(NOW.getTime() + 3600_000));
    const decoded = decodeJwt(`${b64url({ alg: "RS256" })}.${b64url({ exp })}.x`, NOW);
    expect(decoded.expired).toBe(false);
    expect(decoded.expiresInSeconds).toBe(3600);
  });

  it("flags tokens whose nbf is still in the future", () => {
    const nbf = seconds(new Date(NOW.getTime() + 120_000));
    const decoded = decodeJwt(`${b64url({ alg: "HS256" })}.${b64url({ nbf })}.x`, NOW);
    expect(decoded.notYetValid).toBe(true);
  });

  it("converts iat to a Date", () => {
    const iat = seconds(NOW);
    const decoded = decodeJwt(`${b64url({ alg: "HS256" })}.${b64url({ iat })}.x`, NOW);
    expect(decoded.issuedAt?.toISOString()).toBe(NOW.toISOString());
  });

  it("rejects tokens without three parts", () => {
    expect(() => decodeJwt("only.two")).toThrow(/three/);
  });

  it("rejects a payload that is not a JSON object", () => {
    expect(() => decodeJwt(`${b64url({ alg: "HS256" })}.${b64url([1, 2])}.x`)).toThrow(/object/);
  });

  it("rejects segments that are not valid base64url JSON", () => {
    expect(() => decodeJwt("!!!.@@@.x")).toThrow(/header/);
  });
});
