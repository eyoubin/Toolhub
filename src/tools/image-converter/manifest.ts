import { Images } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const imageConverterManifest = {
  slug: "image-converter",
  path: "/tools/image-converter",
  name: "Image Converter & Compressor",
  description:
    "Convert PNG, JPEG, and WebP images, resize with an aspect lock, and compress batches of up to 10 local files without uploading them.",
  collection: "files-documents",
  icon: Images,
  tags: [
    "image converter",
    "image compressor",
    "png to webp",
    "jpeg to png",
    "resize images online",
    "batch image converter",
  ],
  actions: ["analyze", "convert", "minify"],
  topics: ["content", "data"],
  inputTypes: ["file"],
  outputTypes: ["file"],
  capabilities: ["batch", "download", "file-input", "progress", "structured-results"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "Images are decoded, resized, and re-encoded on canvas inside your browser; source files and converted outputs are never uploaded.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details:
        "Source images, resized bitmaps, and converted outputs stay in page memory and are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["exif-viewer", "spreadsheet-converter", "pdf-page-toolkit"],
  releasedAt: "2026-12-18",
  reviewedAt: "2026-12-18",
  limits: [
    {
      label: "Batch size",
      value: "Up to 10 images per batch",
    },
    {
      label: "Max file size",
      value: "25 MB per input image",
    },
    {
      label: "Max dimension",
      value: "8,192 pixels on the longest side; larger images are scaled down",
    },
    {
      label: "Formats",
      value: "PNG, JPEG, and WebP inputs and outputs",
    },
  ],
  seoMeta: {
    title: "Image Converter & Compressor - PNG, JPEG, WebP Batch",
    description:
      "Convert and compress PNG, JPEG, and WebP images locally, resize with aspect lock, and process batches of up to 10 files at 25 MB each.",
    primaryKeyword: "image converter",
    keywords: [
      "image converter",
      "image compressor",
      "convert png to webp",
      "resize images online",
      "compress jpeg",
      "batch image converter",
    ],
    canonicalPath: "/tools/image-converter",
    indexable: true,
  },
} satisfies ToolDescriptor;