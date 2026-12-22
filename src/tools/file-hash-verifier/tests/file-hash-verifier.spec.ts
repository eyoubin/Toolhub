import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  ALGORITHMS,
  DEFAULT_ALGORITHMS,
  HashError,
  MAX_FILE_BYTES,
  checkFileSize,
  compareHash,
  computeHashes,
  formatBytes,
  normalizeExpected,
  type HashAlgorithm,
} from "../engine/file-hash";

const encode = (text: string) => new TextEncoder().encode(text);

const ABC = {
  "SHA-256": {
    hex: "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    base64: "ungWv48Bz+pBQUDeXa4iI7ADYaOWF3qctBD/YfIAFa0=",
  },
  "SHA-512": {
    hex: "ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f",
    base64: "3a81oZNherrMQXNJriBBMRLm+k6JqX6iCp7u5ktV05ohkpkqJ0/BqDa6PCOj/uu9RU1EI2Q86A4qmslPpUyknw==",
  },
  "SHA-1": {
    hex: "a9993e364706816aba3e25717850c26c9cd0d89d",
    base64: "qZk+NkcGgWq6PiVxeFDCbJzQ2J0=",
  },
} as const;

const EMPTY = {
  "SHA-256": {
    hex: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    base64: "47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=",
  },
  "SHA-512": {
    hex: "cf83e1357eefb8bdf1542850d66d8007d620e4050b5715dc83f4a921d36ce9ce47d0d13c5d85f2b0ff8318d2877eec2f63b931bd47417a81a538327af927da3e",
    base64: "z4PhNX7vuL3xVChQ1m2AB9Yg5AULVxXcg/SpIdNs6c5H0NE8XYXysP+DGNKHfuwvY7kxvUdBeoGlODJ6+SfaPg==",
  },
  "SHA-1": {
    hex: "da39a3ee5e6b4b0d3255bfef95601890afd80709",
    base64: "2jmj7l5rSw0yVb/vlWAYkK/YBwk=",
  },
} as const;

const SHA256_ABC = ABC["SHA-256"].hex;

describe("engine constants", () => {
  it("exposes the 100 MB cap and the supported Web Crypto algorithms", () => {
    expect(MAX_FILE_BYTES).toBe(100 * 1024 * 1024);
    expect(ALGORITHMS).toEqual(["SHA-256", "SHA-512", "SHA-1"]);
    expect(DEFAULT_ALGORITHMS).toEqual(["SHA-256", "SHA-512"]);
  });
});

