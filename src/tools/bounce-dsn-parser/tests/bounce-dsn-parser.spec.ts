import { describe, expect, it } from "vitest";
import {
  MAX_INPUT_BYTES,
  classifyStatus,
  inputByteLength,
  normalizeAction,
  parseDsn,
  type DsnReport,
  type DsnReportResult,
} from "../engine";

function expectParsed(result: DsnReportResult): DsnReport {
  expect(result.state).toBe("parsed");
  if (result.state !== "parsed") {
    throw new Error("Expected parsed result but got " + result.state);
  }
  return result.report;
}

function multipartDsn(deliveryStatus: string, textPlain = "Delivery status notification."): string {
  return [
    "From: Mail Delivery Subsystem <MAILER-DAEMON@mx.example.net>",
    "To: sender@example.com",
    "Subject: Delivery Status Notification",
    "MIME-Version: 1.0",
    'Content-Type: multipart/report; report-type=delivery-status; boundary="bnd_test"',
    "",
    "--bnd_test",
    "Content-Type: text/plain; charset=us-ascii",
    "",
    textPlain,
    "",
    "--bnd_test",
    "Content-Type: message/delivery-status",
    "",
    deliveryStatus,
    "",
    "--bnd_test--",
  ].join("\r\n");
}

const SINGLE_FAILURE_RAW = [
  "From: Mail Delivery Subsystem <MAILER-DAEMON@mx.example.net>",
  "To: sender@example.com",
  "Subject: Delivery Status Notification (Failure)",
  "Date: Thu, 17 Dec 2026 12:00:00 +0000",
  "MIME-Version: 1.0",
  'Content-Type: multipart/report; report-type=delivery-status; boundary="bnd_123"',
  "",
  "--bnd_123",
  "Content-Type: text/plain; charset=us-ascii",
  "",
  "Your message could not be delivered to one or more recipients.",
  "",
  "--bnd_123",
  "Content-Type: message/delivery-status",
  "",
  "Reporting-MTA: dns; mx.example.net",
  "Arrival-Date: Thu, 17 Dec 2026 11:59:00 +0000",
  "",
  "Final-Recipient: rfc822; a@example.com",
  "Action: failed",
  "Status: 5.1.1",
  "Remote-MTA: dns; mx.example.org",
  "Last-Attempt-Date: Thu, 17 Dec 2026 12:00:00 +0000",
  "Diagnostic-Code: smtp;",
  " 550 5.1.1 <a@example.com>: Recipient address rejected",
  "",
  "--bnd_123--",
  "",
].join("\r\n");

