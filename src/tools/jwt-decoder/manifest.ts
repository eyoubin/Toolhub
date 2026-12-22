import { KeyRound } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const jwtDecoderManifest = {
  slug: "jwt-decoder",
  path: "/tools/jwt-decoder",
  name: "JWT Decoder",
  description:
    "Decode a JSON Web Token's header and payload, inspect time claims, and check expiry without implying signature verification.",
  collection: "developer-data",
  icon: KeyRound,
  tags: [
    "jwt",
    "jwt decoder",
    "json web token",
    "token",
    "claims",
    "expiry",
    "bearer token",
  ],
  actions: ["decode", "analyze"],
  topics: ["security", "developer", "data"],
  inputTypes: ["jwt"],
  outputTypes: ["json", "report"],
  capabilities: ["copy", "structured-results"],
  status: { state: "stable" },
  layout: "compact",
  processing: {
    execution: "on-device",
    summary:
      "JWT decoding and claim checks run in your browser. Tokens are not sent to ToolHub or another provider.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details: "Tokens and decoded claims are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["json-formatter", "hash-generator", "regex-tester"],
  releasedAt: "2026-11-13",
  reviewedAt: "2026-11-17",
  limits: [
    { label: "Security scope", value: "Decode only; no signature verification" },
  ],
  seoMeta: {
    title: "JWT Decoder — inspect header, payload and expiry",
    description:
      "Decode JSON Web Token headers and payloads, inspect exp, nbf, and iat claims, and check expiry entirely on-device.",
    primaryKeyword: "jwt decoder",
    keywords: [
      "jwt decoder",
      "decode jwt",
      "jwt expiry checker",
      "json web token claims",
      "bearer token decoder",
    ],
    canonicalPath: "/tools/jwt-decoder",
    indexable: true,
  },
} satisfies ToolDescriptor;