describe("computeHashes known vectors", () => {
  it("hashes 'abc' with SHA-256, SHA-512, and SHA-1 in the requested order", async () => {
    const algorithms: HashAlgorithm[] = ["SHA-256", "SHA-512", "SHA-1"];
    const results = await computeHashes(encode("abc"), algorithms);
    expect(results).toHaveLength(3);
    for (const [index, algorithm] of algorithms.entries()) {
      expect(results[index]?.algorithm).toBe(algorithm);
      expect(results[index]?.hex).toBe(ABC[algorithm].hex);
      expect(results[index]?.base64).toBe(ABC[algorithm].base64);
    }
  });

  it("hashes empty input with SHA-256, SHA-512, and SHA-1", async () => {
    const results = await computeHashes(new Uint8Array(0), ["SHA-256", "SHA-512", "SHA-1"]);
    expect(results.map((row) => row.algorithm)).toEqual(["SHA-256", "SHA-512", "SHA-1"]);
    for (const row of results) {
      expect(row.hex).toBe(EMPTY[row.algorithm].hex);
      expect(row.base64).toBe(EMPTY[row.algorithm].base64);
    }
  });

  it("accepts both ArrayBuffer and Uint8Array inputs", async () => {
    const bytes = encode("abc");
    const fromView = await computeHashes(bytes, ["SHA-256"]);
    const fromBuffer = await computeHashes(bytes.slice().buffer, ["SHA-256"]);
    expect(fromView[0]?.hex).toBe(SHA256_ABC);
    expect(fromBuffer[0]?.hex).toBe(SHA256_ABC);
  });

  it("respects Uint8Array subarray views", async () => {
    const outer = new Uint8Array([0, 97, 98, 99, 255]);
    const view = outer.subarray(1, 4);
    const [result] = await computeHashes(view, ["SHA-256"]);
    expect(result?.hex).toBe(SHA256_ABC);
  });

  it("emits base64 that decodes back to the hex digest bytes", async () => {
    const [row] = await computeHashes(encode("abc"), ["SHA-512"]);
    expect(row).toBeDefined();
    const decodedHex = Buffer.from(row?.base64 ?? "", "base64").toString("hex");
    expect(decodedHex).toBe(row?.hex);
    expect(row?.base64).toBe(ABC["SHA-512"].base64);
  });

  it("computes every requested algorithm for the default set", async () => {
    const results = await computeHashes(encode("abc"), [...DEFAULT_ALGORITHMS]);
    expect(results.map((row) => row.algorithm)).toEqual(["SHA-256", "SHA-512"]);
    expect(results[0]?.hex).toBe(ABC["SHA-256"].hex);
    expect(results[1]?.hex).toBe(ABC["SHA-512"].hex);
  });

  it("throws HashError when no algorithms are supplied", async () => {
    await expect(computeHashes(encode("abc"), [])).rejects.toThrow(HashError);
  });

  it("throws HashError when Web Crypto rejects an algorithm", async () => {
    await expect(computeHashes(encode("abc"), ["MD5" as HashAlgorithm])).rejects.toThrow(HashError);
  });
});

describe("computeHashes on a 1 MB buffer", () => {
  it("matches Node crypto deterministically for all algorithms", async () => {
    const bytes = new Uint8Array(1024 * 1024);
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = (index * 31 + 7) & 0xff;
    }
    const nodeNames: Record<HashAlgorithm, string> = {
      "SHA-256": "sha256",
      "SHA-512": "sha512",
      "SHA-1": "sha1",
    };
    const results = await computeHashes(bytes, ["SHA-256", "SHA-512", "SHA-1"]);
    for (const result of results) {
      const expectedHex = createHash(nodeNames[result.algorithm]).update(bytes).digest("hex");
      expect(result.hex).toBe(expectedHex);
      expect(result.base64).toBe(Buffer.from(expectedHex, "hex").toString("base64"));
    }
    const repeat = await computeHashes(bytes, ["SHA-256"]);
    expect(repeat[0]?.hex).toBe(results[0]?.hex);
  });
});

describe("checkFileSize", () => {
  it("allows files up to the 100 MB boundary", () => {
    expect(checkFileSize(0)).toBeNull();
    expect(checkFileSize(1024)).toBeNull();
    expect(checkFileSize(MAX_FILE_BYTES)).toBeNull();
  });

  it("rejects 100 MB plus one byte with an explicit memory-backed message", () => {
    const message = checkFileSize(MAX_FILE_BYTES + 1);
    expect(message).not.toBeNull();
    expect(message).toContain("100 MB");
    expect(message).toContain("read into memory");
  });

  it("honors the maxBytes override boundary", () => {
    expect(checkFileSize(100, 100)).toBeNull();
    const message = checkFileSize(101, 100);
    expect(message).not.toBeNull();
    expect(message).toContain("101 B");
    expect(message).toContain("100 B");
  });

  it("rejects invalid byte lengths", () => {
    expect(checkFileSize(-1)).toContain("Could not determine");
    expect(checkFileSize(Number.NaN)).toContain("Could not determine");
    expect(checkFileSize(Number.POSITIVE_INFINITY)).toContain("Could not determine");
  });
});