describe("bounce-dsn-parser engine", () => {
  it("parses a standard multipart/report failure with exact recipient fields", () => {
    const report = expectParsed(parseDsn(SINGLE_FAILURE_RAW));

    expect(report.reportingMta).toBe("dns; mx.example.net");
    expect(report.arrivalDate).toBe("Thu, 17 Dec 2026 11:59:00 +0000");
    expect(report.recipients).toHaveLength(1);
    expect(report.recipients[0]).toEqual({
      recipient: "a@example.com",
      originalRecipient: null,
      action: "failed",
      rawAction: "failed",
      status: "5.1.1",
      severity: "permanent",
      category: "Bad destination mailbox address",
      suggestedFix:
        "Verify the recipient address and confirm the mailbox exists before resending.",
      diagnosticCode: "smtp; 550 5.1.1 <a@example.com>: Recipient address rejected",
      remoteMta: "dns; mx.example.org",
      lastAttemptDate: "Thu, 17 Dec 2026 12:00:00 +0000",
      willRetryUntil: null,
    });
    expect(report.counts).toEqual({ total: 1, failed: 1, delayed: 0, delivered: 0, other: 0 });
    expect(report.overallOutcome).toBe("failed");
    expect(report.usedHeuristicFallback).toBe(false);
    expect(report.warnings).toEqual([]);
  });

  it("parses a multi-recipient report with failed, delayed and delivered entries", () => {
    const raw = multipartDsn(
      [
        "Reporting-MTA: dns; mx.example.net",
        "Arrival-Date: Thu, 17 Dec 2026 11:00:00 +0000",
        "",
        "Final-Recipient: rfc822; fail@example.com",
        "Action: failed",
        "Status: 5.1.1",
        "Diagnostic-Code: smtp; 550 5.1.1 <fail@example.com>: Recipient address rejected",
        "",
        "Final-Recipient: rfc822; delay@example.com",
        "Action: delayed",
        "Status: 4.4.1",
        "Will-Retry-Until: Fri, 18 Dec 2026 11:00:00 +0000",
        "Diagnostic-Code: smtp; 451 4.4.1 Connection timed out",
        "",
        "Final-Recipient: rfc822; ok@example.com",
        "Action: delivered",
        "Status: 2.0.0",
      ].join("\n")
    );

    const report = expectParsed(parseDsn(raw));

    expect(report.recipients.map((r) => r.recipient)).toEqual([
      "fail@example.com",
      "delay@example.com",
      "ok@example.com",
    ]);
    expect(report.recipients[0].severity).toBe("permanent");
    expect(report.recipients[1].severity).toBe("transient");
    expect(report.recipients[1].category).toBe("Connection timed out");
    expect(report.recipients[1].willRetryUntil).toBe("Fri, 18 Dec 2026 11:00:00 +0000");
    expect(report.recipients[2].severity).toBe("success");
    expect(report.recipients[2].category).toBe("Success");
    expect(report.recipients[2].action).toBe("delivered");
    expect(report.counts).toEqual({ total: 3, failed: 1, delayed: 1, delivered: 1, other: 0 });
    expect(report.overallOutcome).toBe("failed");
    expect(report.usedHeuristicFallback).toBe(false);
  });

  it("reports delayed as the outcome when the only recipient is delayed", () => {
    const raw = multipartDsn(
      [
        "Reporting-MTA: dns; mx.example.net",
        "",
        "Final-Recipient: rfc822; later@example.com",
        "Action: delayed",
        "Status: 4.2.2",
        "Diagnostic-Code: smtp; 450 4.2.2 Mailbox full, try again later",
      ].join("\n")
    );

    const report = expectParsed(parseDsn(raw));

    expect(report.recipients[0].category).toBe("Mailbox full (temporary)");
    expect(report.recipients[0].severity).toBe("transient");
    expect(report.counts).toEqual({ total: 1, failed: 0, delayed: 1, delivered: 0, other: 0 });
    expect(report.overallOutcome).toBe("delayed");
  });

  it("maps 5.2.2 mailbox full as a permanent failure", () => {
    const raw = multipartDsn(
      [
        "Reporting-MTA: dns; mx.example.net",
        "",
        "Final-Recipient: rfc822; full@example.com",
        "Action: failed",
        "Status: 5.2.2",
        "Diagnostic-Code: smtp; 552 5.2.2 User mailbox exceeds allowed size",
      ].join("\n")
    );

    const report = expectParsed(parseDsn(raw));

    expect(report.recipients[0].status).toBe("5.2.2");
    expect(report.recipients[0].severity).toBe("permanent");
    expect(report.recipients[0].category).toBe("Mailbox full");
    expect(report.overallOutcome).toBe("failed");
  });

  it("maps unknown status codes through family fallbacks", () => {
    const raw = multipartDsn(
      [
        "Reporting-MTA: dns; mx.example.net",
        "",
        "Final-Recipient: rfc822; perm@example.com",
        "Action: failed",
        "Status: 5.9.9",
        "",
        "Final-Recipient: rfc822; temp@example.com",
        "Action: delayed",
        "Status: 4.9.9",
        "",
        "Final-Recipient: rfc822; success@example.com",
        "Action: delivered",
        "Status: 2.9.9",
      ].join("\n")
    );

    const report = expectParsed(parseDsn(raw));

    expect(report.recipients[0].severity).toBe("permanent");
    expect(report.recipients[0].category).toBe("Unrecognized permanent status code");
    expect(report.recipients[1].severity).toBe("transient");
    expect(report.recipients[1].category).toBe("Unrecognized transient status code");
    expect(report.recipients[2].severity).toBe("success");
    expect(report.recipients[2].category).toBe("Unrecognized success status code");
    expect(report.counts).toEqual({ total: 3, failed: 1, delayed: 1, delivered: 1, other: 0 });
  });

  it("classifies a recipient with no Status field as unknown severity", () => {
    const raw = multipartDsn(
      [
        "Reporting-MTA: dns; mx.example.net",
        "",
        "Final-Recipient: rfc822; nostatus@example.com",
        "Action: failed",
        "Diagnostic-Code: smtp; 550 message rejected without an enhanced code",
      ].join("\n")
    );

    const report = expectParsed(parseDsn(raw));

    expect(report.recipients[0].status).toBeNull();
    expect(report.recipients[0].severity).toBe("unknown");
    expect(report.recipients[0].category).toBe("No enhanced status code reported");
    expect(report.counts).toEqual({ total: 1, failed: 1, delayed: 0, delivered: 0, other: 0 });
    expect(report.overallOutcome).toBe("failed");
    expect(report.warnings.some((w) => w.includes("Missing Status"))).toBe(true);
  });

  it("warns about an action/status mismatch", () => {
    const raw = multipartDsn(
      [
        "Reporting-MTA: dns; mx.example.net",
        "",
        "Final-Recipient: rfc822; weird@example.com",
        "Action: failed",
        "Status: 2.0.0",
      ].join("\n")
    );

    const report = expectParsed(parseDsn(raw));

    expect(report.recipients[0].severity).toBe("success");
    expect(report.recipients[0].action).toBe("failed");
    expect(report.warnings.some((w) => w.includes("Action/status mismatch"))).toBe(true);
    expect(report.counts).toEqual({ total: 1, failed: 1, delayed: 0, delivered: 0, other: 0 });
    expect(report.overallOutcome).toBe("failed");
  });

  it("recovers Status from Diagnostic-Code and records a warning", () => {
    const raw = multipartDsn(
      [
        "Reporting-MTA: dns; mx.example.net",
        "",
        "Final-Recipient: rfc822; b@example.com",
        "Action: failed",
        "Diagnostic-Code: smtp; 550 5.1.1 <b@example.com>: Recipient address rejected",
      ].join("\n")
    );

    const report = expectParsed(parseDsn(raw));

    expect(report.recipients[0].status).toBe("5.1.1");
    expect(report.recipients[0].severity).toBe("permanent");
    expect(report.recipients[0].category).toBe("Bad destination mailbox address");
    expect(report.warnings.some((w) => w.includes("recovered from the diagnostic text"))).toBe(true);
    expect(report.usedHeuristicFallback).toBe(false);
  });

  it("uses the heuristic field scanner for quoted non-multipart pastes", () => {
    const raw = [
      "> Reporting-MTA: dns; mx.example.net",
      ">",
      "> Final-Recipient: rfc822; one@example.com",
      "> Action: failed",
      "> Status: 5.1.1",
      ">",
      "> Final-Recipient: rfc822; two@example.com",
      "> Action: delayed",
      "> Status: 4.4.1",
    ].join("\n");

    const report = expectParsed(parseDsn(raw));

    expect(report.usedHeuristicFallback).toBe(true);
    expect(report.reportingMta).toBe("dns; mx.example.net");
    expect(report.recipients.map((r) => r.recipient)).toEqual(["one@example.com", "two@example.com"]);
    expect(report.recipients[0].action).toBe("failed");
    expect(report.recipients[0].status).toBe("5.1.1");
    expect(report.recipients[1].action).toBe("delayed");
    expect(report.recipients[1].status).toBe("4.4.1");
    expect(report.counts).toEqual({ total: 2, failed: 1, delayed: 1, delivered: 0, other: 0 });
    expect(report.overallOutcome).toBe("failed");
    expect(report.warnings.some((w) => w.toLowerCase().includes("heuristic"))).toBe(true);
  });

  it("parses Outlook-style prose with Remote Server returned text", () => {
    const raw = [
      "Delivery has failed to these recipients:",
      "",
      "alice@example.com",
      "",
      "Remote Server returned '550 5.1.1 <alice@example.com>: Recipient address rejected'",
      "",
      "Diagnostic information for administrators:",
      "",
      "Generating server: mx.example.net",
    ].join("\r\n");

    const report = expectParsed(parseDsn(raw));

    expect(report.usedHeuristicFallback).toBe(true);
    expect(report.recipients).toHaveLength(1);
    expect(report.recipients[0].recipient).toBe("alice@example.com");
    expect(report.recipients[0].action).toBeNull();
    expect(report.recipients[0].rawAction).toBeNull();
    expect(report.recipients[0].status).toBe("5.1.1");
    expect(report.recipients[0].severity).toBe("permanent");
    expect(report.recipients[0].category).toBe("Bad destination mailbox address");
    expect(report.counts).toEqual({ total: 1, failed: 1, delayed: 0, delivered: 0, other: 0 });
    expect(report.overallOutcome).toBe("failed");
    expect(report.warnings.some((w) => w.toLowerCase().includes("heuristic"))).toBe(true);
    expect(report.warnings.some((w) => w.includes("Reporting-MTA"))).toBe(true);
  });

  it("creates an unknown recipient when a code is found without an address", () => {
    const report = expectParsed(parseDsn("The server replied: 550 5.1.1 mailbox unavailable"));

    expect(report.usedHeuristicFallback).toBe(true);
    expect(report.recipients).toHaveLength(1);
    expect(report.recipients[0].recipient).toBe("unknown");
    expect(report.recipients[0].status).toBe("5.1.1");
    expect(report.warnings.some((w) => w.toLowerCase().includes("unknown"))).toBe(true);
  });

  it("normalizes rfc822, angle brackets and mailto recipient values", () => {
    const raw = multipartDsn(
      [
        "Reporting-MTA: dns; mx.example.net",
        "",
        "Original-Recipient: rfc822; orig@example.com",
        "Final-Recipient: rfc822; <a@b.com>",
        "Action: delivered",
        "Status: 2.0.0",
        "",
        "Final-Recipient: mailto:a@b.com",
        "Action: failed",
        "Status: 5.1.1",
      ].join("\n")
    );

    const report = expectParsed(parseDsn(raw));

    expect(report.recipients).toHaveLength(2);
    expect(report.recipients[0].recipient).toBe("a@b.com");
    expect(report.recipients[0].originalRecipient).toBe("orig@example.com");
    expect(report.recipients[0].severity).toBe("success");
    expect(report.recipients[1].recipient).toBe("a@b.com");
    expect(report.recipients[1].originalRecipient).toBeNull();
    expect(report.recipients[1].severity).toBe("permanent");
    expect(report.counts).toEqual({ total: 2, failed: 1, delayed: 0, delivered: 1, other: 0 });
    expect(report.overallOutcome).toBe("failed");
  });

  it("decodes a quoted-printable message/delivery-status part", () => {
    const raw = [
      "From: Mail Delivery Subsystem <MAILER-DAEMON@mx.example.net>",
      "MIME-Version: 1.0",
      'Content-Type: multipart/report; report-type=delivery-status; boundary="bnd_qp"',
      "",
      "--bnd_qp",
      "Content-Type: text/plain",
      "",
      "Bounce notice.",
      "",
      "--bnd_qp",
      "Content-Type: message/delivery-status",
      "Content-Transfer-Encoding: quoted-printable",
      "",
      "Reporting-MTA: dns; mx.example.net",
      "",
      "Final-Recipient: rfc822; qp=40example.com",
      "Action: failed",
      "Status: 5.1.1",
      "Diagnostic-Code: smtp; 550 5.1.1 <qp@example.com>: =",
      "Recipient address rejected",
      "",
      "--bnd_qp--",
    ].join("\n");

    const report = expectParsed(parseDsn(raw));

    expect(report.recipients).toHaveLength(1);
    expect(report.recipients[0].recipient).toBe("qp@example.com");
    expect(report.recipients[0].status).toBe("5.1.1");
    expect(report.recipients[0].diagnosticCode).toBe(
      "smtp; 550 5.1.1 <qp@example.com>: Recipient address rejected"
    );
    expect(report.usedHeuristicFallback).toBe(false);
  });

  it("merges multiple delivery-status parts and warns about them", () => {
    const raw = [
      "From: MAILER-DAEMON@mx.example.net",
      "MIME-Version: 1.0",
      'Content-Type: multipart/report; report-type=delivery-status; boundary="bnd_multi"',
      "",
      "--bnd_multi",
      "Content-Type: message/delivery-status",
      "",
      "Reporting-MTA: dns; mx.example.net",
      "",
      "Final-Recipient: rfc822; first@example.com",
      "Action: failed",
      "Status: 5.1.1",
      "",
      "--bnd_multi",
      "Content-Type: message/delivery-status",
      "",
      "Final-Recipient: rfc822; second@example.com",
      "Action: failed",
      "Status: 5.2.2",
      "",
      "--bnd_multi--",
    ].join("\n");

    const report = expectParsed(parseDsn(raw));

    expect(report.recipients.map((r) => r.recipient)).toEqual(["first@example.com", "second@example.com"]);
    expect(report.warnings.some((w) => w.includes("Multiple delivery-status parts"))).toBe(true);
    expect(report.counts).toEqual({ total: 2, failed: 2, delayed: 0, delivered: 0, other: 0 });
  });

  it("returns inconclusive for unrecognized random text", () => {
    const result = parseDsn("hello world");

    expect(result.state).toBe("inconclusive");
    if (result.state === "inconclusive") {
      expect(result.message).toContain("No delivery-status fields or bounce status codes");
      expect(Array.isArray(result.warnings)).toBe(true);
    }
  });

  it("returns empty-input for empty or whitespace-only input", () => {
    expect(parseDsn("")).toEqual({ state: "empty-input" });
    expect(parseDsn("   \r\n\t  ")).toEqual({ state: "empty-input" });
  });

  it("returns too-large when input exceeds maxBytes", () => {
    const result = parseDsn("hello world", { maxBytes: 10 });

    expect(result).toEqual({ state: "too-large", byteLength: 11, maxBytes: 10 });
    expect(MAX_INPUT_BYTES).toBe(512 * 1024);
    expect(inputByteLength("hello world")).toBe(11);
  });

  it("classifies known and fallback status codes and normalizes actions", () => {
    expect(classifyStatus("5.1.10")).toMatchObject({
      severity: "permanent",
      category: "Destination address invalid",
    });
    expect(classifyStatus("5.7.26")).toMatchObject({
      severity: "permanent",
      category: "Authentication failed",
    });
    expect(classifyStatus("4.2.1")).toMatchObject({
      severity: "transient",
      category: "Mailbox disabled (temporary)",
    });
    expect(classifyStatus("2.0.0")).toMatchObject({ severity: "success", category: "Success" });
    expect(classifyStatus("3.1.1")).toMatchObject({
      severity: "unknown",
      category: "No enhanced status code reported",
    });
    expect(classifyStatus(null)).toMatchObject({
      severity: "unknown",
      category: "No enhanced status code reported",
    });
    expect(normalizeAction("FAILED")).toEqual({ action: "failed", rawAction: "FAILED" });
    expect(normalizeAction("relayed")).toEqual({ action: "relayed", rawAction: "relayed" });
    expect(normalizeAction("CustomAction")).toEqual({
      action: "customaction",
      rawAction: "CustomAction",
    });
    expect(normalizeAction("   ")).toEqual({ action: null, rawAction: null });
    expect(normalizeAction(null)).toEqual({ action: null, rawAction: null });
  });
});
