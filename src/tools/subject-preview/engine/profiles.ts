import type {
  ClientProfile,
  EvaluateOptions,
  EvaluateResult,
  FieldPreview,
  ProfilePreviewResult,
} from "./types";
import {
  approxWidth,
  MAX_CUSTOM_WIDTH,
  MAX_PREHEADER_CHARS,
  MAX_SUBJECT_CHARS,
  MIN_CUSTOM_WIDTH,
  truncateToWidth,
} from "./width";

/**
 * Calibratable heuristic column budgets per client and device. These are
 * approximations based on common inbox layouts, not pixel-accurate screenshots.
 */
export const PROFILES: readonly ClientProfile[] = [
  {
    id: "gmail-mobile",
    label: "Gmail - Mobile",
    client: "Gmail",
    device: "Mobile",
    subjectWidth: 34,
    preheaderWidth: 70,
    notes: "Approximate column budget for the Gmail mobile app inbox list.",
  },
  {
    id: "gmail-desktop",
    label: "Gmail - Desktop",
    client: "Gmail",
    device: "Desktop",
    subjectWidth: 70,
    preheaderWidth: 100,
    notes: "Approximate column budget for Gmail web in a desktop inbox pane.",
  },
  {
    id: "outlook-mobile",
    label: "Outlook - Mobile",
    client: "Outlook",
    device: "Mobile",
    subjectWidth: 32,
    preheaderWidth: 70,
    notes: "Approximate column budget for the Outlook mobile app inbox list.",
  },
  {
    id: "outlook-desktop",
    label: "Outlook - Desktop",
    client: "Outlook",
    device: "Desktop",
    subjectWidth: 58,
    preheaderWidth: 90,
    notes: "Approximate column budget for Outlook desktop read and list panes.",
  },
  {
    id: "apple-mail-mobile",
    label: "Apple Mail - Mobile",
    client: "Apple Mail",
    device: "Mobile",
    subjectWidth: 30,
    preheaderWidth: 60,
    notes: "Approximate column budget for the iOS Mail inbox list.",
  },
  {
    id: "apple-mail-desktop",
    label: "Apple Mail - Desktop",
    client: "Apple Mail",
    device: "Desktop",
    subjectWidth: 62,
    preheaderWidth: 95,
    notes: "Approximate column budget for Apple Mail on macOS.",
  },
];

export function getProfile(id: string): ClientProfile | undefined {
  return PROFILES.find((profile) => profile.id === id);
}

/** Count Unicode code points so surrogate pairs count as one character. */
export function subjectCharCount(text: string): number {
  return Array.from(text).length;
}

/**
 * Normalize line breaks and tabs to spaces and strip other control characters
 * before measuring. Combining marks and zero-width characters are kept.
 */
export function normalizeForMeasurement(text: string): string {
  return text
    .replace(/\r\n|\r|\n|\t/g, " ")
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, "");
}

function capCodePoints(text: string, max: number): { text: string; capped: boolean } {
  const codePoints = Array.from(text);
  if (codePoints.length <= max) return { text, capped: false };
  return { text: codePoints.slice(0, max).join(""), capped: true };
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function buildField(text: string, fullWidth: number, limit: number): FieldPreview {
  const truncated = truncateToWidth(text, limit);
  return {
    preview: truncated.text,
    width: fullWidth,
    limit,
    truncated: truncated.truncated,
    overflow: truncated.truncated ? round2(Math.max(0, fullWidth - limit)) : 0,
  };
}

export function evaluateSubject(
  subject: string,
  preheader: string,
  profiles: readonly ClientProfile[] = PROFILES,
  options: EvaluateOptions = {},
): EvaluateResult {
  const warnings: string[] = [];

  const cappedSubject = capCodePoints(subject, MAX_SUBJECT_CHARS);
  if (cappedSubject.capped) {
    warnings.push(
      `Subject line exceeds ${MAX_SUBJECT_CHARS} characters; only the first ${MAX_SUBJECT_CHARS} characters were measured.`,
    );
  }
  const cappedPreheader = capCodePoints(preheader, MAX_PREHEADER_CHARS);
  if (cappedPreheader.capped) {
    warnings.push(
      `Preheader exceeds ${MAX_PREHEADER_CHARS} characters; only the first ${MAX_PREHEADER_CHARS} characters were measured.`,
    );
  }

  const normalizedSubject = normalizeForMeasurement(cappedSubject.text);
  const normalizedPreheader = normalizeForMeasurement(cappedPreheader.text);

  const activeProfiles: ClientProfile[] = [...profiles];
  if (options.customWidth !== undefined) {
    const customWidth = options.customWidth;
    if (
      Number.isInteger(customWidth) &&
      customWidth >= MIN_CUSTOM_WIDTH &&
      customWidth <= MAX_CUSTOM_WIDTH
    ) {
      activeProfiles.push({
        id: "custom",
        label: "Custom width",
        client: "Custom",
        device: "Custom",
        subjectWidth: customWidth,
        preheaderWidth: customWidth,
        notes: "Uses your custom column budget for both the subject line and the preheader.",
      });
    } else {
      warnings.push(
        `Custom width must be a whole number between ${MIN_CUSTOM_WIDTH} and ${MAX_CUSTOM_WIDTH} columns; the custom profile was skipped.`,
      );
    }
  }

  const subjectWidth = approxWidth(normalizedSubject);
  const preheaderWidth = approxWidth(normalizedPreheader);

  const results: ProfilePreviewResult[] = activeProfiles.map((profile) => ({
    profileId: profile.id,
    label: profile.label,
    client: profile.client,
    device: profile.device,
    subject: buildField(normalizedSubject, subjectWidth, profile.subjectWidth),
    preheader: buildField(normalizedPreheader, preheaderWidth, profile.preheaderWidth),
  }));

  return { results, warnings };
}
