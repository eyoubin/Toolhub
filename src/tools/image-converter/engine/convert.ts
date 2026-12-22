import { FORMAT_INFO, type ConvertOptions, type ConvertResult } from "./types";
import { buildOutputName, clampQuality, computeTargetSize } from "./pure";

const WEBP_UNSUPPORTED_MESSAGE = "This browser cannot encode WebP.";
const DECODE_FAILED_MESSAGE =
  "This image could not be decoded. The file may be damaged or use an unsupported variant.";
const ENCODE_FAILED_MESSAGE = "The browser could not encode the converted image.";

interface DecodedImage {
  source: CanvasImageSource;
  width: number;
  height: number;
  release: () => void;
}

function loadImageElement(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("decode"));
    image.src = url;
  });
}

async function decodeImage(file: File): Promise<DecodedImage> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        release: () => {
          if (typeof bitmap.close === "function") bitmap.close();
        },
      };
    } catch {
      // Fall through to the HTMLImageElement path below.
    }
  }

  const url = URL.createObjectURL(file);
  try {
    const image = await loadImageElement(url);
    const width = image.naturalWidth || image.width;
    const height = image.naturalHeight || image.height;
    if (!width || !height) throw new Error("decode");
    return {
      source: image,
      width,
      height,
      release: () => URL.revokeObjectURL(url),
    };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

function encodeCanvas(
  canvas: HTMLCanvasElement,
  mime: string,
  quality: number | undefined,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob(
        (blob) => {
          resolve(blob);
        },
        mime,
        quality,
      );
    } catch {
      resolve(null);
    }
  });
}

export async function convertImage(file: File, options: ConvertOptions): Promise<ConvertResult> {
  const format = options.format;
  const info = FORMAT_INFO[format];
  if (!info) {
    return { ok: false, state: "invalid-options", message: "Choose PNG, JPEG, or WebP output." };
  }

  let decoded: DecodedImage;
  try {
    decoded = await decodeImage(file);
  } catch {
    return { ok: false, state: "decode-failed", message: DECODE_FAILED_MESSAGE };
  }

  try {
    const target = computeTargetSize(decoded.width, decoded.height, {
      maxWidth: options.maxWidth,
      maxHeight: options.maxHeight,
      scalePercent: options.scalePercent,
      allowUpscale: options.allowUpscale,
    });

    const canvas = document.createElement("canvas");
    canvas.width = target.width;
    canvas.height = target.height;

    const context = canvas.getContext("2d");
    if (!context) {
      return { ok: false, state: "encode-failed", message: ENCODE_FAILED_MESSAGE };
    }

    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";

    if (format === "jpeg") {
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, target.width, target.height);
    }

    context.drawImage(decoded.source, 0, 0, target.width, target.height);

    const quality = clampQuality(format, options.quality);
    const blob = await encodeCanvas(canvas, info.mime, quality);

    if (!blob) {
      if (format === "webp") {
        return { ok: false, state: "webp-unsupported", message: WEBP_UNSUPPORTED_MESSAGE };
      }
      return { ok: false, state: "encode-failed", message: ENCODE_FAILED_MESSAGE };
    }

    if (format === "webp" && blob.type !== info.mime) {
      return { ok: false, state: "webp-unsupported", message: WEBP_UNSUPPORTED_MESSAGE };
    }

    return {
      ok: true,
      blob,
      name: buildOutputName(file.name, format),
      mime: info.mime,
      width: target.width,
      height: target.height,
      sourceWidth: decoded.width,
      sourceHeight: decoded.height,
      originalBytes: file.size,
      outputBytes: blob.size,
    };
  } catch {
    if (format === "webp") {
      return { ok: false, state: "webp-unsupported", message: WEBP_UNSUPPORTED_MESSAGE };
    }
    return { ok: false, state: "encode-failed", message: ENCODE_FAILED_MESSAGE };
  } finally {
    decoded.release();
  }
}
