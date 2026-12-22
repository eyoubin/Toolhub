import { describe, expect, it } from "vitest";
import {
  DEFAULT_QUALITY,
  FORMAT_INFO,
  MAX_DIMENSION,
  MAX_FILES,
  MAX_FILE_BYTES,
  OUTPUT_FORMATS,
  type FileMeta,
} from "../engine/types";
import {
  buildOutputName,
  clampQuality,
  computeTargetSize,
  formatBytes,
  formatLabel,
  isSupportedFileName,
  savingsPercent,
  validateFiles,
} from "../engine/pure";

function meta(name: string, size = 1024): FileMeta {
  return { name, size };
}

function imageList(count: number): FileMeta[] {
  return Array.from({ length: count }, (_, index) => meta(`image-${index + 1}.png`));
}

describe("engine constants", () => {
  it("exposes the documented caps and format table", () => {
    expect(MAX_FILES).toBe(10);
    expect(MAX_FILE_BYTES).toBe(25 * 1024 * 1024);
    expect(MAX_DIMENSION).toBe(8192);
    expect(OUTPUT_FORMATS).toEqual(["png", "jpeg", "webp"]);
    expect(FORMAT_INFO.png).toMatchObject({ mime: "image/png", extension: "png" });
    expect(FORMAT_INFO.jpeg).toMatchObject({ mime: "image/jpeg", extension: "jpg" });
    expect(FORMAT_INFO.webp).toMatchObject({ mime: "image/webp", extension: "webp" });
  });
});

describe("validateFiles", () => {
  it("rejects an empty selection as no-files", () => {
    const result = validateFiles([]);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.state).toBe("no-files");
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].state).toBe("no-files");
  });

  it("accepts exactly 10 files and rejects 11 as too-many-files", () => {
    expect(validateFiles(imageList(10))).toEqual({ ok: true });
    const result = validateFiles(imageList(11));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.state).toBe("too-many-files");
    expect(result.errors.filter((error) => error.state === "too-many-files")).toHaveLength(1);
  });

  it("accepts a file at exactly 25 MB and rejects one byte over", () => {
    expect(validateFiles([meta("ok.png", MAX_FILE_BYTES)])).toEqual({ ok: true });
    const result = validateFiles([meta("big.png", MAX_FILE_BYTES + 1)]);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.state).toBe("too-large");
    expect(result.errors[0].fileName).toBe("big.png");
    expect(result.errors[0].message).toContain("big.png");
  });

  it("rejects empty or invalid-size files as empty-file", () => {
    for (const size of [0, -1, Number.NaN]) {
      const result = validateFiles([meta("zero.jpg", size)]);
      expect(result.ok).toBe(false);
      if (result.ok) continue;
      expect(result.state).toBe("empty-file");
    }
  });

  it("rejects unsupported extensions and accepts supported extensions case-insensitively", () => {
    for (const name of ["photo.gif", "photo.bmp", "photo.svg", "photo.txt", "photo"]) {
      const result = validateFiles([meta(name)]);
      expect(result.ok).toBe(false);
      if (result.ok) continue;
      expect(result.state).toBe("unsupported-type");
      expect(result.errors[0].fileName).toBe(name);
    }

    for (const name of ["a.png", "a.PNG", "a.jpg", "a.JPG", "a.jpeg", "a.JPEG", "a.webp", "a.WebP"]) {
      expect(validateFiles([meta(name)])).toEqual({ ok: true });
      expect(isSupportedFileName(name)).toBe(true);
    }
    expect(isSupportedFileName("photo.gif")).toBe(false);
  });

  it("collects every problem for mixed batches in file order", () => {
    const result = validateFiles([
      meta("good.png", 100),
      meta("huge.jpg", MAX_FILE_BYTES + 1),
      meta("bad.gif", 100),
      meta("empty.webp", 0),
    ]);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.state).toBe("too-large");
    expect(result.errors.map((error) => error.state)).toEqual([
      "too-large",
      "unsupported-type",
      "empty-file",
    ]);
  });

  it("reports both the batch cap and per-file problems together", () => {
    const files = imageList(11);
    files[10] = meta("huge.webp", MAX_FILE_BYTES + 10);
    const result = validateFiles(files);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.state).toBe("too-many-files");
    expect(result.errors.map((error) => error.state)).toEqual([
      "too-many-files",
      "too-large",
    ]);
  });

  it("looks at the basename when the name includes a path", () => {
    expect(validateFiles([meta("C:\\Users\\me\\photo.png")])).toEqual({ ok: true });
    const result = validateFiles([meta("dir/photo.gif")]);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.state).toBe("unsupported-type");
  });
});

