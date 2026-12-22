import { Hash } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const hashGeneratorManifest = {
  slug: "hash-generator",
  path: "/tools/hash-generator",
  name: "Hash Generator",
  description:
    "Compute MD5, SHA-1, SHA-256, SHA-384, and SHA-512 digests for text or files, plus HMAC-SHA signatures.",
  collection: "developer-data",
  icon: Hash,
  tags: [
    "hash",
    "md5",
    "sha256",
    "sha1",
    "sha512",
    "hmac",
    "checksum",
    "file hash",
  ],
  actions: ["generate", "analyze"],
  topics: ["security", "developer", "data"],
  inputTypes: ["text", "file"],
  outputTypes: ["hash"],
  capabilities: ["copy", "file-input"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "Hash and HMAC computation runs in your browser. Text, files, and secret keys are not sent to ToolHub or another provider.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details: "Inputs, keys, and generated hashes are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["jwt-decoder", "json-formatter", "regex-tester"],
  releasedAt: "2026-11-13",
  reviewedAt: "2026-11-17",
  limits: [
    { label: "Input size", value: "Hashes pasted text in a single pass; very large files should use a dedicated file hashing tool" },
  ],
  seoMeta: {
    title: "Hash Generator — MD5, SHA-256, SHA-512 and HMAC",
    description:
      "Generate MD5, SHA-1, SHA-256, SHA-384, and SHA-512 hashes or HMAC signatures for text and files entirely on-device.",
    primaryKeyword: "hash generator",
    keywords: [
      "hash generator",
      "md5 generator",
      "sha256 generator",
      "hmac generator",
      "file checksum",
    ],
    canonicalPath: "/tools/hash-generator",
    indexable: true,
  },
} satisfies ToolDescriptor;
