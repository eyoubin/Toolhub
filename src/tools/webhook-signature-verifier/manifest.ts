import { KeyRound } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const webhookSignatureVerifierManifest = {
  slug: "webhook-signature-verifier",
  path: "/tools/webhook-signature-verifier",
  name: "Webhook Signature Verifier",
  description:
    "Verify HMAC webhook signatures (Stripe, GitHub, Shopify) locally in your browser via WebCrypto. The shared secret never leaves your device.",
  collection: "developer-data",
  icon: KeyRound,
  tags: [
    "webhook signature",
    "hmac verification",
    "stripe webhook",
    "github webhook",
    "shopify webhook",
    "webcrypto",
  ],
  actions: ["validate", "test"],
  topics: ["developer", "security", "data"],
  inputTypes: ["text"],
  outputTypes: ["report", "text"],
  capabilities: ["copy", "structured-results"],
  status: { state: "stable" },
  layout: "compact",
  processing: {
    execution: "on-device",
    summary:
      "HMAC signatures are computed and compared locally with WebCrypto using the supplied payload, signature, and shared secret. Nothing is transmitted or stored.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details: "Payloads, signatures, and shared secrets are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["hash-generator", "jwt-decoder"],
  releasedAt: "2026-11-29",
  reviewedAt: "2026-11-29",
  limits: [
    {
      label: "Algorithms and formats",
      value: "Stripe, GitHub SHA-256/SHA-1, Shopify, and generic HMAC; hex or base64 by scheme",
    },
    {
      label: "Network access",
      value: "Fetches nothing; payloads and signatures must be supplied directly",
    },
    {
      label: "Secret handling",
      value: "The shared secret is used in memory only and is never stored",
    },
  ],
  seoMeta: {
    title: "Webhook Signature Verifier",
    description:
      "Verify Stripe, GitHub, and Shopify HMAC webhook signatures locally with WebCrypto. Compare the expected signature without uploading the payload or exposing the shared secret.",
    primaryKeyword: "webhook signature verification",
    keywords: [
      "webhook signature verification",
      "hmac signature verifier",
      "stripe webhook signature",
      "github webhook signature",
      "shopify webhook hmac",
      "webcrypto hmac",
    ],
    canonicalPath: "/tools/webhook-signature-verifier",
    indexable: true,
  },
} satisfies ToolDescriptor;