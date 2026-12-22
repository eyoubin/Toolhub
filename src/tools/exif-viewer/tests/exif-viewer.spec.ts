import { describe, expect, it } from "vitest";
import {
  MAX_FILE_BYTES,
  parseJpegSegments,
  readExif,
  stripMetadata,
} from "../engine";

function ascii(text: string): Uint8Array {
  const out = new Uint8Array(text.length);
  for (let index = 0; index < text.length; index += 1) out[index] = text.charCodeAt(index);
  return out;
}

function asciiZ(text: string): Uint8Array {
  const out = new Uint8Array(text.length + 1);
  for (let index = 0; index < text.length; index += 1) out[index] = text.charCodeAt(index);
  return out;
}

function concat(parts: Uint8Array[]): Uint8Array {
  let total = 0;
  for (const part of parts) total += part.length;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

function segment(marker: number, payload: Uint8Array): Uint8Array {
  const length = payload.length + 2;
  const out = new Uint8Array(4 + payload.length);
  out[0] = 0xff;
  out[1] = marker;
  out[2] = (length >> 8) & 0xff;
  out[3] = length & 0xff;
  out.set(payload, 4);
  return out;
}

function buildTiff(options: { withGps?: boolean } = {}): Uint8Array {
  const withGps = options.withGps === true;
  const make = asciiZ("QACorp");
  const model = asciiZ("QACam");
  const software = asciiZ("QATest 1.0");
  const date = asciiZ("2026:12:18 10:00:00");
  const dateOriginal = asciiZ("2026:12:18 10:00:00");

  const ifd0Count = withGps ? 7 : 6;
  const ifd0Offset = 8;
  let cursor = ifd0Offset + 2 + ifd0Count * 12 + 4;
  const makeOffset = cursor;
  cursor += make.length;
  const modelOffset = cursor;
  cursor += model.length;
  const softwareOffset = cursor;
  cursor += software.length;
  const dateOffset = cursor;
  cursor += date.length;
  const exifIfdOffset = cursor;
  cursor += 2 + 3 * 12 + 4;
  const dateOriginalOffset = cursor;
  cursor += dateOriginal.length;
  let gpsIfdOffset = 0;
  let latOffset = 0;
  let lonOffset = 0;
  if (withGps) {
    gpsIfdOffset = cursor;
    cursor += 2 + 5 * 12 + 4;
    latOffset = cursor;
    cursor += 3 * 8;
    lonOffset = cursor;
    cursor += 3 * 8;
  }

  const out = new Uint8Array(cursor);
  const view = new DataView(out.buffer);
  out.set([0x49, 0x49, 0x2a, 0x00], 0);
  view.setUint32(4, ifd0Offset, true);

  let p = ifd0Offset;
  view.setUint16(p, ifd0Count, true);
  p += 2;
  const writeEntry = (tag: number, type: number, count: number, value: number) => {
    view.setUint16(p, tag, true);
    p += 2;
    view.setUint16(p, type, true);
    p += 2;
    view.setUint32(p, count, true);
    p += 4;
    view.setUint32(p, value, true);
    p += 4;
  };

  writeEntry(0x010f, 2, make.length, makeOffset);
  writeEntry(0x0110, 2, model.length, modelOffset);
  writeEntry(0x0112, 3, 1, 1);
  writeEntry(0x0131, 2, software.length, softwareOffset);
  writeEntry(0x0132, 2, date.length, dateOffset);
  writeEntry(0x8769, 4, 1, exifIfdOffset);
  if (withGps) writeEntry(0x8825, 4, 1, gpsIfdOffset);
  view.setUint32(p, 0, true);

  out.set(make, makeOffset);
  out.set(model, modelOffset);
  out.set(software, softwareOffset);
  out.set(date, dateOffset);

  p = exifIfdOffset;
  view.setUint16(p, 3, true);
  p += 2;
  writeEntry(0x9003, 2, dateOriginal.length, dateOriginalOffset);
  writeEntry(0xa002, 4, 1, 640);
  writeEntry(0xa003, 4, 1, 480);
  view.setUint32(p, 0, true);
  out.set(dateOriginal, dateOriginalOffset);

  if (withGps) {
    p = gpsIfdOffset;
    view.setUint16(p, 5, true);
    p += 2;
    writeEntry(0x0000, 1, 4, 0x00000302);
    writeEntry(0x0001, 2, 2, 0x0000004e);
    writeEntry(0x0002, 5, 3, latOffset);
    writeEntry(0x0003, 2, 2, 0x00000045);
    writeEntry(0x0004, 5, 3, lonOffset);
    view.setUint32(p, 0, true);
    const writeRational = (offset: number, numerator: number, denominator: number) => {
      view.setUint32(offset, numerator, true);
      view.setUint32(offset + 4, denominator, true);
    };
    writeRational(latOffset, 51, 1);
    writeRational(latOffset + 8, 30, 1);
    writeRational(latOffset + 16, 0, 1);
    writeRational(lonOffset, 0, 1);
    writeRational(lonOffset + 8, 7, 1);
    writeRational(lonOffset + 16, 30, 1);
  }

  return out;
}

interface FixtureOptions {
  exif?: boolean;
  gps?: boolean;
  xmp?: boolean;
  iptc?: boolean;
  comment?: boolean;
  icc?: boolean;
  sof?: boolean;
}

interface BuiltJpeg {
  bytes: Uint8Array;
  layout: { kind: string; offset: number; length: number }[];
  sosOffset: number;
  eoiOffset: number;
}

function buildJpeg(options: FixtureOptions = {}): BuiltJpeg {
  const parts: { kind: string; bytes: Uint8Array }[] = [];
  parts.push({ kind: "SOI", bytes: new Uint8Array([0xff, 0xd8]) });

  const jfifPayload = concat([
    ascii("JFIF\0"),
    new Uint8Array([1, 1, 0, 0, 1, 0, 1, 0, 0]),
  ]);
  parts.push({ kind: "APP0", bytes: segment(0xe0, jfifPayload) });

  if (options.exif) {
    const payload = concat([ascii("Exif\0\0"), buildTiff({ withGps: options.gps })]);
    parts.push({ kind: "APP1_EXIF", bytes: segment(0xe1, payload) });
  }
  if (options.xmp) {
    const xmp = '<x:xmpmeta xmlns:x="adobe:ns:meta/"></x:xmpmeta>';
    const payload = concat([ascii("http://ns.adobe.com/xap/1.0/\0"), ascii(xmp)]);
    parts.push({ kind: "APP1_XMP", bytes: segment(0xe1, payload) });
  }
  if (options.iptc) {
    const payload = concat([
      ascii("Photoshop 3.0\0"),
      new Uint8Array([0x38, 0x42, 0x49, 0x4d, 0x04, 0x04, 0x00, 0x00, 0x00, 0x00]),
    ]);
    parts.push({ kind: "APP13", bytes: segment(0xed, payload) });
  }
  if (options.comment) {
    parts.push({ kind: "COM", bytes: segment(0xfe, ascii("QC comment")) });
  }
  if (options.icc) {
    const payload = concat([
      ascii("ICC_PROFILE\0"),
      new Uint8Array([1, 1]),
      new Uint8Array([0x00, 0x11, 0x22, 0x33, 0x44, 0x55]),
    ]);
    parts.push({ kind: "APP2_ICC", bytes: segment(0xe2, payload) });
  }

  parts.push({ kind: "DQT", bytes: segment(0xdb, new Uint8Array([0x00, 0x00])) });

  if (options.sof) {
    const sofPayload = new Uint8Array([
      8,
      0x03, 0x00,
      0x04, 0x00,
      3,
      1, 0x11, 0,
      2, 0x11, 0,
      3, 0x11, 0,
    ]);
    parts.push({ kind: "SOF0", bytes: segment(0xc0, sofPayload) });
  }

  const sosPayload = new Uint8Array([3, 1, 0x00, 2, 0x11, 3, 0x11, 0, 0x3f, 0]);
  parts.push({ kind: "SOS", bytes: segment(0xda, sosPayload) });
  parts.push({ kind: "ENTROPY", bytes: new Uint8Array([0x12, 0x34, 0xff, 0x00, 0x56, 0x78]) });
  parts.push({ kind: "EOI", bytes: new Uint8Array([0xff, 0xd9]) });

  const layout: { kind: string; offset: number; length: number }[] = [];
  let offset = 0;
  for (const part of parts) {
    layout.push({ kind: part.kind, offset, length: part.bytes.length });
    offset += part.bytes.length;
  }
  const bytes = concat(parts.map((part) => part.bytes));
  const sos = layout.find((entry) => entry.kind === "SOS");
  const eoi = layout.find((entry) => entry.kind === "EOI");
  return {
    bytes,
    layout,
    sosOffset: sos?.offset ?? 0,
    eoiOffset: eoi?.offset ?? 0,
  };
}

describe("exif-viewer constants", () => {
  it("exposes the 50 MB cap", () => {
    expect(MAX_FILE_BYTES).toBe(50 * 1024 * 1024);
  });
});

describe("parseJpegSegments", () => {
  it("parses segment names, offsets, payloads, and stops at SOS", () => {
    const fixture = buildJpeg({
      exif: true,
      xmp: true,
      iptc: true,
      comment: true,
      icc: true,
      sof: true,
    });
    const result = parseJpegSegments(fixture.bytes);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.segments.map((s) => s.name)).toEqual([
      "APP0",
      "APP1",
      "APP1",
      "APP13",
      "COM",
      "APP2",
      "DQT",
      "SOF0",
      "SOS",
    ]);
    expect(result.scanStart).toBe(fixture.sosOffset);

    const expectedLayout = fixture.layout.filter(
      (entry) => entry.kind !== "SOI" && entry.kind !== "ENTROPY" && entry.kind !== "EOI",
    );
    expect(result.segments).toHaveLength(expectedLayout.length);
    for (let index = 0; index < expectedLayout.length; index += 1) {
      const segmentEntry = result.segments[index];
      const expected = expectedLayout[index];
      expect(segmentEntry?.offset).toBe(expected?.offset);
      expect(segmentEntry?.length).toBe(expected?.length);
      expect(segmentEntry?.payloadOffset).toBe((expected?.offset ?? 0) + 4);
      expect(segmentEntry?.payloadLength).toBe((expected?.length ?? 0) - 4);
    }

    const app0 = result.segments[0];
    expect(app0?.marker).toBe(0xe0);
    expect(app0?.payloadLength).toBe(14);
    const com = result.segments.find((s) => s.name === "COM");
    expect(com?.marker).toBe(0xfe);
    expect(com?.payloadLength).toBe("QC comment".length);
    const sos = result.segments[result.segments.length - 1];
    expect(sos?.marker).toBe(0xda);
    expect(sos?.name).toBe("SOS");
  });

  it("handles fill bytes and standalone markers before SOS", () => {
    const base = buildJpeg({ exif: false }).bytes;
    const padded = concat([base.subarray(0, 2), new Uint8Array([0xff]), base.subarray(2)]);
    const result = parseJpegSegments(padded);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.segments[0]?.name).toBe("APP0");
    expect(result.segments[0]?.offset).toBe(3);

    const withTem = concat([base.subarray(0, 2), new Uint8Array([0xff, 0x01, 0xff, 0xd0]), base.subarray(2)]);
    const temResult = parseJpegSegments(withTem);
    expect(temResult.ok).toBe(true);
    if (!temResult.ok) return;
    expect(temResult.segments.map((s) => s.name)).toEqual(["TEM", "RST0", "APP0", "DQT", "SOS"]);
    expect(temResult.segments[1]?.payloadLength).toBe(0);
    expect(temResult.segments[1]?.offset).toBe(4);
  });

  it("rejects non-JPEG, truncated, and no-SOS input", () => {
    expect(parseJpegSegments(ascii("not a jpeg")).ok).toBe(false);
    expect(parseJpegSegments(new Uint8Array([0xff, 0xd8, 0xff])).ok).toBe(false);
    expect(parseJpegSegments(new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0x00, 0x01])).ok).toBe(false);
    const noSos = concat([
      new Uint8Array([0xff, 0xd8]),
      segment(0xe0, ascii("JFIF\0")),
      new Uint8Array([0xff, 0xd9]),
    ]);
    expect(parseJpegSegments(noSos).ok).toBe(false);
  });

  it("requires an EOI marker after SOS", () => {
    const fixture = buildJpeg({ exif: true });
    const truncated = fixture.bytes.subarray(0, fixture.bytes.length - 2);
    const result = parseJpegSegments(truncated);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toMatch(/EOI/i);
  });
});

