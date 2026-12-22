export type TrackingFindingType = "tracking-pixel" | "click-wrapper";

export type TrackingClassification = "known" | "unrecognized";

export interface TrackingFinding {
  type: TrackingFindingType;
  vendor: string;
  classification: TrackingClassification;
  evidence: string;
  reason: string;
  snippet: string;
  source: string;
  rawSnippet: string;
}

export interface TrackingCounts {
  images: number;
  trackingPixels: number;
  clickWrappers: number;
}

export interface TrackingReport {
  status: "ok" | "inconclusive";
  counts: TrackingCounts;
  images: number;
  trackingPixels: number;
  clickWrappers: number;
  findings: TrackingFinding[];
  message: string;
  warnings: string[];
}

export interface TrackerSignature {
  vendor: string;
  domains: readonly string[];
  reason: string;
  pathHints?: readonly string[];
}

export const TRACKER_SIGNATURES: readonly TrackerSignature[] = [
  {
    vendor: "Mailchimp / Mandrill",
    domains: [
      "list-manage.com",
      "mandrillapp.com",
      "mailchimp.com",
      "mcsv.net",
      "mcdlv.net",
    ],
    reason: "Known Mailchimp or Mandrill open-tracking domain",
    pathHints: ["/track/open", "/open.php", "/pixel", "/track"],
  },
  {
    vendor: "HubSpot",
    domains: [
      "track.hubspot.com",
      "hubspotemail.net",
      "hubspotlinks.com",
      "hs-sites.com",
    ],
    reason: "Known HubSpot tracking domain",
    pathHints: ["/__ptq.gif", "/e/o/", "/track/"],
  },
  {
    vendor: "Salesforce / Pardot",
    domains: [
      "pardot.com",
      "pi.pardot.com",
      "salesforce.com",
      "salesforceliveagent.com",
      "force.com",
    ],
    reason: "Known Salesforce or Pardot tracking domain",
    pathHints: ["/analytics", "/open", "/pixel"],
  },
  {
    vendor: "SendGrid",
    domains: ["sendgrid.net", "sendgrid.com"],
    reason: "Known SendGrid tracking domain",
    pathHints: ["/wf/open", "/open", "/click", "/mpss/"],
  },
  {
    vendor: "Mailgun",
    domains: ["mailgun.org", "mailgun.net", "mailgun.com", "mailgun.info"],
    reason: "Known Mailgun tracking domain",
    pathHints: ["/open", "/click", "/track"],
  },
  {
    vendor: "Amazon SES",
    domains: ["awstrack.me", "amazonaws.com"],
    reason: "Known Amazon SES open-tracking domain",
    pathHints: ["/open", "/pixel", "/track"],
  },
  {
    vendor: "ActiveCampaign",
    domains: ["trackcmp.net", "activecampaign.com", "activehosted.com"],
    reason: "Known ActiveCampaign tracking domain",
    pathHints: ["/open", "/proc.php", "/track"],
  },
  {
    vendor: "Campaign Monitor",
    domains: ["campaignmonitor.com", "createsend.com", "cmaild.com"],
    reason: "Known Campaign Monitor tracking domain",
    pathHints: ["/open", "/t/", "/track"],
  },
  {
    vendor: "Klaviyo",
    domains: ["klaviyo.com", "trk.klaviyo.com", "klaviyomail.com"],
    reason: "Known Klaviyo open-tracking domain",
    pathHints: ["/open", "/track", "/wf/open"],
  },
  {
    vendor: "Customer.io",
    domains: ["customer.io", "customeriomail.com", "track.customer.io"],
    reason: "Known Customer.io tracking domain",
    pathHints: ["/open", "/track", "/e/"],
  },
  {
    vendor: "Intercom",
    domains: ["intercom.io", "intercom-mail.com", "intercomcdn.com"],
    reason: "Known Intercom tracking domain",
    pathHints: ["/open", "/track", "/e/"],
  },
  {
    vendor: "Braze",
    domains: ["braze.com", "braze.eu", "appboy.com"],
    reason: "Known Braze tracking domain",
    pathHints: ["/open", "/click", "/track"],
  },
] as const;

const CAMPAIGN_MONITOR_HOST = /(^|\.)cmail\d+\.com$/i;
const MAX_SNIPPET_LENGTH = 320;

