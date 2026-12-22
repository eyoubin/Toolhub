export const MAX_FILE_BYTES = 50 * 1024 * 1024;

export interface JpegSegment {
  marker: number;
  name: string;
  offset: number;
  length: number;
  payloadOffset: number;
  payloadLength: number;
}

export type ParseJpegResult =
  | { ok: true; segments: JpegSegment[]; scanStart: number }
  | { ok: false; message: string };

export type SegmentKind = "exif" | "xmp" | "iptc" | "comment" | "jfif" | "icc" | "other";

export interface RemovedSegment {
  marker: number;
  name: string;
  bytes: number;
}

export interface EngineOptions {
  maxBytes?: number;
}

export type StripErrorKind = "not-jpeg" | "too-large" | "invalid-jpeg" | "empty";

export type StripMetadataResult =
  | {
      ok: true;
      output: Uint8Array;
      removed: RemovedSegment[];
      keptSegments: string[];
      originalBytes: number;
      outputBytes: number;
      warnings: string[];
    }
  | { ok: false; kind: StripErrorKind; message: string };

export type ReadExifErrorKind = "not-jpeg" | "too-large" | "empty" | "invalid-jpeg";

export interface ExifGps {
  latitude: number;
  longitude: number;
}

export type ReadExifResult =
  | {
      ok: true;
      metadata: Record<string, unknown>;
      hasGps: boolean;
      gps: ExifGps | null;
      tagsFound: number;
      warnings: string[];
    }
  | { ok: false; kind: ReadExifErrorKind; message: string };