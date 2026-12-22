/** Shared types, constants, and limits for the on-device image converter. */

export const MAX_FILES = 10;
export const MAX_FILE_BYTES = 25 * 1024 * 1024;
export const MAX_DIMENSION = 8192;

export const DEFAULT_QUALITY = 0.85;
export const MIN_QUALITY = 0.5;
export const MAX_QUALITY = 1;

export const OUTPUT_FORMATS = ["png", "jpeg", "webp"] as const;

export type OutputFormat = (typeof OUTPUT_FORMATS)[number];

export interface OutputFormatInfo {
  format: OutputFormat;
  mime: string;
  extension: string;
  label: string;
}

export const FORMAT_INFO: Record<OutputFormat, OutputFormatInfo> = {
  png: { format: "png", mime: "image/png", extension: "png", label: "PNG" },
  jpeg: { format: "jpeg", mime: "image/jpeg", extension: "jpg", label: "JPEG" },
  webp: { format: "webp", mime: "image/webp", extension: "webp", label: "WebP" },
};

export const SUPPORTED_INPUT_EXTENSIONS = ["png", "jpg", "jpeg", "webp"] as const;

export type ImageErrorState =
  | "no-files"
  | "too-many-files"
  | "empty-file"
  | "too-large"
  | "unsupported-type"
  | "invalid-options"
  | "decode-failed"
  | "encode-failed"
  | "webp-unsupported"
  | "unknown";

export interface FileMeta {
  name: string;
  size: number;
}

export interface ImageValidationError {
  state: ImageErrorState;
  message: string;
  fileName?: string;
}

export type ValidateFilesResult =
  | { ok: true }
  | {
      ok: false;
      state: ImageErrorState;
      message: string;
      errors: ImageValidationError[];
    };

export interface ResizeOptions {
  maxWidth?: number;
  maxHeight?: number;
  scalePercent?: number;
  allowUpscale?: boolean;
}

export interface TargetSize {
  width: number;
  height: number;
}

export interface ConvertOptions extends ResizeOptions {
  format: OutputFormat;
  quality?: number;
}

export interface ConvertSuccess {
  ok: true;
  blob: Blob;
  name: string;
  mime: string;
  width: number;
  height: number;
  sourceWidth: number;
  sourceHeight: number;
  originalBytes: number;
  outputBytes: number;
}

export interface ConvertFailure {
  ok: false;
  state: ImageErrorState;
  message: string;
}

export type ConvertResult = ConvertSuccess | ConvertFailure;