describe("computeTargetSize", () => {
  it("keeps the original size when no resize option is provided", () => {
    expect(computeTargetSize(1920, 1080)).toEqual({ width: 1920, height: 1080 });
  });

  it("downscales by max width only and preserves aspect ratio", () => {
    expect(computeTargetSize(1600, 900, { maxWidth: 800 })).toEqual({ width: 800, height: 450 });
  });

  it("downscales by max height only and preserves aspect ratio", () => {
    expect(computeTargetSize(1600, 900, { maxHeight: 450 })).toEqual({ width: 800, height: 450 });
  });

  it("fits inside both bounds using the tighter constraint", () => {
    expect(computeTargetSize(1600, 900, { maxWidth: 800, maxHeight: 1000 })).toEqual({
      width: 800,
      height: 450,
    });
    expect(computeTargetSize(1600, 900, { maxWidth: 800, maxHeight: 300 })).toEqual({
      width: 533,
      height: 300,
    });
  });

  it("handles portrait orientation", () => {
    expect(computeTargetSize(900, 1600, { maxWidth: 450 })).toEqual({ width: 450, height: 800 });
  });

  it("applies scalePercent", () => {
    expect(computeTargetSize(1600, 900, { scalePercent: 50 })).toEqual({ width: 800, height: 450 });
    expect(computeTargetSize(1000, 500, { scalePercent: 33 })).toEqual({ width: 330, height: 165 });
  });

  it("combines scalePercent with maximum bounds by using the tightest factor", () => {
    expect(
      computeTargetSize(1000, 500, { scalePercent: 80, maxWidth: 500, maxHeight: 1000 }),
    ).toEqual({ width: 500, height: 250 });
  });

  it("does not upscale by default", () => {
    expect(computeTargetSize(400, 300, { maxWidth: 800 })).toEqual({ width: 400, height: 300 });
    expect(computeTargetSize(400, 300, { maxHeight: 800 })).toEqual({ width: 400, height: 300 });
    expect(computeTargetSize(400, 300, { scalePercent: 200 })).toEqual({
      width: 400,
      height: 300,
    });
  });

  it("upscales when allowUpscale is true", () => {
    expect(computeTargetSize(400, 300, { maxWidth: 800, allowUpscale: true })).toEqual({
      width: 800,
      height: 600,
    });
    expect(
      computeTargetSize(400, 300, { maxWidth: 800, maxHeight: 400, allowUpscale: true }),
    ).toEqual({ width: 533, height: 400 });
    expect(computeTargetSize(400, 300, { scalePercent: 150, allowUpscale: true })).toEqual({
      width: 600,
      height: 450,
    });
  });

  it("rounds both dimensions", () => {
    expect(computeTargetSize(666, 333, { scalePercent: 50 })).toEqual({ width: 333, height: 167 });
    expect(computeTargetSize(1001, 501, { maxWidth: 500 })).toEqual({ width: 500, height: 250 });
  });

  it("clamps to MAX_DIMENSION on the longest side", () => {
    expect(computeTargetSize(20000, 10000)).toEqual({
      width: MAX_DIMENSION,
      height: MAX_DIMENSION / 2,
    });
    expect(computeTargetSize(10000, 5000, { maxWidth: 9000 })).toEqual({
      width: MAX_DIMENSION,
      height: MAX_DIMENSION / 2,
    });
    expect(computeTargetSize(100, 100, { maxWidth: 20000, allowUpscale: true })).toEqual({
      width: MAX_DIMENSION,
      height: MAX_DIMENSION,
    });
  });

  it("never returns a dimension below 1 pixel", () => {
    expect(computeTargetSize(2, 1, { scalePercent: 1 })).toEqual({ width: 1, height: 1 });
    expect(computeTargetSize(1, 1, { maxWidth: 0.1 })).toEqual({ width: 1, height: 1 });
  });

  it("ignores non-positive and non-finite options and repairs invalid source sizes", () => {
    expect(computeTargetSize(800, 600, { maxWidth: 0, maxHeight: -5, scalePercent: 0 })).toEqual({
      width: 800,
      height: 600,
    });
    expect(
      computeTargetSize(800, 600, { maxWidth: Number.NaN, scalePercent: Number.POSITIVE_INFINITY }),
    ).toEqual({ width: 800, height: 600 });
    expect(computeTargetSize(0, 0)).toEqual({ width: 1, height: 1 });
  });
});

