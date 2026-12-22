export const MAX_INPUT_BYTES = 512 * 1024;

export type DsnSeverity = "permanent" | "transient" | "success" | "unknown";

export type DsnAction =
  | "failed"
  | "delayed"
  | "delivered"
  | "relayed"
  | "expanded"
  | string;

export interface DsnRecipient {
  recipient: string;
  originalRecipient: string | null;
  action: string | null;
  rawAction: string | null;
  status: string | null;
  severity: DsnSeverity;
  category: string;
  suggestedFix: string;
  diagnosticCode: string | null;
  remoteMta: string | null;
  lastAttemptDate: string | null;
  willRetryUntil: string | null;
}

export type DsnOutcome = "failed" | "delayed" | "delivered" | "unknown";

export interface DsnReportCounts {
  total: number;
  failed: number;
  delayed: number;
  delivered: number;
  other: number;
}

export interface DsnReport {
  reportingMta: string | null;
  arrivalDate: string | null;
  recipients: DsnRecipient[];
  counts: DsnReportCounts;
  overallOutcome: DsnOutcome;
  usedHeuristicFallback: boolean;
  warnings: string[];
}

export type DsnReportResult =
  | { state: "parsed"; report: DsnReport }
  | { state: "inconclusive"; message: string; warnings: string[] }
  | { state: "empty-input" }
  | { state: "too-large"; byteLength: number; maxBytes: number };

export interface ParseDsnOptions {
  maxBytes?: number;
}

export function inputByteLength(input: string): number {
  return new TextEncoder().encode(input).length;
}
