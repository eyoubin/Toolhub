import { ShieldAlert } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const secretLeakScannerManifest = {
  slug: "secret-leak-scanner",
  path: "/tools/secret-leak-scanner",
  name: "Secret Leak Scanner",
  description:
    "Scan pasted configs, logs, and diffs for AWS keys, GitHub tokens, JWTs, private key blocks, and connection-string passwords before they are committed.",
  collection: "developer-data",
  icon: ShieldAlert,
  tags: [
    "secret scanner",
    "credential detection",
    "aws access key",
    "github token",
    "private key",
    "connection string",
  ],
  actions: ["scan"],
  topics: ["developer", "security", "data"],
  inputTypes: ["text"],
  outputTypes: ["report", "text"],
  capabilities: ["copy", "structured-results"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "Pattern matching runs locally in your browser against the text you provide. Input is never logged, stored, or transmitted.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details:
        "Pasted configs, logs, and diffs stay in memory only for the current scan and are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["json-formatter", "hash-generator"],
  releasedAt: "2026-12-10",
  reviewedAt: "2026-12-10",
  limits: [
    {
      label: "Heuristic detection",
      value:
        "Uses signatures and entropy checks, so results are indicators rather than a guarantee that text is secret-free.",
    },
    {
      label: "No logging or transmission",
      value:
        "Input is processed only in the browser and is never logged, stored, or sent to ToolHub or a third party.",
    },
    {
      label: "False positives",
      value:
        "High-entropy strings such as hashes, IDs, and encoded data may be flagged and need human review.",
    },
    {
      label: "Signature coverage",
      value:
        "Targets common AWS, GitHub, JWT, private key, and connection-string formats; provider-specific variants can be missed.",
    },
  ],
  seoMeta: {
    title: "Secret Leak Scanner - Find credentials before you commit",
    description:
      "Scan configs, logs, and diffs for exposed AWS keys, GitHub tokens, JWTs, private keys, and connection-string passwords locally before commit.",
    primaryKeyword: "secret leak scanner",
    keywords: [
      "secret leak scanner",
      "credential scanner",
      "aws key detector",
      "github token scanner",
      "private key detector",
    ],
    canonicalPath: "/tools/secret-leak-scanner",
    indexable: true,
  },
} satisfies ToolDescriptor;