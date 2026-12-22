import {
  MAX_FILE_BYTES,
  type EngineOptions,
  type JpegSegment,
  type ParseJpegResult,
  type RemovedSegment,
  type SegmentKind,
  type StripMetadataResult,
} from "./types";

const MARKER_NAMES: Record<number, string> = {
  0x01: "TEM",
  0xc0: "SOF0",
  0xc1: "SOF1",
  0xc2: "SOF2",
  0xc3: "SOF3",
  0xc4: "DHT",
  0xc5: "SOF5",
  0xc6: "SOF6",
  0xc7: "SOF7",
  0xc8: "JPG",
  0xc9: "SOF9",
  0xca: "SOF10",
  0xcb: "SOF11",
  0xcc: "DAC",
  0xcd: "SOF13",
  0xce: "SOF14",
  0xcf: "SOF15",
  0xd8: "SOI",
  0xd9: "EOI",
  0xd0: "RST0",
  0xd1: "RST1",
  0xd2: "RST2",
  0xd3: "RST3",
  0xd4: "RST4",
  0xd5: "RST5",
  0xd6: "RST6",
  0xd7: "RST7",
  0xda: "SOS",
  0xdb: "DQT",
  0xdc: "DNL",
  0xdd: "DRI",
  0xde: "DHP",
  0xdf: "EXP",
  0xfe: "COM",
};

const SOF_MARKERS = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);

const EXIF_PREFIX = [0x45, 0x78, 0x69, 0x66, 0x00, 0x00];
const XMP_PRIMARY_PREFIX = "http://ns.adobe.com/xap/1.0/\0";
const XMP_EXTENSION_PREFIX = "http://ns.adobe.com/xmp/extension/";
const PHOTOSHOP_PREFIX = "Photoshop 3.0\0";
const JFIF_PREFIX = "JFIF\0";
const ICC_PREFIX = "ICC_PROFILE\0";

function matchesBytes(bytes: Uint8Array, offset: number, length: number, expected: readonly number[]): boolean {
  if (length < expected.length) return false;
  for (let index = 0; index < expected.length; index += 1) {
    if (bytes[offset + index] !== expected[index]) return false;
  }
  return true;
}

function matchesAscii(bytes: Uint8Array, offset: number, length: number, expected: string): boolean {
  if (length < expected.length) return false;
  for (let index = 0; index < expected.length; index += 1) {
    if (bytes[offset + index] !== expected.charCodeAt(index)) return false;
  }
  return true;
}

function markerName(marker: number): string {
  if (marker >= 0xe0 && marker <= 0xef) return `APP${marker - 0xe0}`;
  return MARKER_NAMES[marker] ?? `0xFF${marker.toString(16).toUpperCase().padStart(2, "0")}`;
}

function classifySegment(bytes: Uint8Array, segment: JpegSegment): SegmentKind {
  const { marker, payloadOffset, payloadLength } = segment;
  if (marker === 0xe0) {
    return matchesAscii(bytes, payloadOffset, payloadLength, JFIF_PREFIX) ? "jfif" : "other";
  }
  if (marker === 0xe1) {
    if (matchesBytes(bytes, payloadOffset, payloadLength, EXIF_PREFIX)) return "exif";
    if (
      matchesAscii(bytes, payloadOffset, payloadLength, XMP_PRIMARY_PREFIX) ||
      matchesAscii(bytes, payloadOffset, payloadLength, XMP_EXTENSION_PREFIX)
    ) {
      return "xmp";
    }
    return "other";
  }
  if (marker === 0xe2) {
    return matchesAscii(bytes, payloadOffset, payloadLength, ICC_PREFIX) ? "icc" : "other";
  }
  if (marker === 0xed) {
    return matchesAscii(bytes, payloadOffset, payloadLength, PHOTOSHOP_PREFIX) ? "iptc" : "other";
  }
  if (marker === 0xfe) return "comment";
  return "other";
}

function isMetadataKind(kind: SegmentKind): boolean {
  return kind === "exif" || kind === "xmp" || kind === "iptc" || kind === "comment";
}

function metadataLabel(kind: SegmentKind): string {
  switch (kind) {
    case "exif":
      return "EXIF (APP1)";
    case "xmp":
      return "XMP (APP1)";
    case "iptc":
      return "IPTC/Photoshop (APP13)";
    case "comment":
      return "Comment (COM)";
    default:
      return "Metadata";
  }
}

function keptLabel(kind: SegmentKind, segment: JpegSegment): string {
  if (kind === "jfif") return "APP0 (JFIF)";
  if (kind === "icc") return "APP2 (ICC profile)";
  return segment.name;
}

function findEoiEnd(bytes: Uint8Array, from: number): number {
  for (let index = from; index < bytes.length - 1; index += 1) {
    if (bytes[index] === 0xff && bytes[index + 1] === 0xd9) return index + 2;
  }
  return bytes.length;
}

function concatParts(parts: Uint8Array[]): Uint8Array {
  let total = 0;
  for (const part of parts) total += part.length;
  const output = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    output.set(part, offset);
    offset += part.length;
  }
  return output;
}

