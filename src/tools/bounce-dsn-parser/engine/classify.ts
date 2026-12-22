import type { DsnSeverity } from "./types";

export interface StatusClassification {
  severity: DsnSeverity;
  category: string;
  suggestedFix: string;
}

const ENHANCED_STATUS_PATTERN = /^[245]\.\d{1,3}\.\d{1,3}$/;

interface StatusMapping {
  category: string;
  suggestedFix: string;
}

const STATUS_MAP: Record<string, StatusMapping> = {
  "5.1.1": {
    category: "Bad destination mailbox address",
    suggestedFix:
      "Verify the recipient address and confirm the mailbox exists before resending.",
  },
  "5.1.2": {
    category: "Bad destination system",
    suggestedFix:
      "Check the recipient domain and its MX records; the destination system does not exist.",
  },
  "5.1.3": {
    category: "Bad destination syntax",
    suggestedFix: "Correct the recipient address syntax and send the message again.",
  },
  "5.1.10": {
    category: "Destination address invalid",
    suggestedFix:
      "Confirm the recipient domain accepts mail (valid MX record) and check the address.",
  },
  "5.2.1": {
    category: "Mailbox disabled",
    suggestedFix:
      "Contact the recipient through another channel; the mailbox is disabled.",
  },
  "5.2.2": {
    category: "Mailbox full",
    suggestedFix:
      "Ask the recipient to free up space, or retry later if the mailbox is still active.",
  },
  "5.2.3": {
    category: "Message too large",
    suggestedFix:
      "Reduce the message size or share large attachments by link, then resend.",
  },
  "5.3.0": {
    category: "Other mail system error",
    suggestedFix:
      "Review the diagnostic text from the remote server and retry or contact the recipient.",
  },
  "5.4.1": {
    category: "No route to destination",
    suggestedFix:
      "Check the MX records and routing configuration for the recipient domain.",
  },
  "5.4.4": {
    category: "Unable to route",
    suggestedFix:
      "Verify the recipient domain and its DNS records; the remote server could not be reached.",
  },
  "5.5.0": {
    category: "Protocol error",
    suggestedFix:
      "Review the diagnostic text for SMTP protocol issues and retry after they are resolved.",
  },
  "5.6.0": {
    category: "Content conversion failed",
    suggestedFix:
      "Check the message encoding or non-ASCII content and resend in a simpler format.",
  },
  "5.7.1": {
    category: "Policy rejection",
    suggestedFix:
      "Review the sender or relay policy that rejected the message and adjust as needed.",
  },
  "5.7.26": {
    category: "Authentication failed",
    suggestedFix:
      "Check SPF, DKIM and DMARC settings for the sending domain so mail passes authentication.",
  },
  "4.2.1": {
    category: "Mailbox disabled (temporary)",
    suggestedFix:
      "Wait and retry; the recipient mailbox is temporarily unavailable.",
  },
  "4.2.2": {
    category: "Mailbox full (temporary)",
    suggestedFix: "Retry later; the recipient mailbox is temporarily full.",
  },
  "4.3.1": {
    category: "Insufficient system storage",
    suggestedFix:
      "Retry later; the destination mail system is temporarily out of storage.",
  },
  "4.4.1": {
    category: "Connection timed out",
    suggestedFix:
      "Retry later; the connection to the destination server timed out.",
  },
  "4.4.2": {
    category: "Connection dropped",
    suggestedFix:
      "Retry later; the connection to the destination server was dropped.",
  },
  "4.7.1": {
    category: "Temporary policy rejection",
    suggestedFix:
      "Retry later, or adjust the message to satisfy the remote policy.",
  },
  "2.0.0": {
    category: "Success",
    suggestedFix: "No action needed; the message was accepted for delivery.",
  },
};

export function isValidEnhancedStatus(status: string | null): boolean {
  if (status === null) {
    return false;
  }
  return ENHANCED_STATUS_PATTERN.test(status.trim());
}

export function classifyStatus(status: string | null): StatusClassification {
  if (status === null) {
    return {
      severity: "unknown",
      category: "No enhanced status code reported",
      suggestedFix:
        "Check the diagnostic text and server response to determine whether the message was delivered.",
    };
  }

  const normalized = status.trim();
  if (!ENHANCED_STATUS_PATTERN.test(normalized)) {
    return {
      severity: "unknown",
      category: "No enhanced status code reported",
      suggestedFix:
        "Check the diagnostic text and server response to determine whether the message was delivered.",
    };
  }

  const mapped = STATUS_MAP[normalized];
  if (mapped) {
    const severity: DsnSeverity =
      normalized.charAt(0) === "5"
        ? "permanent"
        : normalized.charAt(0) === "4"
          ? "transient"
          : "success";
    return {
      severity,
      category: mapped.category,
      suggestedFix: mapped.suggestedFix,
    };
  }

  const family = normalized.charAt(0);
  if (family === "5") {
    return {
      severity: "permanent",
      category: "Unrecognized permanent status code",
      suggestedFix:
        "Review the diagnostic text from the remote server for details and retry only after correcting the reported issue.",
    };
  }
  if (family === "4") {
    return {
      severity: "transient",
      category: "Unrecognized transient status code",
      suggestedFix:
        "Retry later; review the diagnostic text if the failure persists.",
    };
  }
  return {
    severity: "success",
    category: "Unrecognized success status code",
    suggestedFix: "No action needed; the remote server accepted the message.",
  };
}

export function normalizeAction(raw: string | null): {
  action: string | null;
  rawAction: string | null;
} {
  if (raw === null) {
    return { action: null, rawAction: null };
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { action: null, rawAction: null };
  }
  return {
    action: trimmed.toLowerCase(),
    rawAction: trimmed,
  };
}
