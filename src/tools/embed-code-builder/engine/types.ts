export const MAX_URL_LENGTH = 2048;
export const MIN_WIDTH = 200;
export const MAX_WIDTH = 1200;
export const MIN_HEIGHT = 100;
export const MAX_HEIGHT = 800;
export const DEFAULT_YOUTUBE_WIDTH = 560;
export const DEFAULT_YOUTUBE_HEIGHT = 315;
export const DEFAULT_FACEBOOK_WIDTH = 500;
export const DEFAULT_FACEBOOK_HEIGHT = 280;
export const DEFAULT_CAPTION = "View post";
export const MAX_CAPTION_LENGTH = 200;

export type Platform = "youtube" | "x" | "instagram" | "facebook" | "tiktok";

export type EmbedKind = "video" | "short" | "live" | "post";

export interface ParsedLink {
  platform: Platform;
  platformLabel: string;
  kind: EmbedKind;
  id: string;
  handle: string | null;
  canonicalUrl: string;
}

export type EmbedErrorKind =
  | "empty-input"
  | "too-long"
  | "invalid-url"
  | "unsupported-host"
  | "not-a-post-url"
  | "unresolved-short-link";

export interface EmbedError {
  ok: false;
  kind: EmbedErrorKind;
  message: string;
}

export interface EmbedOptions {
  youtubePrivacyEnhanced?: boolean;
  width?: number;
  height?: number;
  caption?: string;
}

export interface EmbedSuccess extends ParsedLink {
  ok: true;
  code: string;
  notes: string[];
}

export type EmbedResult = EmbedSuccess | EmbedError;

export type ParseResult =
  | { ok: true; link: ParsedLink }
  | EmbedError;