describe("clampQuality", () => {
  it("clamps JPEG and WebP quality to 0..1", () => {
    expect(clampQuality("jpeg", 0.85)).toBe(0.85);
    expect(clampQuality("webp", 0.5)).toBe(0.5);
    expect(clampQuality("jpeg", 1.5)).toBe(1);
    expect(clampQuality("webp", -0.25)).toBe(0);
    expect(clampQuality("jpeg", 0)).toBe(0);
    expect(clampQuality("webp", 1)).toBe(1);
  });

  it("falls back to the default quality for missing or invalid values", () => {
    expect(clampQuality("jpeg", undefined)).toBe(DEFAULT_QUALITY);
    expect(clampQuality("webp", Number.NaN)).toBe(DEFAULT_QUALITY);
  });

  it("ignores quality for PNG", () => {
    expect(clampQuality("png", 0.5)).toBeUndefined();
    expect(clampQuality("png", 2)).toBeUndefined();
    expect(clampQuality("png", undefined)).toBeUndefined();
  });
});

describe("buildOutputName", () => {
  it("builds deterministic names per output format", () => {
    expect(buildOutputName("photo.png", "webp")).toBe("photo-web.webp");
    expect(buildOutputName("photo.jpg", "jpeg")).toBe("photo-compressed.jpg");
    expect(buildOutputName("photo.jpeg", "png")).toBe("photo.png");
    expect(buildOutputName("photo.webp", "jpeg")).toBe("photo-compressed.jpg");
    expect(buildOutputName("PHOTO.PNG", "png")).toBe("PHOTO.png");
  });

  it("handles names without an extension or starting with a dot", () => {
    expect(buildOutputName("photo", "webp")).toBe("photo-web.webp");
    expect(buildOutputName(".hidden", "jpeg")).toBe("hidden-compressed.jpg");
    expect(buildOutputName("archive.tar.gz", "jpeg")).toBe("archive.tar-compressed.jpg");
  });

  it("strips directory components from POSIX and Windows paths", () => {
    expect(buildOutputName("C:\\Users\\me\\photo.png", "webp")).toBe("photo-web.webp");
    expect(buildOutputName("../../secret/photo.jpg", "jpeg")).toBe("photo-compressed.jpg");
    expect(buildOutputName("/tmp/dir/photo.jpeg", "png")).toBe("photo.png");
  });

  it("replaces unsafe filename characters", () => {
    const name = buildOutputName('my:photo?*"<>|.png', "webp");
    expect(name).toBe("my-photo-web.webp");
    expect(/[<>:"/\\|?*\u0000-\u001f]/.test(name)).toBe(false);
  });

  it("falls back to image when nothing usable remains", () => {
    expect(buildOutputName("", "png")).toBe("image.png");
    expect(buildOutputName("   ", "webp")).toBe("image-web.webp");
    expect(buildOutputName("...", "jpeg")).toBe("image-compressed.jpg");
  });
});

describe("savingsPercent", () => {
  it("computes positive, zero, and negative savings rounded to one decimal", () => {
    expect(savingsPercent(1000, 400)).toBe(60);
    expect(savingsPercent(1000, 1000)).toBe(0);
    expect(savingsPercent(1000, 1500)).toBe(-50);
    expect(savingsPercent(300, 200)).toBe(33.3);
    expect(savingsPercent(3, 2)).toBe(33.3);
    expect(savingsPercent(100, 0)).toBe(100);
  });

  it("returns 0 for missing or non-positive original sizes", () => {
    expect(savingsPercent(0, 100)).toBe(0);
    expect(savingsPercent(-10, 5)).toBe(0);
    expect(savingsPercent(Number.NaN, 5)).toBe(0);
    expect(savingsPercent(100, Number.NaN)).toBe(0);
  });
});

describe("formatBytes", () => {
  it("formats bytes, kilobytes, and megabytes", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(1023)).toBe("1023 B");
    expect(formatBytes(1024)).toBe("1.0 KB");
    expect(formatBytes(1536)).toBe("1.5 KB");
    expect(formatBytes(10 * 1024)).toBe("10 KB");
    expect(formatBytes(1024 * 1024)).toBe("1.0 MB");
    expect(formatBytes(25 * 1024 * 1024)).toBe("25 MB");
  });

  it("handles invalid values safely", () => {
    expect(formatBytes(-1)).toBe("0 B");
    expect(formatBytes(Number.NaN)).toBe("0 B");
    expect(formatBytes(Number.POSITIVE_INFINITY)).toBe("0 B");
  });
});

describe("formatLabel", () => {
  it("returns display labels", () => {
    expect(formatLabel("png")).toBe("PNG");
    expect(formatLabel("jpeg")).toBe("JPEG");
    expect(formatLabel("webp")).toBe("WebP");
  });
});
