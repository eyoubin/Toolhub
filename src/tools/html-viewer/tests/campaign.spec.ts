import { describe, expect, it } from "vitest";
import {
  addTrackingImage,
  applyCampaign,
  replaceCampaignLinks,
  DEFAULT_CAMPAIGN_URLS,
} from "../engine/campaign";

const URLS = {
  click: "http://[placeholder1]/[click]",
  unsub: "http://[placeholder1]/[unsb]",
  trackingImg: "http://[placeholder1]/track/[open]",
};

describe("Campaign link replacement", () => {
  it("replaces normal links with the click URL", () => {
    const result = replaceCampaignLinks(
      '<a href="https://shop.example.com/x">Buy now</a>',
      URLS,
    );
    expect(result.html).toBe('<a href="http://[placeholder1]/[click]">Buy now</a>');
    expect(result.clickCount).toBe(1);
    expect(result.unsubCount).toBe(0);
  });

  it("routes unsubscribe links to the unsub URL (href hint)", () => {
    const result = replaceCampaignLinks(
      '<a href="https://example.com/unsubscribe?u=1">Unsubscribe</a>',
      URLS,
    );
    expect(result.html).toContain('href="http://[placeholder1]/[unsb]"');
    expect(result.unsubCount).toBe(1);
    expect(result.clickCount).toBe(0);
  });

  it("detects unsub by visible text in other languages (Danish)", () => {
    const result = replaceCampaignLinks(
      '<a href="https://example.com/page">Afmeld dig her</a>',
      URLS,
    );
    expect(result.html).toContain("[unsb]");
    expect(result.unsubCount).toBe(1);
  });

  it("handles mixed click + unsub anchors", () => {
    const html = [
      '<a href="https://a.com">Shop</a>',
      '<a href="https://b.com/unsb">Afmeld</a>',
      '<a href=\'https://c.com\'>Offer</a>',
    ].join("");
    const result = replaceCampaignLinks(html, URLS);
    expect(result.clickCount).toBe(2);
    expect(result.unsubCount).toBe(1);
    expect(result.html).not.toContain("https://a.com");
    expect(result.html).not.toContain("https://c.com");
    expect(result.html).toContain('href="http://[placeholder1]/[unsb]"');
  });

  it("injects href into anchors that lack one", () => {
    const result = replaceCampaignLinks("<a name=\"top\">Jump</a>", URLS);
    expect(result.html).toBe('<a href="http://[placeholder1]/[click]" name="top">Jump</a>');
  });

  it("keeps other attributes intact", () => {
    const result = replaceCampaignLinks(
      '<a class="btn" style="color:red" href="https://old.example">Go</a>',
      URLS,
    );
    expect(result.html).toBe(
      '<a class="btn" style="color:red" href="http://[placeholder1]/[click]">Go</a>',
    );
  });
});

describe("Tracking pixel insertion", () => {
  it("inserts before </body> in full documents", () => {
    const result = addTrackingImage(
      "<html><body><p>x</p></body></html>",
      URLS.trackingImg,
    );
    expect(result.added).toBe(true);
    expect(result.html).toBe(
      '<html><body><p>x</p><img src="http://[placeholder1]/track/[open]" width="1" height="1" border="0" alt="" style="display:none" /></body></html>',
    );
  });

  it("appends to fragments", () => {
    const result = addTrackingImage("<p>x</p>", URLS.trackingImg);
    expect(result.added).toBe(true);
    expect(result.html).toBe(
      '<p>x</p><img src="http://[placeholder1]/track/[open]" width="1" height="1" border="0" alt="" style="display:none" />',
    );
  });

  it("does not duplicate the pixel", () => {
    const once = addTrackingImage("<p>x</p></body></html>".replace("</body></html>", "</body>"), URLS.trackingImg);
    const twice = addTrackingImage(once.html, URLS.trackingImg);
    expect(twice.added).toBe(false);
    expect((twice.html.match(/track\/\[open\]/g) ?? []).length).toBe(1);
  });
});

