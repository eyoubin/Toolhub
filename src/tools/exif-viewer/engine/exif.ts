import {
  MAX_FILE_BYTES,
  type EngineOptions,
  type ExifGps,
  type ReadExifResult,
} from "./types";
import { parseJpegSegments, readJpegDimensions } from "./jpeg";

const NO_EXIF_WARNING = "No EXIF metadata was found in this JPEG.";
const MAX_METADATA_KEYS = 100;
const MAX_STRING_LENGTH = 500;
const MAX_ARRAY_ITEMS = 50;
const MAX_OBJECT_KEYS = 40;
const MAX_DEPTH = 3;

function normalizeValue(value: unknown, depth: number): unknown {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString();
  }
  if (typeof value === "string") {
    return value.length > MAX_STRING_LENGTH ? `${value.slice(0, MAX_STRING_LENGTH)}...` : value;
  }
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "boolean") return value;
  if (typeof value === "bigint") return value.toString();
  if (typeof value === "function" || typeof value === "symbol") return undefined;
  if (value instanceof ArrayBuffer) return undefined;
  if (ArrayBuffer.isView(value)) return undefined;
  if (Array.isArray(value)) {
    if (depth >= MAX_DEPTH) return undefined;
    const items: unknown[] = [];
    for (const item of value.slice(0, MAX_ARRAY_ITEMS)) {
      const normalized = normalizeValue(item, depth + 1);
      if (normalized !== undefined) items.push(normalized);
    }
    return items;
  }
  if (typeof value === "object") {
    if (depth >= MAX_DEPTH) return undefined;
    const record = value as Record<string, unknown>;
    const output: Record<string, unknown> = {};
    for (const [key, nested] of Object.entries(record).slice(0, MAX_OBJECT_KEYS)) {
      const normalized = normalizeValue(nested, depth + 1);
      if (normalized !== undefined) output[key] = normalized;
    }
    return output;
  }
  return undefined;
}

function toCoordinate(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export async function readExif(bytes: Uint8Array, options: EngineOptions = {}): Promise<ReadExifResult> {
  const maxBytes = options.maxBytes ?? MAX_FILE_BYTES;
  if (bytes.length === 0) {
    return { ok: false, kind: "empty", message: "The selected file is empty." };
  }
  if (bytes.length > maxBytes) {
    return { ok: false, kind: "too-large", message: "This file is larger than the size limit." };
  }
  if (bytes.length < 2 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    return {
      ok: false,
      kind: "not-jpeg",
      message: "This file is not a JPEG image. Only .jpg and .jpeg files are supported.",
    };
  }

  const parsed = parseJpegSegments(bytes);
  if (!parsed.ok) {
    return { ok: false, kind: "invalid-jpeg", message: parsed.message };
  }

  let raw: unknown;
  try {
    const exifrModule = await import("exifr");
    const exifr = exifrModule.default;
    const copy = bytes.slice();
    const parseOptions = {
      gps: true,
      tiff: true,
      exif: true,
      icc: false,
      iptc: false,
      xmp: false,
      jfif: false,
    };
    raw = await exifr.parse(copy, parseOptions);
  } catch {
    return {
      ok: true,
      metadata: {},
      hasGps: false,
      gps: null,
      tagsFound: 0,
      warnings: ["EXIF metadata could not be parsed from this JPEG."],
    };
  }

  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {
      ok: true,
      metadata: {},
      hasGps: false,
      gps: null,
      tagsFound: 0,
      warnings: [NO_EXIF_WARNING],
    };
  }

  const record = raw as Record<string, unknown>;
  const rawEntries = Object.entries(record);
  if (rawEntries.length === 0) {
    return {
      ok: true,
      metadata: {},
      hasGps: false,
      gps: null,
      tagsFound: 0,
      warnings: [NO_EXIF_WARNING],
    };
  }

  const metadata: Record<string, unknown> = {};
  const warnings: string[] = [];
  let droppedBinary = 0;
  let truncatedKeys = 0;

  for (let index = 0; index < rawEntries.length; index += 1) {
    const [key, value] = rawEntries[index] as [string, unknown];
    if (Object.keys(metadata).length >= MAX_METADATA_KEYS) {
      truncatedKeys = rawEntries.length - index;
      break;
    }
    const normalized = normalizeValue(value, 0);
    if (normalized === undefined) {
      droppedBinary += 1;
      continue;
    }
    metadata[key] = normalized;
  }

  const dimensions = readJpegDimensions(bytes, parsed.segments);
  if (dimensions) {
    if (metadata.ImageWidth === undefined && Object.keys(metadata).length < MAX_METADATA_KEYS) {
      metadata.ImageWidth = dimensions.width;
    }
    if (metadata.ImageHeight === undefined && Object.keys(metadata).length < MAX_METADATA_KEYS) {
      metadata.ImageHeight = dimensions.height;
    }
  }

  const latitude = toCoordinate(record.latitude);
  const longitude = toCoordinate(record.longitude);
  let gps: ExifGps | null = null;
  if (
    latitude !== null &&
    longitude !== null &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  ) {
    gps = { latitude, longitude };
  }
  const hasGpsKeys = Object.keys(record).some(
    (key) => key.startsWith("GPS") || key === "latitude" || key === "longitude",
  );
  const hasGps = gps !== null || hasGpsKeys;

  if (droppedBinary > 0) {
    warnings.push(`${droppedBinary} binary metadata tag(s) were omitted.`);
  }
  if (truncatedKeys > 0) {
    warnings.push(`Only the first ${MAX_METADATA_KEYS} metadata tags are shown.`);
  }

  const tagsFound = Object.keys(metadata).length;
  if (tagsFound === 0) {
    warnings.push(NO_EXIF_WARNING);
  }

  return {
    ok: true,
    metadata,
    hasGps,
    gps,
    tagsFound,
    warnings,
  };
}