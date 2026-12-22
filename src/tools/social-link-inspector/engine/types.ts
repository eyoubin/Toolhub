export const MAX_URL_LENGTH = 2048;

export type SocialPlatform = "x" | "youtube" | "instagram" | "facebook" | "tiktok";

export type SocialUrlErrorKind =
  | "empty-input"
  | "too-long"
  | "invalid-url"
  | "unsupported-host"
  | "not-a-post-url";

export interface SocialUrlReport {
  ok: true;
  platform: SocialPlatform;
  platformLabel: string;
  kind: string;
  id: string;
  /** Account handle without a leading @, or null when the URL shape has none. */
  handle: string | null;
  canonicalUrl: string;
  /** Trimmed input as pasted, before any scheme is added. */
  originalUrl: string;
  /**
   * False for short links that redirect on the platform (Facebook /share and
   * fb.watch, TikTok vm./vt. and /t/). Those URLs are never expanded offline.
   */
  resolved: boolean;
  warnings: string[];
}

export interface SocialUrlError {
  ok: false;
  kind: SocialUrlErrorKind;
  message: string;
}

export type SocialUrlInspection = SocialUrlReport | SocialUrlError;
