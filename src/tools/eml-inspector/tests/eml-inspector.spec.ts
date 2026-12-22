import { describe, expect, it } from "vitest";
import { parseEml } from "../engine/eml";

const SAMPLE = [
  "From: Alice Example <alice@example.com>",
  "To: Bob <bob@example.net>, carol@example.org",
  "Cc: Dan <dan@example.com>",
  "Subject: Test message",
  "Date: Mon, 18 Nov 2026 10:40:00 +0000",
  "Message-ID: <abc123@example.com>",
  "Received: from mail.example.com (mail.example.com [192.0.2.1]) by mx.example.net with ESMTPS id abc; Mon, 18 Nov 2026 10:40:05 +0000",
  "Received: from app.internal by mail.example.com with SMTP; Mon, 18 Nov 2026 10:40:01 +0000",
  "Authentication-Results: mx.example.net; spf=pass smtp.mailfrom=example.com; dkim=pass header.d=example.com; dmarc=pass header.from=example.com",
  "MIME-Version: 1.0",
  'Content-Type: multipart/mixed; boundary="BOUND"',
  "",
  "--BOUND",
  "Content-Type: text/plain; charset=utf-8",
  "",
  "Hello world",
  "--BOUND",
  "Content-Type: text/html; charset=utf-8",
  "",
  "<html><body><script>alert(1)</script><p>Hi</p></body></html>",
  "--BOUND",
  "Content-Type: application/pdf; name=\"invoice.pdf\"",
  "Content-Disposition: attachment; filename=\"invoice.pdf\"",
  "Content-Transfer-Encoding: base64",
  "",
  "JVBERi0xLjQK",
  "--BOUND--",
].join("\r\n");

describe("parseEml", () => {
  it("parses addressing headers", () => {
    const parsed = parseEml(SAMPLE);
    expect(parsed.from).toEqual([{ name: "Alice Example", email: "alice@example.com" }]);
    expect(parsed.to).toEqual([
      { name: "Bob", email: "bob@example.net" },
      { name: "", email: "carol@example.org" },
    ]);
    expect(parsed.cc[0]?.email).toBe("dan@example.com");
    expect(parsed.subject).toBe("Test message");
    expect(parsed.messageId).toBe("<abc123@example.com>");
  });

  it("preserves Received order and extracts hops", () => {
    const parsed = parseEml(SAMPLE);
    expect(parsed.received).toHaveLength(2);
    expect(parsed.received[0]?.from).toBe("mail.example.com");
    expect(parsed.received[0]?.by).toBe("mx.example.net");
    expect(parsed.received[0]?.with).toBe("ESMTPS");
    expect(parsed.received[1]?.from).toBe("app.internal");
  });

  it("extracts authentication results", () => {
    const parsed = parseEml(SAMPLE);
    expect(parsed.authenticationResults.map((item) => `${item.method}=${item.result}`)).toEqual([
      "spf=pass",
      "dkim=pass",
      "dmarc=pass",
    ]);
    expect(parsed.authenticationResults[0]?.domain).toBe("example.com");
  });

  it("separates text, html source, and attachments", () => {
    const parsed = parseEml(SAMPLE);
    expect(parsed.text).toBe("Hello world");
    expect(parsed.html).toContain("<script>alert(1)</script>");
    expect(parsed.attachments).toHaveLength(1);
    expect(parsed.attachments[0]).toMatchObject({
      filename: "invoice.pdf",
      contentType: "application/pdf",
    });
    expect(parsed.attachments[0]?.size).toBeGreaterThan(0);
  });

  it("decodes base64 text parts", () => {
    const eml = [
      "Content-Type: multipart/alternative; boundary=B",
      "",
      "--B",
      "Content-Type: text/plain",
      "Content-Transfer-Encoding: base64",
      "",
      "SGVsbG8gd29ybGQ=",
      "--B--",
    ].join("\r\n");
    expect(parseEml(eml).text).toBe("Hello world");
  });

  it("decodes quoted-printable soft breaks", () => {
    const eml = [
      "Content-Type: text/plain; charset=utf-8",
      "Content-Transfer-Encoding: quoted-printable",
      "",
      "Hello=20world=",
      "!",
    ].join("\r\n");
    expect(parseEml(eml).text).toBe("Hello world!");
  });

  it("handles malformed input without throwing", () => {
    expect(() => parseEml("not an email at all")).not.toThrow();
    expect(parseEml("").text).toBe("");
    expect(parseEml("").attachments).toEqual([]);
  });
});