describe("stripMetadata", () => {
  it("removes EXIF, XMP, APP13, and COM while keeping JFIF, ICC, and scan data", () => {
    const fixture = buildJpeg({
      exif: true,
      xmp: true,
      iptc: true,
      comment: true,
      icc: true,
      sof: true,
    });
    const result = stripMetadata(fixture.bytes);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.removed.map((entry) => entry.name)).toEqual([
      "EXIF (APP1)",
      "XMP (APP1)",
      "IPTC/Photoshop (APP13)",
      "Comment (COM)",
    ]);
    expect(result.removed.map((entry) => entry.marker)).toEqual([0xe1, 0xe1, 0xed, 0xfe]);
    const removedKinds = ["APP1_EXIF", "APP1_XMP", "APP13", "COM"];
    const expectedRemovedBytes = removedKinds.map((kind) => {
      const layout = fixture.layout.find((entry) => entry.kind === kind);
      return layout?.length ?? -1;
    });
    expect(expectedRemovedBytes.every((bytes) => bytes > 0)).toBe(true);
    expect(result.removed.map((entry) => entry.bytes)).toEqual(expectedRemovedBytes);

    expect(result.keptSegments).toEqual([
      "APP0 (JFIF)",
      "APP2 (ICC profile)",
      "DQT",
      "SOF0",
      "SOS",
    ]);
    expect(result.warnings.some((warning) => /ICC/i.test(warning))).toBe(true);
    expect(result.originalBytes).toBe(fixture.bytes.length);

    const keptParts: Uint8Array[] = [new Uint8Array([0xff, 0xd8])];
    for (const kind of ["APP0", "APP2_ICC", "DQT", "SOF0", "SOS", "ENTROPY", "EOI"]) {
      const layout = fixture.layout.find((entry) => entry.kind === kind);
      if (!layout) throw new Error(`missing ${kind}`);
      keptParts.push(fixture.bytes.subarray(layout.offset, layout.offset + layout.length));
    }
    const expected = concat(keptParts);
    expect(result.outputBytes).toBe(expected.length);
    expect(result.output.length).toBe(expected.length);
    expect(Array.from(result.output)).toEqual(Array.from(expected));

    const inputScan = fixture.bytes.subarray(fixture.sosOffset, fixture.eoiOffset + 2);
    const outputScan = result.output.subarray(result.output.length - inputScan.length);
    expect(Array.from(outputScan)).toEqual(Array.from(inputScan));
  });

  it("returns identical bytes and an empty removed list when there is no metadata", () => {
    const fixture = buildJpeg({ exif: false, sof: true });
    const result = stripMetadata(fixture.bytes);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.removed).toEqual([]);
    expect(result.outputBytes).toBe(fixture.bytes.length);
    expect(Array.from(result.output)).toEqual(Array.from(fixture.bytes));
    expect(result.warnings.some((warning) => /No removable metadata/i.test(warning))).toBe(true);
  });

  it("reports empty, not-jpeg, too-large, and invalid-jpeg errors", () => {
    expect(stripMetadata(new Uint8Array(0))).toMatchObject({ ok: false, kind: "empty" });

    const png = concat([new Uint8Array([0x89, 0x50, 0x4e, 0x47]), ascii("png")]);
    expect(stripMetadata(png)).toMatchObject({ ok: false, kind: "not-jpeg" });

    const fixture = buildJpeg({ exif: true });
    expect(stripMetadata(fixture.bytes, { maxBytes: 10 })).toMatchObject({
      ok: false,
      kind: "too-large",
    });

    expect(stripMetadata(new Uint8Array([0xff, 0xd8, 0xff]))).toMatchObject({
      ok: false,
      kind: "invalid-jpeg",
    });
    const noEoi = fixture.bytes.subarray(0, fixture.bytes.length - 2);
    expect(stripMetadata(noEoi)).toMatchObject({ ok: false, kind: "invalid-jpeg" });
  });
});

