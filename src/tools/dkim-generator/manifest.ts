import { KeyRound } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const dkimGeneratorManifest = {
  slug: "dkim-generator",
  path: "/tools/dkim-generator",
  name: "DKIM Key & Record Generator",
  description:
    "Generate a 2048-bit RSA DKIM key pair in your browser and format the selector TXT record split into 255-character strings plus the PEM private key.",
  collection: "email-deliverability",
  icon: KeyRound,
  tags: [
    "dkim generator",
    "dkim key generator",
    "dkim txt record",
    "rsa key pair generator",
    "dkim selector",
    "email signing key",
  ],
  actions: ["generate", "format"],
  topics: ["deliverability", "dns", "email", "security"],
  inputTypes: ["domain", "text"],
  outputTypes: ["dns-records", "text"],
  capabilities: ["copy", "download", "structured-results"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "The RSA key pair is generated with WebCrypto inside your browser; the private key and public TXT record never leave the page.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details:
        "The generated key pair, selector, domain, and formatted record exist only in page memory and are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["email-dns-analyzer", "spf-record-builder", "dmarc-policy-generator"],
  releasedAt: "2026-12-18",
  reviewedAt: "2026-12-18",
  limits: [
    {
      label: "Key size",
      value: "2048-bit RSA only",
    },
    {
      label: "Browser requirement",
      value: "Requires a secure context with WebCrypto crypto.subtle",
    },
    {
      label: "TXT formatting",
      value: "Record value is split into quoted 255-character DNS strings",
    },
    {
      label: "Publishing",
      value: "Formats keys and records only; does not publish DNS or send mail",
    },
  ],
  seoMeta: {
    title: "DKIM Key & Record Generator - 2048-bit RSA in Browser",
    description:
      "Generate a 2048-bit RSA DKIM key pair locally with WebCrypto and copy the selector TXT record split into 255-character strings and PEM private key.",
    primaryKeyword: "dkim generator",
    keywords: [
      "dkim generator",
      "dkim key generator",
      "dkim txt record generator",
      "generate dkim keys online",
      "dkim selector record",
      "rsa dkim key pair",
    ],
    canonicalPath: "/tools/dkim-generator",
    indexable: true,
  },
} satisfies ToolDescriptor;