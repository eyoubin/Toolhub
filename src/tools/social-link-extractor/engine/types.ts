export const MAX_INPUT_BYTES = 2 * 1024 * 1024;
export const MAX_LINKS = 1000;

export type LinkPlatform = "x" | "youtube" | "instagram" | "facebook" | "tiktok" | "other";

export interface ExtractedLink {
  platform: LinkPlatform; platformLabel: string; kind: string; id: string | null; handle: string | null;
  canonicalUrl: string; originalUrl: string; resolved: boolean; occurrences: number;
}

export interface ExtractOptions {
  includeAll?: boolean; maxBytes?: number; maxLinks?: number;
}

export type ExtractResult =
  | {
      state: "success"; links: ExtractedLink[]; totalFound: number; shown: number; truncated: boolean;
      supportedCount: number; otherCount: number; warnings: string[];
    }
  | { state: "empty-input" }
  | { state: "too-large"; byteLength: number; maxBytes: number }
  | { state: "no-links"; message: string };

export function inputByteLength(input: string): number {
  return new TextEncoder().encode(input).length;
}