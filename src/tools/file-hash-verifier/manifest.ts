import { FileCheck2 } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const fileHashVerifierManifest = {
  slug: "file-hash-verifier",
  path: "/tools/file-hash-verifier",
  name: "File Hash Verifier",
  description:
    "Hash a local file with SHA-256, SHA-512, or SHA-1 in the browser and compare the digest against an expected checksum.",
  collection: "files-documents",
  icon: FileCheck2,
  tags: [
    "file hash verifier",
    "checksum verifier",
    "sha256 verifier",
    "sha512 checksum",
    "sha1 file hash",
    "verify file integrity",
  ],
  actions: ["validate", "calculate", "compare"],
  topics: ["security", "data", "developer"],
  inputTypes: ["file"],
  outputTypes: ["hash", "report"],
  capabilities: ["copy", "file-input", "progress", "structured-results"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "The selected file is read and hashed locally in your browser with Web Crypto. File contents and the expected checksum are not sent to ToolHub or another provider.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details:
        "The file bytes, computed digest, and comparison result remain in page memory and are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["hash-generator", "spreadsheet-converter", "pdf-to-markdown"],
  releasedAt: "2026-12-17",
  reviewedAt: "2026-12-17",
  limits: [
    {
      label: "Max file size",
      value: "100 MB per file",
    },
    {
      label: "Algorithms",
      value: "SHA-256, SHA-512, and SHA-1",
    },
    {
      label: "Memory use",
      value: "Whole-file hashing: the entire file is read into memory at once (no streaming), up to the 100 MB cap",
    },
    {
      label: "Checksum comparison",
      value: "Case-insensitive hex comparison; spaces and optional sha256:, sha512:, sha1:, or 0x prefixes are ignored",
    },
  ],
  seoMeta: {
    title: "File Hash Verifier - Verify SHA-256, SHA-512, SHA-1",
    description:
      "Hash a local file with SHA-256, SHA-512, or SHA-1 and compare it with an expected checksum entirely on-device, up to 100 MB per file.",
    primaryKeyword: "file hash verifier",
    keywords: [
      "file hash verifier",
      "checksum verifier",
      "verify sha256 checksum",
      "sha512 file hash",
      "compare file hash",
    ],
    canonicalPath: "/tools/file-hash-verifier",
    indexable: true,
  },
} satisfies ToolDescriptor;