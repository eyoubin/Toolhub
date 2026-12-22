import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  verifyWebhookSignature,
  type WebhookScheme,
} from "../engine/verify";

const PAYLOAD = "{}";
const SECRET = "whsec_test_123";
const WRONG_SECRET = "whsec_wrong_test_456";
const TIMESTAMP = 1_700_000_000;

type MatrixCase = {
  scheme: WebhookScheme;
  signedPayload: string;
  nodeAlgorithm: "sha256" | "sha1";
  encoding: "hex" | "base64";
  header: (digest: string) => string;
  malformed: string;
};

const cases: readonly MatrixCase[] = [
  {
    scheme: "stripe",
    signedPayload: `${TIMESTAMP}.${PAYLOAD}`,
    nodeAlgorithm: "sha256",
    encoding: "hex",
    header: (digest) => `t=${TIMESTAMP},v1=${digest}`,
    malformed: `t=${TIMESTAMP},v1=not-hex`,
  },
  {
    scheme: "github",
    signedPayload: PAYLOAD,
    nodeAlgorithm: "sha256",
    encoding: "hex",
    header: (digest) => `sha256=${digest}`,
    malformed: "sha256=not-hex",
  },
  {
    scheme: "shopify",
    signedPayload: PAYLOAD,
    nodeAlgorithm: "sha256",
    encoding: "base64",
    header: (digest) => digest,
    malformed: "not base64!",
  },
  {
    scheme: "generic-hmac-sha256",
    signedPayload: PAYLOAD,
    nodeAlgorithm: "sha256",
    encoding: "hex",
    header: (digest) => digest,
    malformed: "not-hex",
  },
  {
    scheme: "generic-hmac-sha1",
    signedPayload: PAYLOAD,
    nodeAlgorithm: "sha1",
    encoding: "hex",
    header: (digest) => digest,
    malformed: "not-hex",
  },
];

function nodeDigest(testCase: MatrixCase, secret: string): string {
  return createHmac(testCase.nodeAlgorithm, secret)
    .update(testCase.signedPayload, "utf8")
    .digest(testCase.encoding);
}

for (const testCase of cases) {
  describe(`${testCase.scheme} verification matrix`, () => {
    it("accepts the correct Node-computed signature", async () => {
      const digest = nodeDigest(testCase, SECRET);
      const result = await verifyWebhookSignature({
        payload: PAYLOAD,
        secret: SECRET,
        scheme: testCase.scheme,
        signatureHeader: testCase.header(digest),
        nowSeconds: TIMESTAMP + 120,
      });
      expect(result.match).toBe(true);
      expect(result.status).toBe("match");
      expect(result.digest).toBe(digest);
      expect(result.error).toBeNull();
      if (testCase.scheme === "stripe") {
        expect(result.timestamp?.ageSeconds).toBe(120);
        expect(result.timestamp?.status).toBe("fresh");
      }
    });

    it("rejects a signature made with a different fake secret", async () => {
      const wrong = nodeDigest(testCase, WRONG_SECRET);
      const result = await verifyWebhookSignature({
        payload: PAYLOAD,
        secret: SECRET,
        scheme: testCase.scheme,
        signatureHeader: testCase.header(wrong),
        nowSeconds: TIMESTAMP + 120,
      });
      expect(result.match).toBe(false);
      expect(result.status).toBe("mismatch");
      expect(result.digest).toBe(nodeDigest(testCase, SECRET));
    });

    it("returns a precise malformed-header result", async () => {
      const result = await verifyWebhookSignature({
        payload: PAYLOAD,
        secret: SECRET,
        scheme: testCase.scheme,
        signatureHeader: testCase.malformed,
        nowSeconds: TIMESTAMP + 120,
      });
      expect(result.match).toBe(false);
      expect(result.status).toBe("invalid");
      expect(result.error?.message.length).toBeGreaterThan(0);
    });

    it("warns but still verifies an empty secret", async () => {
      const digest = nodeDigest(testCase, "");
      const result = await verifyWebhookSignature({
        payload: PAYLOAD,
        secret: "",
        scheme: testCase.scheme,
        signatureHeader: testCase.header(digest),
        nowSeconds: TIMESTAMP + 120,
      });
      expect(result.match).toBe(true);
      expect(result.warnings.map((warning) => warning.code)).toContain("empty-secret");
      expect(result.digest).toBe(digest);
    });
  });
}