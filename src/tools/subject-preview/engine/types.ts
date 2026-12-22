export type ClientName = "Gmail" | "Outlook" | "Apple Mail";
export type DeviceName = "Desktop" | "Mobile";
export type ProfileClient = ClientName | "Custom";
export type ProfileDevice = DeviceName | "Custom";

export interface ClientProfile {
  id: string;
  label: string;
  client: ProfileClient;
  device: ProfileDevice;
  /** Approximate column budget for the subject line. */
  subjectWidth: number;
  /** Approximate column budget for the preheader. */
  preheaderWidth: number;
  notes: string;
}

export interface TruncateResult {
  text: string;
  width: number;
  truncated: boolean;
  keptCodePoints: number;
  totalCodePoints: number;
}

export interface FieldPreview {
  preview: string;
  /** Approximate column width of the full normalized input (before truncation). */
  width: number;
  limit: number;
  truncated: boolean;
  /** Columns past the limit when truncated, otherwise 0. */
  overflow: number;
}

export interface ProfilePreviewResult {
  profileId: string;
  label: string;
  client: ProfileClient;
  device: ProfileDevice;
  subject: FieldPreview;
  preheader: FieldPreview;
}

export interface EvaluateOptions {
  /** Optional custom subject/preheader column budget (whole number, 1 to 200). */
  customWidth?: number;
}

export interface EvaluateResult {
  results: ProfilePreviewResult[];
  warnings: string[];
}