describe("readExif", () => {
  it("reads Make, Model, Software, and dimensions from the EXIF fixture", async () => {
    const fixture = buildJpeg({ exif: true, sof: true });
    const result = await readExif(fixture.bytes);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.metadata.Model).toBe("QACam");
    expect(result.metadata.Make).toBe("QACorp");
    expect(result.metadata.Software).toBe("QATest 1.0");
    expect(result.metadata.ImageWidth).toBe(1024);
    expect(result.metadata.ImageHeight).toBe(768);
    expect(result.hasGps).toBe(false);
    expect(result.gps).toBeNull();
    expect(result.tagsFound).toBeGreaterThan(0);
    expect(result.warnings.some((warning) => /No EXIF metadata/i.test(warning))).toBe(false);
    expect(JSON.stringify(result.metadata)).toContain("2026");
    expect(JSON.parse(JSON.stringify(result.metadata))).toEqual(result.metadata);
  });

  it("reads GPS coordinates from a GPS IFD fixture", async () => {
    const fixture = buildJpeg({ exif: true, gps: true, sof: true });
    const result = await readExif(fixture.bytes);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.metadata.Model).toBe("QACam");
    expect(result.hasGps).toBe(true);
    expect(result.gps).not.toBeNull();
    expect(result.gps?.latitude).toBeCloseTo(51.5, 4);
    expect(result.gps?.longitude).toBeCloseTo(0.125, 4);
  });

  it("returns an empty metadata object with a warning when there is no EXIF", async () => {
    const fixture = buildJpeg({ sof: true });
    const result = await readExif(fixture.bytes);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.metadata).toEqual({});
    expect(result.hasGps).toBe(false);
    expect(result.gps).toBeNull();
    expect(result.tagsFound).toBe(0);
    expect(result.warnings).toContain("No EXIF metadata was found in this JPEG.");
  });

  it("rejects non-JPEG, empty, invalid, and too-large input before parsing", async () => {
    expect(await readExif(new Uint8Array(0))).toMatchObject({ ok: false, kind: "empty" });
    expect(await readExif(ascii("GIF89a"))).toMatchObject({ ok: false, kind: "not-jpeg" });
    expect(await readExif(new Uint8Array([0xff, 0xd8, 0xff]))).toMatchObject({
      ok: false,
      kind: "invalid-jpeg",
    });
    const fixture = buildJpeg({ exif: true });
    expect(await readExif(fixture.bytes, { maxBytes: 10 })).toMatchObject({
      ok: false,
      kind: "too-large",
    });
  });
});