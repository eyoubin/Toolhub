import { describe, expect, it } from "vitest";
import { scanSecrets } from "../engine/scan";

describe("scanSecrets", () => {
  it("detects and masks AWS access key IDs", () => {
    const awsKey = "AKIAIOSFODNN7EXAMPLE";
    const result = scanSecrets(awsKey);

    expect(result.findings.some((finding) => finding.rule === "aws-access-key-id")).toBe(true);
    expect(JSON.stringify(result)).not.toContain(awsKey);
  });

  it("detects GitHub tokens", () => {
    const token = `ghp_${"a1".repeat(18)}`;
    const result = scanSecrets(token);

    expect(result.findings.some((finding) => finding.rule === "github-token")).toBe(true);
  });

  it("detects and masks generic API assignments", () => {
    const value = "sk_test_FAKEKEY1234567890abcd";
    const result = scanSecrets(`api_key = "${value}"`);

    expect(result.findings.some((finding) => finding.rule === "api-assignment")).toBe(true);
    expect(JSON.stringify(result)).not.toContain(value);
  });

  it("ignores documented placeholder values", () => {
    const inputs = [
      'api_key = "your-api-key-here"',
      'password = "${DB_PASSWORD}"',
      "token: process.env.API_TOKEN",
    ];

    for (const input of inputs) {
      const result = scanSecrets(input);
      expect(result.findings).toHaveLength(0);
    }
  });

  it("detects private key block headers", () => {
    const result = scanSecrets("-----BEGIN PRIVATE KEY-----");

    expect(result.findings.some((finding) => finding.rule === "private-key")).toBe(true);
  });

  it("detects and masks connection-string passwords", () => {
    const password = "SuperSecret123!";
    const result = scanSecrets(`Server=db;User Id=app;Password=${password}`);
    const finding = result.findings.find((item) => item.rule === "connection-password");

    expect(finding).toBeDefined();
    expect(finding?.value).not.toBe(password);
    expect(finding?.value).toContain("*");
    expect(JSON.stringify(result)).not.toContain(password);
  });

  it("detects JSON Web Tokens", () => {
    const header = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9";
    const payload = "eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4ifQ";
    const signature = "SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c";
    const jwt = [header, payload, signature].join(".");
    const result = scanSecrets(`Authorization: Bearer ${jwt}`);

    expect(result.findings.some((finding) => finding.rule === "jwt")).toBe(true);
  });

  it("detects high-entropy tokens only when enabled", () => {
    const token = "aB3xK9pQ7vR2tY8uI4oL6mN1";
    const enabled = scanSecrets(token);
    const disabled = scanSecrets(token, { detectHighEntropy: false });

    expect(enabled.findings.some((finding) => finding.rule === "high-entropy")).toBe(true);
    expect(disabled.findings).toHaveLength(0);
  });

  it("reports accurate line and column with masked context", () => {
    const awsKey = "AKIAIOSFODNN7EXAMPLE";
    const result = scanSecrets(`first line
    ${awsKey}`, { detectHighEntropy: false });
    const finding = result.findings[0];

    expect(finding).toMatchObject({
      rule: "aws-access-key-id",
      line: 2,
      column: 5,
      length: awsKey.length,
    });
    expect(finding?.context).toContain(finding?.value);
    expect(finding?.context).not.toContain(awsKey);
  });

  it("caps returned findings while preserving the total", () => {
    const keys = Array.from(
      { length: 5 },
      (_, index) => `AKIA${String(index + 1).padStart(16, "0")}`,
    );
    const result = scanSecrets(keys.join("\n"), {
      maxFindings: 2,
      detectHighEntropy: false,
    });

    expect(result.total).toBe(5);
    expect(result.findings).toHaveLength(2);
    expect(result.truncated).toBe(true);
    expect(result.message).toContain("Showing the first 2");
  });

  it("reports clean input", () => {
    const result = scanSecrets("const answer = 42;\nEverything is fine.");

    expect(result.message.startsWith("No likely secrets found")).toBe(true);
    expect(result.findings).toEqual([]);
  });

  it("does not mutate the input", () => {
    const input = 'api_key = "sk_test_FAKEKEY1234567890abcd"';
    const original = input;

    scanSecrets(input);

    expect(input).toBe(original);
  });
});