export type SecretRule =
  | "aws-access-key-id"
  | "github-token"
  | "jwt"
  | "private-key"
  | "api-assignment"
  | "connection-password"
  | "high-entropy";

export type SecretSeverity = "high" | "medium";

export interface SecretFinding {
  rule: SecretRule;
  severity: SecretSeverity;
  value: string;
  line: number;
  column: number;
  context: string;
  length: number;
}

export interface SecretScanOptions {
  maxFindings?: number;
  detectHighEntropy?: boolean;
}

export interface SecretScanResult {
  findings: SecretFinding[];
  counts: Record<SecretRule, number>;
  total: number;
  truncated: boolean;
  message: string;
}

const PLACEHOLDERS = new Set([
  "changeme",
  "change-me",
  "password",
  "secret",
  "token",
  "example",
  "your-api-key",
  "your_api_key",
  "xxxxxxxx",
  "null",
  "true",
  "false",
  "none",
  "todo",
  "fixme",
]);

const ASSIGNMENT_PATTERN =
  /(?:api[_-]?key|secret|token|password|passwd|pwd|aws_secret_access_key|aws_access_key_id)\s*[:=]\s*["']?([^\s"';,]{6,})/gi;
const AWS_KEY_PATTERN = /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g;
const GITHUB_TOKEN_PATTERN = /\b(?:gh[pousr]_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{20,})\b/g;
const JWT_PATTERN = /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g;
const PRIVATE_KEY_PATTERN = /-----BEGIN (?:RSA |EC |OPENSSH |PGP )?PRIVATE KEY-----/g;
const CONNECTION_PASSWORD_PATTERN = /(?:password|pwd)\s*=\s*([^;\s"']+)/gi;
const ENTROPY_CANDIDATE_PATTERN = /[A-Za-z0-9+/_=-]{20,}/g;

function mask(value: string): string {
  if (value.length <= 8) return "*".repeat(Math.max(4, value.length));
  return `${value.slice(0, 4)}${"*".repeat(value.length - 6)}${value.slice(-2)}`;
}

function shannonEntropy(value: string): number {
  const counts = new Map<string, number>();
  for (const char of value) counts.set(char, (counts.get(char) ?? 0) + 1);
  let entropy = 0;
  for (const count of counts.values()) {
    const p = count / value.length;
    entropy -= p * Math.log2(p);
  }
  return entropy;
}

function isPlaceholder(value: string): boolean {
  const lower = value.toLowerCase();
  if (PLACEHOLDERS.has(lower)) return true;
  if (lower.startsWith("your-") || lower.startsWith("your_")) return true;
  if (value.startsWith("${") || value.startsWith("{{") || value.startsWith("<")) return true;
  if (lower.startsWith("process.env") || lower.startsWith("env(")) return true;
  return false;
}

function emptyCounts(): Record<SecretRule, number> {
  return {
    "aws-access-key-id": 0,
    "github-token": 0,
    jwt: 0,
    "private-key": 0,
    "api-assignment": 0,
    "connection-password": 0,
    "high-entropy": 0,
  };
}

export function scanSecrets(
  input: string,
  options: SecretScanOptions = {},
): SecretScanResult {
  const maxFindings = options.maxFindings ?? 200;
  const detectHighEntropy = options.detectHighEntropy ?? true;
  const findings: SecretFinding[] = [];
  const seen = new Set<string>();

  const push = (
    rule: SecretRule,
    severity: SecretSeverity,
    rawValue: string,
    line: string,
    lineNumber: number,
    columnIndex: number,
  ) => {
    if (!rawValue || seen.has(rawValue)) return;
    seen.add(rawValue);
    const masked = mask(rawValue);
    findings.push({
      rule,
      severity,
      value: masked,
      line: lineNumber,
      column: columnIndex + 1,
      context: line.split(rawValue).join(masked),
      length: rawValue.length,
    });
  };

  const lines = String(input ?? "").replace(/\r\n/g, "\n").split("\n");
  for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
    const line = lines[lineIndex] ?? "";
    const lineNumber = lineIndex + 1;

    for (const match of line.matchAll(CONNECTION_PASSWORD_PATTERN)) {
      const value = match[1] ?? "";
      if (isPlaceholder(value)) continue;
      const offset = match.index + match[0].indexOf(value);
      push("connection-password", "high", value, line, lineNumber, offset);
    }    for (const match of line.matchAll(ASSIGNMENT_PATTERN)) {
      const value = match[1] ?? "";
      if (isPlaceholder(value)) continue;
      const offset = match.index + match[0].indexOf(value);
      push("api-assignment", "high", value, line, lineNumber, offset);
    }
    for (const match of line.matchAll(AWS_KEY_PATTERN)) {
      const value = match[0];
      push("aws-access-key-id", "high", value, line, lineNumber, match.index);
    }
    for (const match of line.matchAll(GITHUB_TOKEN_PATTERN)) {
      const value = match[0];
      push("github-token", "high", value, line, lineNumber, match.index);
    }
    for (const match of line.matchAll(JWT_PATTERN)) {
      const value = match[0];
      push("jwt", "medium", value, line, lineNumber, match.index);
    }
    for (const match of line.matchAll(PRIVATE_KEY_PATTERN)) {
      const value = match[0];
      push("private-key", "high", value, line, lineNumber, match.index);
    }

    if (detectHighEntropy) {
      for (const match of line.matchAll(ENTROPY_CANDIDATE_PATTERN)) {
        const value = match[0];
        if (seen.has(value) || !/[a-z]/.test(value) || !/[A-Z]/.test(value) || !/\d/.test(value)) {
          continue;
        }
        if (shannonEntropy(value) < 4) continue;
        push("high-entropy", "medium", value, line, lineNumber, match.index);
      }
    }
  }

  const total = findings.length;
  const truncated = total > maxFindings;
  const limited = truncated ? findings.slice(0, maxFindings) : findings;
  const counts = emptyCounts();
  for (const finding of limited) counts[finding.rule] += 1;
  const message =
    limited.length === 0
      ? "No likely secrets found. Heuristic scanning is not proof that the text is clean."
      : `Found ${total} potential secret${total === 1 ? "" : "s"} to review.${truncated ? ` Showing the first ${maxFindings}.` : ""}`;

  return { findings: limited, counts, total, truncated, message };
}

export function findingsToCsv(result: SecretScanResult): string {
  const quote = (value: string) => `"${value.replace(/"/g, '""')}"`;
  const lines = [
    ["rule", "severity", "line", "column", "length", "value", "context"].join(","),
    ...result.findings.map((finding) =>
      [
        finding.rule,
        finding.severity,
        String(finding.line),
        String(finding.column),
        String(finding.length),
        quote(finding.value),
        quote(finding.context),
      ].join(","),
    ),
  ];
  return lines.join("\r\n");
}