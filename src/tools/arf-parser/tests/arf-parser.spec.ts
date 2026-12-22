import { describe, expect, it } from "vitest";
import { arfToCsv, parseArf, type ArfParseResult } from "../engine/arf";

const ARF_FIXTURE = [
  'Content-Type: multipart/report; report-type=feedback-report; boundary="----=_ARF_001"',
  "MIME-Version: 1.0",
  "",
  "This is a MIME-encapsulated abuse report.",
  "",
  "------=_ARF_001",
  "Content-Type: text/plain; charset=UTF-8",
  "",
  "This is an abuse report for a message received from IP 192.0.2.45.",
  "------=_ARF_001",
  "Content-Type: message/feedback-report",
  "",
  "Feedback-Type: abuse",
  "User-Agent: ExampleISP-FBL/2.1",
  "Original-Mail-From: <sender@example.com>",
  "Original-Rcpt-To: <alice@example.net>",
  "Original-Rcpt-To: <bob@example.org>",
  "Arrival-Date: Wed, 09 Dec 2026 10:15:00 +0000",
  "Source-IP: 192.0.2.45",
  "Reported-Domain: example.com",
  "Authentication-Results: mx.example.net; spf=pass smtp.mailfrom=example.com; dkim=pass header.d=example.com",
  "Removal-Recipient: removal@example.net",
  "------=_ARF_001",
  "Content-Type: message/rfc822",
  "",
  "Subject: Your account statement",
  "Message-ID: <msg-20261209@example.com>",
  "From: Example Sender <sender@example.com>",
  "To: Alice <alice@example.net>",
  "Date: Tue, 08 Dec 2026 09:30:00 +0000",
  "",
  "Hello Alice, this is the original message body.",
  "------=_ARF_001--",
  "",
].join("\r\n");

describe("parseArf", () => {
  it("parses a full multipart/report with feedback fields, recipients and original message headers", () => {
    const result = parseArf(ARF_FIXTURE);

    expect(result.isInconclusive).toBe(false);
    expect(result.message).toBe("Parsed an ARF feedback report.");
    expect(result.report.warnings).toEqual([]);
    expect(result.report.inconclusive).toBe(false);
    expect(result.report.feedbackType).toBe("abuse");
    expect(result.report.userAgent).toBe("ExampleISP-FBL/2.1");
    expect(result.report.originalMailFrom).toBe("<sender@example.com>");
    expect(result.report.originalRcptTo).toEqual([
      "<alice@example.net>",
      "<bob@example.org>",
    ]);
    expect(result.report.arrivalDate).toBe("Wed, 09 Dec 2026 10:15:00 +0000");
    expect(result.report.sourceIp).toBe("192.0.2.45");
    expect(result.report.reportedDomain).toBe("example.com");
    expect(result.report.authenticationResults).toBe(
      "mx.example.net; spf=pass smtp.mailfrom=example.com; dkim=pass header.d=example.com",
    );
    expect(result.report.removalRecipient).toBe("removal@example.net");
    expect(result.report.originalMessage).toMatchObject({
      Subject: "Your account statement",
      "Message-ID": "<msg-20261209@example.com>",
      From: "Example Sender <sender@example.com>",
      To: "Alice <alice@example.net>",
      Date: "Tue, 08 Dec 2026 09:30:00 +0000",
    });
    expect(result.rows).toContainEqual({
      label: "Original-Rcpt-To",
      value: "<alice@example.net>, <bob@example.org>",
    });
  });

  it("preserves an unrecognized Feedback-Type and adds a warning", () => {
    const result = parseArf(
      ARF_FIXTURE.replace("Feedback-Type: abuse", "Feedback-Type: x-custom-type"),
    );

    expect(result.report.feedbackType).toBe("x-custom-type");
    expect(result.report.warnings).toContain("Unrecognized feedback type: x-custom-type");
    expect(result.isInconclusive).toBe(false);
  });

  it("marks malformed input as inconclusive without throwing", () => {
    const parse = () => parseArf("This is not an ARF report.\n\nJust some random text.");

    expect(parse).not.toThrow();
    const result = parse();
    expect(result.isInconclusive).toBe(true);
    expect(result.message).toBe(
      "This does not look like a standard ARF feedback report.",
    );
    expect(result.report.feedbackType).toBe("");
  });
});

describe("arfToCsv", () => {
  it("quotes fields and escapes embedded quotes", () => {
    const base = parseArf(ARF_FIXTURE);
    const result: ArfParseResult = {
      ...base,
      rows: [
        { label: "Subject", value: 'He said "hello", then left' },
        { label: "Empty", value: "" },
      ],
    };

    expect(arfToCsv(result)).toBe(
      '"Field","Value"\r\n' +
        '"Subject","He said ""hello"", then left"\r\n' +
        '"Empty",""\r\n' +
        '"Status","parsed"',
    );
    expect(arfToCsv(base)).toContain('"<alice@example.net>, <bob@example.org>"');
    expect(arfToCsv({ ...base, isInconclusive: true })).toContain(
      '"Status","inconclusive"',
    );
  });
});