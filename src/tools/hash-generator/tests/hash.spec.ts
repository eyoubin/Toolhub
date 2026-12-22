import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { digest, encodeText, hmac, md5 } from "../engine/hash";

describe("md5 (RFC 1321 vectors)", () => {
  it("matches the reference digests", () => {
    expect(md5(encodeText(""))).toBe("d41d8cd98f00b204e9800998ecf8427e");
    expect(md5(encodeText("a"))).toBe("0cc175b9c0f1b6a831c399e269772661");
    expect(md5(encodeText("abc"))).toBe("900150983cd24fb0d6963f7d28e17f72");
    expect(md5(encodeText("message digest"))).toBe("f96b697d7cb7938d525a2f31aaf161d0");
    expect(md5(encodeText("abcdefghijklmnopqrstuvwxyz"))).toBe("c3fcd3d76192e4007dfb496cca67e13b");
  });

  it("matches Node's crypto across padding boundaries", () => {
    for (const length of [0, 1, 55, 56, 57, 63, 64, 65, 119, 120, 1000]) {
      const bytes = new Uint8Array(length).map((_, i) => (i * 31 + 7) & 0xff);
      const expected = createHash("md5").update(bytes).digest("hex");
      expect(md5(bytes), `length ${length}`).toBe(expected);
    }
  });
});

describe("digest", () => {
  it("produces SHA-256 of 'abc'", async () => {
    expect(await digest("SHA-256", encodeText("abc"))).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });

  it("produces SHA-1 of 'abc'", async () => {
    expect(await digest("SHA-1", encodeText("abc"))).toBe("a9993e364706816aba3e25717850c26c9cd0d89d");
  });
});

describe("hmac", () => {
  it("matches RFC 4231 test case 2 for HMAC-SHA-256", async () => {
    const key = encodeText("Jefe");
    const data = encodeText("what do ya want for nothing?");
    expect(await hmac("SHA-256", key, data)).toBe(
      "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843",
    );
  });

  it("refuses HMAC-MD5 explicitly", async () => {
    await expect(hmac("MD5", encodeText("k"), encodeText("d"))).rejects.toThrow();
  });
});
