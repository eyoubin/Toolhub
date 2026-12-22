import {
  DEFAULT_QUALITY,
  FORMAT_INFO,
  MAX_DIMENSION,
  MAX_FILES,
  MAX_FILE_BYTES,
  SUPPORTED_INPUT_EXTENSIONS,
  type FileMeta,
  type ImageValidationError,
  type OutputFormat,
  type ResizeOptions,
  type TargetSize,
  type ValidateFilesResult,
} from "./types";

const EXTENSION_SET = new Set<string>(SUPPORTED_INPUT_EXTENSIONS);

const UNSAFE_FILENAME_CHARS = /[<>:"/\\|?*\u0000-\u001f]/g;

const OUTPUT_SUFFIX: Record<OutputFormat, string> = {
  png: "",
  jpeg: "-compressed",
  webp: "-web",
};

const OUTPUT_EXTENSION: Record<OutputFormat, string> = {
  png: "png",
  jpeg: "jpg",
  webp: "webp",
};

function basename(name: string): string {
  const parts = name.split(/[\\/]/);
  return parts[parts.length - 1] ?? "";
}

function extensionOf(name: string): string {
  const base = basename(name);
  const dot = base.lastIndexOf(".");
  if (dot <= 0) return "";
  return base.slice(dot + 1).toLowerCase();
}

function positiveNumber(value: number | undefined): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    return undefined;
  }
  return value;
}

function clamp(value: number, min: number, max: number): number {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function formatLabel(format: OutputFormat): string {
  return FORMAT_INFO[format].label;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) {
    const kb = bytes / 1024;
    return `${kb.toFixed(kb < 10 ? 1 : 0)} KB`;
  }
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(mb < 10 ? 1 : 0)} MB`;
}

export function isSupportedFileName(name: string): boolean {
  return EXTENSION_SET.has(extensionOf(name));
}

export function validateFiles(files: readonly FileMeta[]): ValidateFilesResult {
  if (files.length === 0) {
    const message = "Select at least one PNG, JPEG, or WebP image.";
    return {
      ok: false,
      state: "no-files",
      message,
      errors: [{ state: "no-files", message }],
    };
  }

  const errors: ImageValidationError[] = [];

  if (files.length > MAX_FILES) {
    errors.push({
      state: "too-many-files",
      message: `This converter handles up to ${MAX_FILES} images at a time. You selected ${files.length}. Remove some images or work in smaller batches.`,
    });
  }

  for (const file of files) {
    if (!EXTENSION_SET.has(extensionOf(file.name))) {
      errors.push({
        state: "unsupported-type",
        fileName: file.name,
        message: `"${file.name}" is not a PNG, JPEG, or WebP image. Supported extensions are .png, .jpg, .jpeg, and .webp.`,
      });
    }

    if (!Number.isFinite(file.size) || file.size <= 0) {
      errors.push({
        state: "empty-file",
        fileName: file.name,
        message: `"${file.name}" is empty (0 bytes) and cannot be converted.`,
      });
    } else if (file.size > MAX_FILE_BYTES) {
      errors.push({
        state: "too-large",
        fileName: file.name,
        message: `"${file.name}" is ${formatBytes(file.size)}. The limit is ${formatBytes(MAX_FILE_BYTES)} per file.`,
      });
    }
  }

  if (errors.length === 0) return { ok: true };

  return {
    ok: false,
    state: errors[0].state,
    message: errors[0].message,
    errors,
  };
}

export function computeTargetSize(
  width: number,
  height: number,
  options: ResizeOptions = {},
): TargetSize {
  const sourceWidth = positiveNumber(width) ?? 1;
  const sourceHeight = positiveNumber(height) ?? 1;

  const factors: number[] = [];

  const scalePercent = positiveNumber(options.scalePercent);
  if (scalePercent !== undefined) factors.push(scalePercent / 100);

  const maxWidth = positiveNumber(options.maxWidth);
  if (maxWidth !== undefined) factors.push(maxWidth / sourceWidth);

  const maxHeight = positiveNumber(options.maxHeight);
  if (maxHeight !== undefined) factors.push(maxHeight / sourceHeight);

  let scale = factors.length > 0 ? Math.min(...factors) : 1;
  if (options.allowUpscale !== true) scale = Math.min(scale, 1);

  scale = Math.min(scale, MAX_DIMENSION / sourceWidth, MAX_DIMENSION / sourceHeight);
  if (!Number.isFinite(scale) || scale <= 0) scale = 1;

  return {
    width: clamp(Math.round(sourceWidth * scale), 1, MAX_DIMENSION),
    height: clamp(Math.round(sourceHeight * scale), 1, MAX_DIMENSION),
  };
}

export function clampQuality(format: OutputFormat, quality: number | undefined): number | undefined {
  if (format === "png") return undefined;
  if (typeof quality !== "number" || !Number.isFinite(quality)) return DEFAULT_QUALITY;
  return clamp(quality, 0, 1);
}

export function buildOutputName(originalName: string, format: OutputFormat): string {
  const raw = typeof originalName === "string" ? originalName : "";
  const fileName = basename(raw).replace(UNSAFE_FILENAME_CHARS, "-").trim();
  const dot = fileName.lastIndexOf(".");
  let base = dot > 0 ? fileName.slice(0, dot) : fileName;
  base = base
    .replace(/^\.+/, "")
    .replace(/[. ]+$/g, "")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .trim();
  if (base.length === 0) base = "image";
  return `${base}${OUTPUT_SUFFIX[format]}.${OUTPUT_EXTENSION[format]}`;
}

export function savingsPercent(originalBytes: number, outputBytes: number): number {
  if (!Number.isFinite(originalBytes) || originalBytes <= 0 || !Number.isFinite(outputBytes)) {
    return 0;
  }
  const ratio = (1 - outputBytes / originalBytes) * 100;
  const rounded = Math.round(ratio * 10) / 10;
  return Object.is(rounded, -0) ? 0 : rounded;
}
