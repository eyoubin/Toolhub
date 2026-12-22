import { describe, expect, it } from "vitest";
import {
  DEFAULT_MAX_BYTES,
  checkTextFile,
  formatBytes,
} from "@/components/tools/file-text-loader";

describe("checkTextFile", () => {
  it("accepts files within the limit", () => {
    expect(checkTextFile({ name: "data.csv", size: 1024 }, DEFAULT_MAX_BYTES)).toEqual({
      ok: true,
      empty: false,
    });
  });

  it("flags empty files but still allows them through", () => {
    expect(checkTextFile({ name: "empty.txt", size: 0 }, DEFAULT_MAX_BYTES)).toEqual({
      ok: true,
      empty: true,
    });
  });

  it("rejects files over the limit with a size-bearing message", () => {
    const result = checkTextFile({ name: "big.json", size: 11 * 1024 * 1024 }, DEFAULT_MAX_BYTES);
    expect(result).toMatchObject({ ok: false });
    if (!result.ok) {
      expect(result.error).toContain("big.json");
      expect(result.error).toContain("MB");
    }
  });

  it("accepts a file exactly at the limit", () => {
    expect(checkTextFile({ name: "edge.txt", size: DEFAULT_MAX_BYTES }, DEFAULT_MAX_BYTES)).toEqual({
      ok: true,
      empty: false,
    });
  });

  it("honours a custom limit", () => {
    expect(checkTextFile({ name: "x.txt", size: 2048 }, 1024).ok).toBe(false);
  });
});

describe("formatBytes", () => {
  it("formats bytes, kilobytes and megabytes", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(1024)).toBe("1.0 KB");
    expect(formatBytes(2048)).toBe("2.0 KB");
    expect(formatBytes(1024 * 1024)).toBe("1.0 MB");
    expect(formatBytes(10 * 1024 * 1024)).toBe("10 MB");
  });
});

