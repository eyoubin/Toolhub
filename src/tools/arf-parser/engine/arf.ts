export interface ArfReport {
  feedbackType: string;
  userAgent: string;
  originalMailFrom: string;
  originalRcptTo: string[];
  arrivalDate: string;
  sourceIp: string;
  reportedDomain: string;
  authenticationResults: string;
  removalRecipient: string;
  originalMessage: Record<string, string>;
  warnings: string[];
  inconclusive: boolean;
}

export interface ArfParseResult {
  report: ArfReport;
  isInconclusive: boolean;
  message: string;
  rows: { label: string; value: string }[];
}

const INCONCLUSIVE_MESSAGE = "This does not look like a standard ARF feedback report.";
const KNOWN_FEEDBACK_TYPES = new Set(["abuse", "fraud", "virus", "other", "not-spam", "auth-failure"]);

function unfold(value: string): string {
  return value.replace(/\r\n/g, "\n").replace(/\n[ \t]+/g, " ");
}

function headerValue(block: string, name: string): string {
  const match = new RegExp(`^${name}:\\s*(.*)$`, "im").exec(block);
  return match?.[1]?.trim() ?? "";
}

function headerValueAll(block: string, name: string): string[] {
  const re = new RegExp(`^${name}:\\s*(.*)$`, "gim");
  const out: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(block)) !== null) out.push((m[1] ?? "").trim());
  return out;
}

function splitHeadBody(part: string): { head: string; body: string } {
  const idx = part.search(/\n\s*\n/);
  if (idx === -1) return { head: part, body: "" };
  return { head: part.slice(0, idx), body: part.slice(idx).replace(/^\s*\n/, "") };
}

function parseHeaderBlock(block: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of block.split("\n")) {
    const idx = line.indexOf(":");
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    if (!key || out[key] !== undefined) continue;
    out[key] = line.slice(idx + 1).trim();
  }
  return out;
}

export function parseArf(input: string): ArfParseResult {
  const text = unfold(String(input ?? ""));
  const { head, body } = splitHeadBody(text);
  const warnings: string[] = [];
  const contentType = headerValue(head, "Content-Type");
  const boundary = /boundary="?([^";]+)"?/i.exec(contentType)?.[1] ?? "";
  const isReport = /multipart\/report/i.test(contentType) && /feedback-report/i.test(contentType);

  let machineBlock = "";
  let messageBlock = "";

  if (boundary) {
    const parts = body.split(`--${boundary}`);
    for (const raw of parts) {
      const part = raw.trim();
      if (!part || part === "--") continue;
      const { head: partHead, body: partBody } = splitHeadBody(part);
      const partType = headerValue(partHead, "Content-Type");
      if (!machineBlock && /feedback-report/i.test(partType)) machineBlock = partBody;
      else if (!machineBlock && /Feedback-Type:/i.test(partBody)) machineBlock = partBody;
      if (!messageBlock && /rfc822|message\/delivery-status/i.test(partType)) messageBlock = partBody;
    }
    if (!isReport) warnings.push("Content-Type is not multipart/report with report-type=feedback-report; parsing leniently.");
  } else {
    warnings.push("No MIME boundary found; parsed the input as a single block.");
    machineBlock = body;
    messageBlock = body;
  }

  if (!machineBlock) warnings.push("No machine-readable feedback report part found.");
  if (!messageBlock) warnings.push("No original message part found.");

  const fields = parseHeaderBlock(machineBlock);
  const lower = new Map(Object.entries(fields).map(([k, v]) => [k.toLowerCase(), v]));
  const get = (name: string) => lower.get(name.toLowerCase()) ?? "";
  const recipients = headerValueAll(machineBlock, "Original-Rcpt-To");
  const feedbackType = get("Feedback-Type");
  if (feedbackType && !KNOWN_FEEDBACK_TYPES.has(feedbackType.toLowerCase())) {
    warnings.push(`Unrecognized feedback type: ${feedbackType}`);
  }

  const report: ArfReport = {
    feedbackType,
    userAgent: get("User-Agent"),
    originalMailFrom: get("Original-Mail-From"),
    originalRcptTo: recipients,
    arrivalDate: get("Arrival-Date"),
    sourceIp: get("Source-IP"),
    reportedDomain: get("Reported-Domain"),
    authenticationResults: get("Authentication-Results"),
    removalRecipient: get("Removal-Recipient"),
    originalMessage: parseHeaderBlock(messageBlock),
    warnings,
    inconclusive: false,
  };
  report.inconclusive = !report.feedbackType && report.originalRcptTo.length === 0 && !report.sourceIp;

  const rows = [
    { label: "Feedback-Type", value: report.feedbackType },
    { label: "Source-IP", value: report.sourceIp },
    { label: "Reported-Domain", value: report.reportedDomain },
    { label: "Original-Mail-From", value: report.originalMailFrom },
    { label: "Original-Rcpt-To", value: report.originalRcptTo.join(", ") },
    { label: "Arrival-Date", value: report.arrivalDate },
    { label: "User-Agent", value: report.userAgent },
    { label: "Message-ID", value: report.originalMessage["Message-ID"] ?? "" },
    { label: "Subject", value: report.originalMessage["Subject"] ?? "" },
  ];

  return {
    report,
    isInconclusive: report.inconclusive,
    message: report.inconclusive ? INCONCLUSIVE_MESSAGE : "Parsed an ARF feedback report.",
    rows,
  };
}

function csvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

export function arfToCsv(result: ArfParseResult): string {
  const lines = [["Field", "Value"], ...result.rows.map(({ label, value }) => [label, value])];
  lines.push(["Status", result.isInconclusive ? "inconclusive" : "parsed"]);
  return lines.map((cells) => cells.map(csvCell).join(",")).join("\r\n");
}