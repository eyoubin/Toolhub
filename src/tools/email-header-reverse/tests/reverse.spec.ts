import { describe, expect, it } from "vitest";
import { reverseHeaders } from "../engine/reverse";

const SAMPLE = [
  "From: Ziggfdfafone <abc1234567@ecoledusud.com>",
  "Message-Id: <sympa.1980551483.r0x6jac327.2046.441@newsletter.help.nl>",
  "Date: Sun, 2 Nov 2025 20:50:14 +0530 (IST)",
  "To: chris.birdling@xtra.co.nz",
  "Subject: fgfgsf sdfsd",
  "MIME-Version: 1.0",
  "Content-Type: text/html; charset=utf-8",
  "Content-Transfer-Encoding: 8bit",
  "X-Validation-by: michael.krell@newsletter.help.nl",
  "X-Loop: monami-lis@newsletter.help.nl",
  "Errors-To: ami-ici-owner@newsletter.help.nl",
  "Precedence: list",
  "Precedence: bulk",
  "X-CMAE-Envelope:",
  "aB1c2D3e4F5g6H7i8J9k0+b/aBcDeFgHiJkLmNoPqRsT/aBcDeF/aBcDe/aBcD//aBcDe/aBcDeFgHiJkLmNoPqRsT/aBcDeFgHiJkLmNoPqRsT",
].join("\n");

const DEFAULTS = {
  dateTag: true,
  toTag: true,
  subjectMacros: true,
  minAtomLength: 5,
};

function lines(text: string): string[] {
  return text.split("\n");
}

describe("Email header reverse (sample from the app screenshot)", () => {
  const result = reverseHeaders(SAMPLE, DEFAULTS);
  const out = lines(result.output);

  it("From: display name + local part become macros, domain stays", () => {
    expect(out[0]).toBe("From: {aAn,12} <{an,10}@ecoledusud.com>");
  });

  it("Message-Id: atoms convert, short numerics and domain stay", () => {
    expect(out[1]).toBe(
      "Message-Id: <{a,5}.{n,10}.{an,10}.2046.441@newsletter.help.nl>",
    );
  });

  it("Date becomes [smtp_date]", () => {
    expect(out[2]).toBe("Date: [smtp_date]");
  });

  it("To becomes [to]", () => {
    expect(out[3]).toBe("To: [to]");
  });

  it("Subject words become lowercase macros", () => {
    expect(out[4]).toBe("Subject: {a,6} {a,5}");
  });

  it("Short atoms stay literal (MIME-Version 1.0, 8bit, utf-8, list, bulk)", () => {
    expect(out[5]).toBe("MIME-Version: 1.0");
    expect(out[6]).toBe("Content-Type: text/html; charset=utf-8");
    expect(out[7]).toBe("Content-Transfer-Encoding: 8bit");
    expect(out[11]).toBe("Precedence: list");
    expect(out[12]).toBe("Precedence: bulk");
  });

  it("X- headers convert atoms but keep domains", () => {
    expect(out[8]).toBe("X-Validation-by: {a,7}.{a,5}@newsletter.help.nl");
    expect(out[9]).toBe("X-Loop: {a,6}-lis@newsletter.help.nl");
    expect(out[10]).toBe("Errors-To: ami-ici-{a,5}@newsletter.help.nl");
  });

  it("Folded X-CMAE-Envelope blob converts with mixed-case macros", () => {
    expect(out[13]).toBe("X-CMAE-Envelope:");
    expect(out[14]).toBe(
      "{aAn,21}+b/{aAn,20}/{aAn,6}/{aAn,5}/aBcD//{aAn,5}/{aAn,20}/{aAn,20}",
    );
  });

  it("reports header and macro counts", () => {
    expect(result.headers).toBe(14);
    expect(result.macros).toBeGreaterThan(10);
  });
});

describe("Reverse options", () => {
  it("can keep Date and To literal when tags are off", () => {
    const result = reverseHeaders(SAMPLE, { ...DEFAULTS, dateTag: false, toTag: false });
    const out = lines(result.output);
    // Date atoms: Sun(3) Nov(3) 2025(4) 0530(4) IST(3) all < 5 → untouched.
    expect(out[2]).toBe("Date: Sun, 2 Nov 2025 20:50:14 +0530 (IST)");
    // To atoms: chris(5) birdling(8) → macros, domain kept.
    expect(out[3]).toBe("To: {a,5}.{a,8}@xtra.co.nz");
  });

  it("can keep the subject literal", () => {
    const result = reverseHeaders(SAMPLE, { ...DEFAULTS, subjectMacros: false });
    expect(lines(result.output)[4]).toBe("Subject: fgfgsf sdfsd");
  });

  it("minAtomLength changes the cutoff", () => {
    const result = reverseHeaders(SAMPLE, { ...DEFAULTS, minAtomLength: 4 });
    const out = lines(result.output);
    // With cutoff 4, 'list'/'bulk' (4) become macros too.
    expect(out[11]).toBe("Precedence: {a,4}");
    expect(out[12]).toBe("Precedence: {a,4}");
    // aBcD (4, mixed case) also converts to {aAn,4}.
    expect(out[14]).toContain("/{aAn,4}//");
  });

  it("handles CRLF line endings", () => {
    const result = reverseHeaders("Date: Sun, 2 Nov 2025\r\nTo: a@b.co\r\n", DEFAULTS);
    expect(result.output).toBe("Date: [smtp_date]\nTo: [to]\n");
  });
});