describe("applyCampaign (both actions)", () => {
  it("replaces links and adds the pixel in one pass", () => {
    const html =
      '<html><body><a href="https://shop.com/x">Shop</a><a href="https://x.com/unsub">Unsubscribe</a></body></html>';
    const result = applyCampaign(html, DEFAULT_CAMPAIGN_URLS);
    expect(result.clickCount).toBe(1);
    expect(result.unsubCount).toBe(1);
    expect(result.added).toBe(true);
    expect(result.html).toContain('href="http://[placeholder1]/[click]"');
    expect(result.html).toContain('href="http://[placeholder1]/[unsb]"');
    expect(result.html).toContain('<img src="http://[placeholder1]/track/[open]"');
    expect(result.html.indexOf("<img")).toBeGreaterThan(result.html.indexOf("</a>"));
  });

  it("reports the detected unsub anchors", () => {
    const html = '<p><a href="https://x.com/unsb">Afmelden</a></p>';
    const result = applyCampaign(html, DEFAULT_CAMPAIGN_URLS);
    expect(result.foundUnsubs).toEqual([{ text: "Afmelden", href: "https://x.com/unsb" }]);
  });

  it("relabels unsub links from the dictionary language", () => {
    const html = '<p><a href="https://x.com/unsb">Click here</a></p>';
    const result = applyCampaign(html, DEFAULT_CAMPAIGN_URLS, { unsubLanguage: "nl" });
    expect(result.relabeledCount).toBe(1);
    expect(result.html).toContain(">Afmelden</a>");
  });

  it("relabels with a specific phrase variant", () => {
    const html = '<p><a href="https://x.com/unsubscribe">Unsubscribe</a></p>';
    const result = applyCampaign(html, DEFAULT_CAMPAIGN_URLS, {
      unsubLanguage: "fr",
      unsubPhrase: "Me désabonner",
    });
    expect(result.html).toContain(">Me désabonner</a>");
    expect(result.html).not.toContain(">Unsubscribe</a>");
  });

  it("keeps original text when no language is chosen", () => {
    const html = '<p><a href="https://x.com/unsb">Afmelden</a></p>';
    const result = applyCampaign(html, DEFAULT_CAMPAIGN_URLS);
    expect(result.relabeledCount).toBe(0);
    expect(result.html).toContain(">Afmelden</a>");
  });

  it("inserts a footer unsub block when none exists", () => {
    const html = "<html><body><p>Hi</p></body></html>";
    const result = applyCampaign(html, DEFAULT_CAMPAIGN_URLS, {
      unsubLanguage: "de",
      insertIfMissing: true,
    });
    expect(result.unsubCount).toBe(0);
    expect(result.insertedBlock).toBe(true);
    expect(result.html).toContain(">Abmelden</a>");
    expect(result.html).toContain("Sie erhalten diese E-Mail");
    expect(result.html.indexOf("Sie erhalten")).toBeLessThan(result.html.indexOf("</body>"));
    expect(result.html).toContain('href="http://[placeholder1]/[unsb]"');
  });

  it("does not insert a block when an unsub link already exists", () => {
    const html = '<html><body><a href="https://x.com/unsb">Afmelden</a></body></html>';
    const result = applyCampaign(html, DEFAULT_CAMPAIGN_URLS, {
      unsubLanguage: "de",
      insertIfMissing: true,
    });
    expect(result.insertedBlock).toBe(false);
    expect(result.html).not.toContain("Sie erhalten diese E-Mail");
  });

  it("builds the Danish footer block with the chosen phrase", () => {
    const html = "<p>x</p>";
    const result = applyCampaign(html, DEFAULT_CAMPAIGN_URLS, {
      unsubLanguage: "da",
      unsubPhrase: "Frameld",
      insertIfMissing: true,
    });
    expect(result.insertedBlock).toBe(true);
    expect(result.html).toContain(">Frameld</a>");
    expect(result.html).toContain("Du modtager denne e-mail");
  });
});