export function parseJpegSegments(bytes: Uint8Array): ParseJpegResult {
  if (bytes.length < 2 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    return { ok: false, message: "The file does not start with a JPEG SOI marker." };
  }

  const segments: JpegSegment[] = [];
  let offset = 2;
  let scanStart = -1;

  while (offset < bytes.length) {
    if (bytes[offset] !== 0xff) {
      return { ok: false, message: `Expected a JPEG marker at byte offset ${offset}.` };
    }

    let markerPos = offset;
    while (markerPos < bytes.length && bytes[markerPos] === 0xff) markerPos += 1;
    if (markerPos >= bytes.length) {
      return { ok: false, message: "The JPEG ends in the middle of a marker." };
    }

    const marker = bytes[markerPos] as number;
    const markerStart = markerPos - 1;

    if (marker === 0x00) {
      return { ok: false, message: `Invalid JPEG marker 0xFF00 at byte offset ${markerStart}.` };
    }
    if (marker === 0xd8) {
      return { ok: false, message: "Unexpected JPEG SOI marker inside the image." };
    }
    if (marker === 0xd9) {
      return { ok: false, message: "The JPEG ends with EOI before any image scan (SOS)." };
    }

    const standalone = marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7);
    if (standalone) {
      segments.push({
        marker,
        name: markerName(marker),
        offset: markerStart,
        length: 2,
        payloadOffset: markerPos + 1,
        payloadLength: 0,
      });
      offset = markerPos + 1;
      continue;
    }

    if (markerPos + 3 > bytes.length) {
      return { ok: false, message: `Truncated JPEG segment at byte offset ${markerStart}.` };
    }

    const declaredLength = ((bytes[markerPos + 1] as number) << 8) | (bytes[markerPos + 2] as number);
    if (declaredLength < 2) {
      return { ok: false, message: `Invalid JPEG segment length at byte offset ${markerStart}.` };
    }

    const segmentEnd = markerStart + 2 + declaredLength;
    if (segmentEnd > bytes.length) {
      return { ok: false, message: `JPEG segment at byte offset ${markerStart} extends past the end of the file.` };
    }

    const segment: JpegSegment = {
      marker,
      name: markerName(marker),
      offset: markerStart,
      length: 2 + declaredLength,
      payloadOffset: markerPos + 3,
      payloadLength: declaredLength - 2,
    };
    segments.push(segment);

    if (marker === 0xda) {
      scanStart = markerStart;
      break;
    }

    offset = segmentEnd;
  }

  if (scanStart < 0) {
    return { ok: false, message: "No SOS marker was found, so the JPEG has no image scan." };
  }

  const sos = segments[segments.length - 1];
  const scanDataStart = sos ? sos.offset + sos.length : scanStart + 2;
  let eoiFound = false;
  for (let index = scanDataStart; index < bytes.length - 1; index += 1) {
    if (bytes[index] === 0xff && bytes[index + 1] === 0xd9) {
      eoiFound = true;
      break;
    }
  }
  if (!eoiFound) {
    return { ok: false, message: "The JPEG is missing an EOI marker after the image scan." };
  }

  return { ok: true, segments, scanStart };
}

export interface JpegDimensions {
  width: number;
  height: number;
}

export function readJpegDimensions(bytes: Uint8Array, segments: JpegSegment[]): JpegDimensions | null {
  for (const segment of segments) {
    if (!SOF_MARKERS.has(segment.marker) || segment.payloadLength < 5) continue;
    const start = segment.payloadOffset;
    const height = ((bytes[start + 1] as number) << 8) | (bytes[start + 2] as number);
    const width = ((bytes[start + 3] as number) << 8) | (bytes[start + 4] as number);
    if (width > 0 && height > 0) return { width, height };
  }
  return null;
}

export function stripMetadata(bytes: Uint8Array, options: EngineOptions = {}): StripMetadataResult {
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

  const removed: RemovedSegment[] = [];
  const keptSegments: string[] = [];
  const warnings: string[] = [];
  let hasIcc = false;
  let hasJfif = false;

  for (const segment of parsed.segments) {
    const kind = classifySegment(bytes, segment);
    if (isMetadataKind(kind)) {
      removed.push({ marker: segment.marker, name: metadataLabel(kind), bytes: segment.length });
      continue;
    }
    if (kind === "icc") hasIcc = true;
    if (kind === "jfif") hasJfif = true;
    keptSegments.push(keptLabel(kind, segment));
  }

  if (hasIcc) {
    warnings.push("APP2 ICC color profile was kept because it is not personal metadata.");
  }
  if (hasJfif) {
    warnings.push("APP0 JFIF header was kept.");
  }

  if (removed.length === 0) {
    warnings.push("No removable metadata segments were found; the output is identical to the input.");
    const copy = bytes.slice();
    return {
      ok: true,
      output: copy,
      removed,
      keptSegments,
      originalBytes: bytes.length,
      outputBytes: copy.length,
      warnings,
    };
  }

  const parts: Uint8Array[] = [bytes.subarray(0, 2)];
  for (const segment of parsed.segments) {
    if (segment.offset >= parsed.scanStart) break;
    const kind = classifySegment(bytes, segment);
    if (isMetadataKind(kind)) continue;
    parts.push(bytes.subarray(segment.offset, segment.offset + segment.length));
  }

  const sos = parsed.segments[parsed.segments.length - 1];
  const scanDataStart = sos ? sos.offset + sos.length : parsed.scanStart + 2;
  const eoiEnd = findEoiEnd(bytes, scanDataStart);
  parts.push(bytes.subarray(parsed.scanStart, eoiEnd));

  const output = concatParts(parts);
  return {
    ok: true,
    output,
    removed,
    keptSegments,
    originalBytes: bytes.length,
    outputBytes: output.length,
    warnings,
  };
}