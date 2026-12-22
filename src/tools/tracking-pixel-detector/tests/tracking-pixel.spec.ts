// @vitest-environment jsdom

import { describe, expect, it } from "vitest";
import {
  analyzeTrackingHtml,
  escapeCsvField,
  matchTrackerSignature,
  trackingFindingsToCsv,
  trackingReportToJson,
} from "../engine";

describe("analyzeTrackingHtml", () => {
  it("detects a 1x1 image from width and height attributes", () => {
    const report = analyzeTrackingHtml(
      '<html><body><img src="https://cdn.example.com/pixel.gif" width="1" height="1" alt=""></body></html>',
    );

    expect(report.status).toBe("ok");
    expect(report.counts).toEqual({
      images: 1,
      trackingPixels: 1,
      clickWrappers: 0,
    });
    expect(report.findings[0]).toMatchObject({
      type: "tracking-pixel",
      vendor: "Unrecognized tracker",
      classification: "unrecognized",
    });
    expect(report.findings[0]?.evidence).toContain(
      "tiny attribute dimensions",
    );
    expect(report.findings[0]?.snippet).toContain("<img");
  });

  it("detects 0 and 1 pixel dimensions in inline styles", () => {
    const report = analyzeTrackingHtml(
      '<img src="https://cdn.example.com/a" style="width: 1px; height: 1px">' +
        '<img src="https://cdn.example.com/b" style="width:0;height:0">' +
        '<img src="https://cdn.example.com/c" style="width: 0px !important; height: 1px">',
    );

    expect(report.counts.images).toBe(3);
    expect(report.counts.trackingPixels).toBe(3);
    for (const finding of report.findings) {
      expect(finding.evidence).toContain("tiny CSS dimensions");
    }
  });

  it("classifies known ESP vendors from realistic markup", () => {
    const cases = [
      {
        html: '<img width="1" height="1" src="https://example.list-manage.com/track/open.php?u=abc&id=def">',
        vendor: "Mailchimp / Mandrill",
      },
      {
        html: '<img width="1" height="1" src="https://mandrillapp.com/track/open.php?u=abc">',
        vendor: "Mailchimp / Mandrill",
      },
      {
        html: '<img width="1" height="1" src="https://track.hubspot.com/__ptq.gif?a=1">',
        vendor: "HubSpot",
      },
      {
        html: '<img width="1" height="1" src="https://pi.pardot.com/analytics?account=42">',
        vendor: "Salesforce / Pardot",
      },
      {
        html: '<img width="1" height="1" src="https://u123.ct.sendgrid.net/wf/open?upn=abc">',
        vendor: "SendGrid",
      },
      {
        html: '<img width="1" height="1" src="https://email.mailgun.org/open/abc">',
        vendor: "Mailgun",
      },
      {
        html: '<img width="1" height="1" src="https://email.example.awstrack.me/open/abc">',
        vendor: "Amazon SES",
      },
      {
        html: '<img width="1" height="1" src="https://trackcmp.net/open/abc">',
        vendor: "ActiveCampaign",
      },
      {
        html: '<img width="1" height="1" src="https://example.createsend.com/t/open/abc">',
        vendor: "Campaign Monitor",
      },
      {
        html: '<img width="1" height="1" src="https://trk.klaviyo.com/open/abc">',
        vendor: "Klaviyo",
      },
      {
        html: '<img width="1" height="1" src="https://track.customer.io/e/open/abc">',
        vendor: "Customer.io",
      },
      {
        html: '<img width="1" height="1" src="https://intercom-mail.com/open/abc">',
        vendor: "Intercom",
      },
      {
        html: '<img width="1" height="1" src="https://example.braze.com/open/abc">',
        vendor: "Braze",
      },
    ];

    for (const item of cases) {
      const report = analyzeTrackingHtml(item.html);
      expect(report.findings[0]?.vendor, item.html).toBe(item.vendor);
      expect(report.findings[0]?.classification, item.html).toBe("known");
      expect(report.findings[0]?.reason, item.html).toContain("Known");
      expect(report.findings[0]?.evidence, item.html).toContain("Known");
    }
  });

  it("labels unknown tiny images as an unrecognized tracker, never safe", () => {
    const report = analyzeTrackingHtml(
      '<img src="https://unknown.example/pixel.gif" width="1" height="1">',
    );
    const finding = report.findings[0];

    expect(finding?.classification).toBe("unrecognized");
    expect(finding?.vendor.toLowerCase()).toBe("unrecognized tracker");
    expect(JSON.stringify(report)).not.toMatch(/\bsafe\b/i);
  });

  it("flags click-tracking domains with a server-side rewrite note", () => {
    const report = analyzeTrackingHtml(
      '<a href="https://click.mailgun.org/track/click?id=abc">Read more</a>',
    );
    const finding = report.findings[0];

    expect(report.counts.trackingPixels).toBe(0);
    expect(report.counts.clickWrappers).toBe(1);
    expect(finding?.type).toBe("click-wrapper");
    expect(finding?.vendor).toBe("Mailgun");
    expect(finding?.evidence).toContain("may be rewritten server-side");
    expect(report.message).toContain("no tracking pixels detected");
  });

  it("uses the required no-findings wording without claiming privacy", () => {
    const report = analyzeTrackingHtml(
      '<html><body><h1>Hello</h1>' +
        '<img src="https://cdn.example.com/logo.png" width="600" height="200">' +
        '<a href="https://example.com/article">Read</a></body></html>',
    );

    expect(report.counts).toEqual({
      images: 1,
      trackingPixels: 0,
      clickWrappers: 0,
    });
    expect(report.findings).toEqual([]);
    expect(report.message).toContain("no tracking pixels detected");
    expect(report.message).not.toMatch(/private|safe/i);
  });

  it("handles malformed HTML and empty input without throwing", () => {
    expect(() =>
      analyzeTrackingHtml(
        '<html><body><img src="https://x.example/1" width="1"<broken</body>',
      ),
    ).not.toThrow();

    const empty = analyzeTrackingHtml("");
    expect(empty.status).toBe("ok");
    expect(empty.counts).toEqual({
      images: 0,
      trackingPixels: 0,
      clickWrappers: 0,
    });
  });

  it("does not execute markup while parsing", () => {
    const report = analyzeTrackingHtml(
      '<script>throw new Error("must not run")</script>' +
        '<img src="https://list-manage.com/track/open.php" width="1" height="1">',
    );

    expect(report.counts.trackingPixels).toBe(1);
  });
});

describe("signature and export helpers", () => {
  it("matches Campaign Monitor numbered tracking hosts only", () => {
    expect(
      matchTrackerSignature("https://cmail20.com/t/open/abc")?.vendor,
    ).toBe("Campaign Monitor");
    expect(
      matchTrackerSignature("https://notcmail20.com.evil.example/open")?.vendor,
    ).not.toBe("Campaign Monitor");
  });

  it("exports JSON and RFC-4180 quoted CSV", () => {
    const report = analyzeTrackingHtml(
      '<img src="https://list-manage.com/track/open.php" width="1" height="1">',
    );

    expect(JSON.parse(trackingReportToJson(report)).counts.trackingPixels).toBe(
      1,
    );
    expect(escapeCsvField('a,"b"')).toBe('"a,""b"""');

    const csv = trackingFindingsToCsv(report.findings);
    expect(csv.split("\r\n")[0]).toBe(
      "type,vendor,classification,evidence,source,rawSnippet",
    );
    expect(csv).toContain("Mailchimp / Mandrill");
    expect(csv).toContain('""');
  });
});