export function escapeCsvField(value: string): string {
  const safe = /^[=+\-@]/.test(value) ? "'" + value : value;
  return /[",\r\n]/.test(safe) ? '"' + safe.replace(/"/g, '""') + '"' : safe;
}

export function trackingFindingsToCsv(findings: readonly TrackingFinding[]): string {
  const header = [
    "type",
    "vendor",
    "classification",
    "evidence",
    "source",
    "rawSnippet",
  ];
  const rows = findings.map((finding) =>
    [
      finding.type,
      finding.vendor,
      finding.classification,
      finding.evidence,
      finding.source,
      finding.rawSnippet,
    ]
      .map(escapeCsvField)
      .join(","),
  );
  return [header.join(","), ...rows].join("\r\n");
}

export function trackingReportToJson(report: TrackingReport): string {
  return JSON.stringify(report, null, 2);
}

function hostMatches(hostname: string, domain: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  const expected = domain.toLowerCase();
  return host === expected || host.endsWith("." + expected);
}

function parsedHostname(value: string): string {
  const trimmed = value.trim();
  if (!trimmed || /^data:/i.test(trimmed) || /^cid:/i.test(trimmed)) return "";
  try {
    const url = new URL(trimmed, "https://local.invalid");
    if (url.protocol !== "http:" && url.protocol !== "https:") return "";
    return url.hostname.toLowerCase();
  } catch {
    return "";
  }
}

export function matchTrackerSignature(source: string): TrackerSignature | null {
  const hostname = parsedHostname(source);
  if (!hostname) return null;
  for (const signature of TRACKER_SIGNATURES) {
    if (signature.domains.some((domain) => hostMatches(hostname, domain))) {
      return signature;
    }
  }
  if (CAMPAIGN_MONITOR_HOST.test(hostname)) {
    return {
      vendor: "Campaign Monitor",
      domains: [hostname],
      reason: "Known Campaign Monitor open-tracking domain",
      pathHints: [],
    };
  }
  return null;
}

function attrDimension(value: string | null): number | null {
  if (value === null) return null;
  const match = /^\s*(\d+(?:\.\d+)?)\s*(?:px)?\s*$/i.exec(value);
  if (!match) return null;
  return Number(match[1]);
}

function styleDeclarations(element: Element): Map<string, string> {
  const result = new Map<string, string>();
  const style = element.getAttribute("style") ?? "";
  for (const declaration of style.split(";")) {
    const colon = declaration.indexOf(":");
    if (colon < 0) continue;
    const name = declaration.slice(0, colon).trim().toLowerCase();
    const value = declaration.slice(colon + 1).trim().toLowerCase();
    if (name) result.set(name, value);
  }
  return result;
}

function styleDimension(value: string | undefined): number | null {
  if (!value) return null;
  const normalized = value.replace(/!important/gi, "").trim();
  if (/^(?:0+(?:\.0+)?)(?:px|%|pt|em|rem)?$/.test(normalized)) return 0;
  const match = /^(\d+(?:\.\d+)?)(?:px)?$/.exec(normalized);
  return match ? Number(match[1]) : null;
}

function isTinyDimension(value: number | null): boolean {
  return value !== null && value <= 1;
}

function hiddenByStyle(style: Map<string, string>): string[] {
  const reasons: string[] = [];
  if (style.get("display") === "none") reasons.push("display:none");
  if (style.get("visibility") === "hidden") reasons.push("visibility:hidden");
  if (style.get("opacity") === "0") reasons.push("opacity:0");

  const maxHeight = styleDimension(style.get("max-height"));
  if (isTinyDimension(maxHeight)) {
    reasons.push("max-height:" + style.get("max-height"));
  }
  const maxWidth = styleDimension(style.get("max-width"));
  if (isTinyDimension(maxWidth)) {
    reasons.push("max-width:" + style.get("max-width"));
  }
  if (
    style.get("overflow") === "hidden" &&
    (style.has("width") || style.has("height"))
  ) {
    reasons.push("overflow:hidden");
  }
  for (const property of [
    "left",
    "top",
    "margin-left",
    "margin-top",
    "text-indent",
  ]) {
    const value = style.get(property) ?? "";
    if (/^-\d{2,}px$/.test(value.replace(/!important/gi, "").trim())) {
      reasons.push(property + ":" + value);
      break;
    }
  }
  return reasons;
}

function snippet(element: Element): string {
  const raw = element.outerHTML || "";
  return raw.length > MAX_SNIPPET_LENGTH
    ? raw.slice(0, MAX_SNIPPET_LENGTH) + "..."
    : raw;
}

function elementSource(element: Element, attribute: string): string {
  return (element.getAttribute(attribute) ?? "").trim();
}

function parserAvailable(parser?: DOMParser | null): DOMParser | null {
  if (parser) return parser;
  return typeof DOMParser === "undefined" ? null : new DOMParser();
}

export interface AnalyzeTrackingOptions {
  parser?: DOMParser | null;
}

function inconclusive(message: string, warning: string): TrackingReport {
  return {
    status: "inconclusive",
    counts: { images: 0, trackingPixels: 0, clickWrappers: 0 },
    images: 0,
    trackingPixels: 0,
    clickWrappers: 0,
    findings: [],
    message,
    warnings: [warning],
  };
}

export function analyzeTrackingHtml(
  html: string,
  options: AnalyzeTrackingOptions = {},
): TrackingReport {
  const parser = parserAvailable(options.parser);
  if (!parser) {
    return inconclusive(
      "Tracking scan is inconclusive because DOMParser is not available.",
      "DOMParser is not available in this environment; no tracking verdict was produced.",
    );
  }

  let document: Document;
  try {
    document = parser.parseFromString(
      typeof html === "string" ? html : "",
      "text/html",
    );
  } catch {
    return inconclusive(
      "Tracking scan is inconclusive because the HTML could not be parsed.",
      "The HTML parser rejected the input; no tracking verdict was produced.",
    );
  }

  const images = Array.from(document.querySelectorAll("img"));
  const findings: TrackingFinding[] = [];

  for (const image of images) {
    const source = elementSource(image, "src");
    const width = attrDimension(image.getAttribute("width"));
    const height = attrDimension(image.getAttribute("height"));
    const style = styleDeclarations(image);
    const styleWidth = styleDimension(style.get("width"));
    const styleHeight = styleDimension(style.get("height"));
    const hiddenReasons = hiddenByStyle(style);
    const tinyAttr = isTinyDimension(width) || isTinyDimension(height);
    const tinyStyle = isTinyDimension(styleWidth) || isTinyDimension(styleHeight);
    const signature = matchTrackerSignature(source);

    if (!tinyAttr && !tinyStyle && hiddenReasons.length === 0 && !signature) {
      continue;
    }

    const evidence: string[] = [];
    if (tinyAttr) {
      evidence.push(
        "tiny attribute dimensions (" +
          (image.getAttribute("width") ?? "auto") +
          " x " +
          (image.getAttribute("height") ?? "auto") +
          ")",
      );
    }
    if (tinyStyle) {
      evidence.push(
        "tiny CSS dimensions (" +
          (style.get("width") ?? "auto") +
          " x " +
          (style.get("height") ?? "auto") +
          ")",
      );
    }
    if (hiddenReasons.length > 0) {
      evidence.push("hidden rendering pattern: " + hiddenReasons.join(", "));
    }

    const hostname = parsedHostname(source);
    const reason = signature
      ? signature.reason + (hostname ? " (" + hostname + ")" : "")
      : "Unrecognized tracker; no known ESP signature matched";
    evidence.push(reason);

    const rawSnippet = snippet(image);
    findings.push({
      type: "tracking-pixel",
      vendor: signature?.vendor ?? "Unrecognized tracker",
      classification: signature ? "known" : "unrecognized",
      evidence: evidence.join("; "),
      reason,
      snippet: rawSnippet,
      source,
      rawSnippet,
    });
  }

  const clickFindings: TrackingFinding[] = [];
  for (const anchor of Array.from(document.querySelectorAll("a[href]"))) {
    const source = elementSource(anchor, "href");
    const signature = matchTrackerSignature(source);
    if (!signature) continue;

    const hostname = parsedHostname(source);
    const reason =
      "href may be rewritten server-side for click tracking; " +
      signature.reason +
      (hostname ? " (" + hostname + ")" : "");
    const rawSnippet = snippet(anchor);
    clickFindings.push({
      type: "click-wrapper",
      vendor: signature.vendor,
      classification: "known",
      evidence:
        "click tracking may be applied server-side by this link; " + reason,
      reason,
      snippet: rawSnippet,
      source,
      rawSnippet,
    });
  }

  const allFindings = findings.concat(clickFindings);
  const counts = {
    images: images.length,
    trackingPixels: findings.length,
    clickWrappers: clickFindings.length,
  };
  const message =
    findings.length === 0
      ? clickFindings.length > 0
        ? "no tracking pixels detected; click-tracking links were found. Server-side rewrites may still exist."
        : "no tracking pixels detected. Unknown or server-side tracking cannot be ruled out."
      : "Detected " +
        findings.length +
        " tracking image" +
        (findings.length === 1 ? "" : "s") +
        " and " +
        clickFindings.length +
        " click-tracking link" +
        (clickFindings.length === 1 ? "" : "s") +
        ".";

  return {
    status: "ok",
    counts,
    images: counts.images,
    trackingPixels: counts.trackingPixels,
    clickWrappers: counts.clickWrappers,
    findings: allFindings,
    message,
    warnings: [
      "Pattern-based detection only; server-side tracking rewrites are invisible to a static scan.",
    ],
  };
}

export const detectTrackingPixels = analyzeTrackingHtml;
export const parseTrackingHtml = analyzeTrackingHtml;