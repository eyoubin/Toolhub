import { Image } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const exifViewerManifest = {
  slug: "exif-viewer",
  path: "/tools/exif-viewer",
  name: "EXIF Viewer & Remover",
  description:
    "Read EXIF metadata from a local JPEG, check camera details, dates, dimensions, and GPS coordinates, and download a copy with EXIF, XMP, IPTC, and comment metadata stripped.",
  collection: "files-documents",
  icon: Image,
  tags: [
    "exif viewer",
    "exif remover",
    "remove metadata from photo",
    "jpeg metadata viewer",
    "strip exif data",
    "photo gps checker",
  ],
  actions: ["analyze", "clean", "decode"],
  topics: ["content", "data", "security"],
  inputTypes: ["file"],
  outputTypes: ["file", "report"],
  capabilities: ["copy", "download", "file-input", "progress", "structured-results"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "The selected JPEG is parsed and stripped locally in your browser; image bytes, EXIF fields, and the cleaned copy stay on your device.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details:
        "The JPEG bytes, parsed metadata, and metadata-stripped copy remain in page memory and are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["image-converter", "file-hash-verifier", "spreadsheet-converter"],
  releasedAt: "2026-12-18",
  reviewedAt: "2026-12-18",
  limits: [
    {
      label: "Input format",
      value: "JPEG only; .jpg and .jpeg files",
    },
    {
      label: "Max file size",
      value: "50 MB per JPEG",
    },
    {
      label: "GPS reporting",
      value: "Reports GPS presence and coordinates; no map is rendered",
    },
    {
      label: "Metadata stripping",
      value: "Removes EXIF, XMP, IPTC/Photoshop, and comment segments without re-encoding pixels; keeps JFIF and ICC",
    },
  ],
  seoMeta: {
    title: "EXIF Viewer & Remover - Inspect and Strip JPEG Metadata",
    description:
      "View camera, date, dimension, and GPS presence metadata in a JPEG and save a metadata-stripped copy locally, with a 50 MB per-file cap.",
    primaryKeyword: "exif viewer",
    keywords: [
      "exif viewer",
      "exif remover",
      "remove exif from jpeg",
      "jpeg metadata viewer",
      "strip photo metadata",
      "check jpeg gps tags",
    ],
    canonicalPath: "/tools/exif-viewer",
    indexable: true,
  },
} satisfies ToolDescriptor;