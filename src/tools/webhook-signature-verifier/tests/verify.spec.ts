import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  computeHmacDigest,
  parseSignatureHeader,
  timingSafeEqual,
  verifyWebhookSignature,
  type ParsedWebhookSignature,
  type SignatureParseResult,
  type WebhookScheme,
} from "../engine/verify";

const PAYLOAD = "{}";
const SECRET = "whsec_test_123";
const STRIPE_TIMESTAMP = 1_700_000_000;

type NodeAlgorithm = "sha256" | "sha1";
type DigestEncoding = "hex" | "base64";

function nodeHmac(
  algorithm: NodeAlgorithm,
  secret: string,
  data: string,
  encoding: DigestEncoding = "hex",
): string {
  return createHmac(algorithm, secret).update(data, "utf8").digest(encoding);
}

function expectParsed(result: SignatureParseResult): ParsedWebhookSignature {
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe("computeHmacDigest", () => {
  it("matches Node crypto for HMAC-SHA256 hex", async () => {
    const expected = nodeHmac("sha256", SECRET, PAYLOAD);
    await expect(computeHmacDigest("SHA-256", SECRET, PAYLOAD, "hex")).resolves.toBe(expected);
  });

  it("matches Node crypto for HMAC-SHA1 hex", async () => {
    const expected = nodeHmac("sha1", SECRET, PAYLOAD);
    await expect(computeHmacDigest("SHA-1", SECRET, PAYLOAD, "hex")).resolves.toBe(expected);
  });

  it("matches Node crypto for HMAC-SHA256 base64", async () => {
    const expected = nodeHmac("sha256", SECRET, PAYLOAD, "base64");
    await expect(computeHmacDigest("SHA-256", SECRET, PAYLOAD, "base64")).resolves.toBe(expected);
  });
});

describe("parseSignatureHeader", () => {
  it("parses Stripe t= and v1= fields while ignoring unrelated fields", () => {
    const parsed = expectParsed(
      parseSignatureHeader("stripe", "v0=legacy, t=1700000000, v1=aabbcc"),
    );
    expect(parsed.scheme).toBe("stripe");
    expect(parsed.algorithm).toBe("SHA-256");
    expect(parsed.encoding).toBe("hex");
    expect(parsed.signatures).toEqual(["aabbcc"]);
    expect(parsed.timestamp).toEqual({ raw: "1700000000", unixSeconds: 1700000000 });
  });

  it("parses GitHub sha256 and legacy sha1 prefixes", () => {
    const sha256 = expectParsed(parseSignatureHeader("github", "sha256=AABB"));
    expect(sha256.algorithm).toBe("SHA-256");
    expect(sha256.signatures).toEqual(["aabb"]);

    const sha1 = expectParsed(parseSignatureHeader("github", "sha1=CCDD"));
    expect(sha1.algorithm).toBe("SHA-1");
    expect(sha1.signatures).toEqual(["ccdd"]);
  });

  it("reports precise errors for malformed provider headers", () => {
    const cases: readonly { scheme: WebhookScheme; header: string; code: string }[] = [
      { scheme: "stripe", header: "v1=aabb", code: "stripe-missing-timestamp" },
      { scheme: "stripe", header: "t=1700000000", code: "stripe-missing-v1" },
      { scheme: "stripe", header: "t=soon,v1=aabb", code: "stripe-invalid-timestamp" },
      { scheme: "stripe", header: "t=1700000000,v1=xyz", code: "stripe-invalid-v1" },
      { scheme: "github", header: "sha512=aabb", code: "github-unsupported-algorithm" },
      { scheme: "github", header: "aabb", code: "github-invalid-format" },
      { scheme: "github", header: "sha256=xyz", code: "github-invalid-hex" },
      { scheme: "shopify", header: "not base64!", code: "shopify-invalid-base64" },
      { scheme: "generic-hmac-sha256", header: "abc", code: "generic-invalid-hex" },
      { scheme: "generic-hmac-sha1", header: "", code: "signature-header-empty" },
    ];

    for (const testCase of cases) {
      const parsed = parseSignatureHeader(testCase.scheme, testCase.header);
      expect(parsed.ok, `${testCase.scheme}: ${testCase.header}`).toBe(false);
      if (!parsed.ok) expect(parsed.error.code).toBe(testCase.code);
    }
  });
});

describe("verifyWebhookSignature", () => {
  it("verifies the Stripe t= signed-payload format and returns the full digest", async () => {
    const expected = nodeHmac("sha256", SECRET, `${STRIPE_TIMESTAMP}.${PAYLOAD}`);
    const result = await verifyWebhookSignature({
      payload: PAYLOAD,
      secret: SECRET,
      scheme: "stripe",
      signatureHeader: `t=${STRIPE_TIMESTAMP},v1=${expected}`,
      nowSeconds: STRIPE_TIMESTAMP + 120,
    });

    expect(result.status).toBe("match");
    expect(result.match).toBe(true);
    expect(result.scheme).toBe("stripe");
    expect(result.algorithm).toBe("SHA-256");
    expect(result.encoding).toBe("hex");
    expect(result.digest).toBe(expected);
    expect(result.digest).toHaveLength(64);
    expect(result.formattedDigest).toBe(`v1=${expected}`);
    expect(result.timestamp).toEqual({
      unixSeconds: STRIPE_TIMESTAMP,
      ageSeconds: 120,
      toleranceSeconds: 300,
      status: "fresh",
      old: false,
    });
    expect(result.warnings).toEqual([]);
  });

  it("accepts any matching v1 value when Stripe sends multiple signatures", async () => {
    const expected = nodeHmac("sha256", SECRET, `${STRIPE_TIMESTAMP}.${PAYLOAD}`);
    const result = await verifyWebhookSignature({
      payload: PAYLOAD,
      secret: SECRET,
      scheme: "stripe",
      signatureHeader: `t=${STRIPE_TIMESTAMP},v1=${"00".repeat(32)},v1=${expected}`,
      nowSeconds: STRIPE_TIMESTAMP,
    });
    expect(result.match).toBe(true);
    expect(result.providedSignatures).toHaveLength(2);
  });

  it("marks an old but valid Stripe signature as a timestamp warning", async () => {
    const expected = nodeHmac("sha256", SECRET, `${STRIPE_TIMESTAMP}.${PAYLOAD}`);
    const result = await verifyWebhookSignature({
      payload: PAYLOAD,
      secret: SECRET,
      scheme: "stripe",
      signatureHeader: `t=${STRIPE_TIMESTAMP},v1=${expected}`,
      nowSeconds: STRIPE_TIMESTAMP + 400,
    });

    expect(result.match).toBe(true);
    expect(result.status).toBe("old-timestamp");
    expect(result.timestamp?.ageSeconds).toBe(400);
    expect(result.timestamp?.old).toBe(true);
    expect(result.warnings.map((warning) => warning.code)).toContain("old-timestamp");
  });

  it("verifies the signature before applying the old-timestamp warning", async () => {
    const expected = nodeHmac("sha256", SECRET, `${STRIPE_TIMESTAMP}.${PAYLOAD}`);
    const wrong = nodeHmac("sha256", "whsec_wrong_test", `${STRIPE_TIMESTAMP}.${PAYLOAD}`);
    const result = await verifyWebhookSignature({
      payload: PAYLOAD,
      secret: SECRET,
      scheme: "stripe",
      signatureHeader: `t=${STRIPE_TIMESTAMP},v1=${wrong}`,
      nowSeconds: STRIPE_TIMESTAMP + 400,
    });

    expect(expected).not.toBe(wrong);
    expect(result.match).toBe(false);
    expect(result.status).toBe("mismatch");
    expect(result.timestamp?.old).toBe(true);
    expect(result.warnings.map((warning) => warning.code)).not.toContain("old-timestamp");
  });

  it("verifies a GitHub sha256= signature", async () => {
    const expected = nodeHmac("sha256", SECRET, PAYLOAD);
    const result = await verifyWebhookSignature({
      payload: PAYLOAD,
      secret: SECRET,
      scheme: "github",
      signatureHeader: `sha256=${expected}`,
    });

    expect(result.match).toBe(true);
    expect(result.status).toBe("match");
    expect(result.algorithm).toBe("SHA-256");
    expect(result.formattedDigest).toBe(`sha256=${expected}`);
    expect(result.digest).toHaveLength(64);
  });

  it("verifies a legacy GitHub sha1= signature", async () => {
    const expected = nodeHmac("sha1", SECRET, PAYLOAD);
    const result = await verifyWebhookSignature({
      payload: PAYLOAD,
      secret: SECRET,
      scheme: "github",
      signatureHeader: `sha1=${expected}`,
    });

    expect(result.match).toBe(true);
    expect(result.algorithm).toBe("SHA-1");
    expect(result.formattedDigest).toBe(`sha1=${expected}`);
    expect(result.digest).toHaveLength(40);
  });

  it("fails GitHub verification with a wrong secret", async () => {
    const provided = nodeHmac("sha256", "whsec_wrong_test", PAYLOAD);
    const result = await verifyWebhookSignature({
      payload: PAYLOAD,
      secret: SECRET,
      scheme: "github",
      signatureHeader: `sha256=${provided}`,
    });

    expect(result.match).toBe(false);
    expect(result.status).toBe("mismatch");
    expect(result.digest).toBe(nodeHmac("sha256", SECRET, PAYLOAD));
    expect(result.error).toBeNull();
  });

  it("verifies a Shopify base64 HMAC-SHA256 signature", async () => {
    const expected = nodeHmac("sha256", SECRET, PAYLOAD, "base64");
    const result = await verifyWebhookSignature({
      payload: PAYLOAD,
      secret: SECRET,
      scheme: "shopify",
      signatureHeader: expected,
    });

    expect(result.match).toBe(true);
    expect(result.encoding).toBe("base64");
    expect(result.digest).toBe(expected);
    expect(result.digest).toHaveLength(44);
    expect(result.formattedDigest).toBe(expected);
  });

  it("verifies generic HMAC-SHA256 hex", async () => {
    const expected = nodeHmac("sha256", SECRET, PAYLOAD);
    const result = await verifyWebhookSignature({
      payload: PAYLOAD,
      secret: SECRET,
      scheme: "generic-hmac-sha256",
      signatureHeader: expected.toUpperCase(),
    });

    expect(result.match).toBe(true);
    expect(result.algorithm).toBe("SHA-256");
    expect(result.providedSignatures).toEqual([expected]);
    expect(result.digest).toBe(expected);
  });

  it("verifies generic HMAC-SHA1 hex", async () => {
    const expected = nodeHmac("sha1", SECRET, PAYLOAD);
    const result = await verifyWebhookSignature({
      payload: PAYLOAD,
      secret: SECRET,
      scheme: "generic-hmac-sha1",
      signatureHeader: expected,
    });

    expect(result.match).toBe(true);
    expect(result.algorithm).toBe("SHA-1");
    expect(result.digest).toHaveLength(40);
  });

  it("computes HMAC for an empty payload", async () => {
    const expected = nodeHmac("sha256", SECRET, "");
    const result = await verifyWebhookSignature({
      payload: "",
      secret: SECRET,
      scheme: "generic-hmac-sha256",
      signatureHeader: expected,
    });
    expect(result.match).toBe(true);
    expect(result.warnings).toEqual([]);
  });

  it("returns an empty-secret warning without blocking a valid HMAC", async () => {
    const expected = nodeHmac("sha256", "", PAYLOAD);
    const result = await verifyWebhookSignature({
      payload: PAYLOAD,
      secret: "",
      scheme: "generic-hmac-sha256",
      signatureHeader: expected,
    });

    expect(result.match).toBe(true);
    expect(result.status).toBe("match");
    expect(result.warnings.map((warning) => warning.code)).toEqual(["empty-secret"]);
  });

  it("fails length-mismatched signatures without throwing", async () => {
    const shortHex = "abcd";
    const stripeDigest = nodeHmac("sha256", SECRET, `${STRIPE_TIMESTAMP}.${PAYLOAD}`);
    const stripe = await verifyWebhookSignature({
      payload: PAYLOAD,
      secret: SECRET,
      scheme: "stripe",
      signatureHeader: `t=${STRIPE_TIMESTAMP},v1=${shortHex}`,
      nowSeconds: STRIPE_TIMESTAMP,
    });
    expect(stripe.match).toBe(false);
    expect(stripe.status).toBe("mismatch");
    expect(stripe.digest).toBe(stripeDigest);

    const shopify = await verifyWebhookSignature({
      payload: PAYLOAD,
      secret: SECRET,
      scheme: "shopify",
      signatureHeader: "AAEC",
    });
    expect(shopify.match).toBe(false);
    expect(shopify.status).toBe("mismatch");
    expect(shopify.digest).toHaveLength(44);

    const generic = await verifyWebhookSignature({
      payload: PAYLOAD,
      secret: SECRET,
      scheme: "generic-hmac-sha256",
      signatureHeader: shortHex,
    });
    expect(generic.match).toBe(false);
    expect(generic.status).toBe("mismatch");
  });

  it("returns invalid results for malformed headers instead of throwing", async () => {
    const malformed: readonly { scheme: WebhookScheme; header: string }[] = [
      { scheme: "stripe", header: "t=1700000000" },
      { scheme: "github", header: "sha512=aabb" },
      { scheme: "shopify", header: "%%%" },
      { scheme: "generic-hmac-sha1", header: "not hex" },
    ];

    for (const testCase of malformed) {
      const result = await verifyWebhookSignature({
        payload: PAYLOAD,
        secret: SECRET,
        scheme: testCase.scheme,
        signatureHeader: testCase.header,
      });
      expect(result.status).toBe("invalid");
      expect(result.match).toBe(false);
      expect(result.error?.message.length).toBeGreaterThan(0);
      expect(result.digest).toBe("");
    }
  });
});

describe("timingSafeEqual", () => {
  it("accepts identical strings", () => {
    expect(timingSafeEqual("abc123", "abc123")).toBe(true);
  });

  it("rejects same-length differences", () => {
    expect(timingSafeEqual("abc123", "abc124")).toBe(false);
  });

  it("rejects different lengths without throwing", () => {
    expect(() => timingSafeEqual("abc", "abcd")).not.toThrow();
    expect(timingSafeEqual("abc", "abcd")).toBe(false);
  });
});