describe("normalizeExpected", () => {
  it("lowercases and trims a bare hex checksum", () => {
    expect(normalizeExpected(`  ${SHA256_ABC.toUpperCase()}  `)).toBe(SHA256_ABC);
  });

  it("removes internal spaces and tabs", () => {
    expect(normalizeExpected(`${SHA256_ABC.slice(0, 8)} ${SHA256_ABC.slice(8, 16)}\t${SHA256_ABC.slice(16)}`)).toBe(SHA256_ABC);
  });

  it("strips sha256:, sha512:, sha1:, and 0x prefixes", () => {
    expect(normalizeExpected(`sha256:${SHA256_ABC}`)).toBe(SHA256_ABC);
    expect(normalizeExpected(`SHA256: ${SHA256_ABC.toUpperCase()}`)).toBe(SHA256_ABC);
    expect(normalizeExpected(`sha512: ${ABC["SHA-512"].hex}`)).toBe(ABC["SHA-512"].hex);
    expect(normalizeExpected(`sha1:${ABC["SHA-1"].hex}`)).toBe(ABC["SHA-1"].hex);
    expect(normalizeExpected(`0x${SHA256_ABC.toUpperCase()}`)).toBe(SHA256_ABC);
    expect(normalizeExpected(`0X${SHA256_ABC}`)).toBe(SHA256_ABC);
  });

  it("returns an empty string for empty or invalid input", () => {
    expect(normalizeExpected("")).toBe("");
    expect(normalizeExpected("   \t\n")).toBe("");
    expect(normalizeExpected("sha256:")).toBe("");
    expect(normalizeExpected("0x")).toBe("");
    expect(normalizeExpected("zzzz")).toBe("");
    expect(normalizeExpected(`${SHA256_ABC}g`)).toBe("");
    expect(normalizeExpected("sha256:not-hex")).toBe("");
    expect(normalizeExpected("abc def!")).toBe("");
  });
});

describe("compareHash", () => {
  it("matches after normalizing case, spaces, and prefixes", () => {
    const upper = SHA256_ABC.toUpperCase();
    const result = compareHash(`  SHA256: ${upper.slice(0, 16)} ${upper.slice(16)}  `, SHA256_ABC);
    expect(result).toEqual({
      status: "match",
      expectedNormalized: SHA256_ABC,
      actual: SHA256_ABC,
    });
  });

  it("returns mismatch for different hex content or different lengths", () => {
    const wrongLastChar = `${SHA256_ABC.slice(0, -1)}0`;
    expect(compareHash(wrongLastChar, SHA256_ABC).status).toBe("mismatch");
    const shortValidHex = ABC["SHA-1"].hex;
    const shortResult = compareHash(shortValidHex, SHA256_ABC);
    expect(shortResult.status).toBe("mismatch");
    expect(shortResult.expectedNormalized).toBe(shortValidHex);
  });

  it("flags invalid-expected for non-hex or prefix-only input", () => {
    expect(compareHash("sha256:not-hex!", SHA256_ABC)).toEqual({
      status: "invalid-expected",
      expectedNormalized: "",
      actual: SHA256_ABC,
    });
    expect(compareHash("sha256:", SHA256_ABC).status).toBe("invalid-expected");
    expect(compareHash("0x", SHA256_ABC).status).toBe("invalid-expected");
  });

  it("flags empty-expected for blank input", () => {
    expect(compareHash("", SHA256_ABC)).toEqual({
      status: "empty-expected",
      expectedNormalized: "",
      actual: SHA256_ABC,
    });
    expect(compareHash("   ", SHA256_ABC).status).toBe("empty-expected");
  });

  it("normalizes the actual digest casing", () => {
    const result = compareHash(SHA256_ABC, SHA256_ABC.toUpperCase());
    expect(result.status).toBe("match");
    expect(result.actual).toBe(SHA256_ABC);
  });
});

describe("formatBytes", () => {
  it("formats common sizes and ignores invalid values", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(1024)).toBe("1 KB");
    expect(formatBytes(MAX_FILE_BYTES)).toBe("100 MB");
    expect(formatBytes(-5)).toBe("Unknown size");
    expect(formatBytes(Number.NaN)).toBe("Unknown size");
  });
});
