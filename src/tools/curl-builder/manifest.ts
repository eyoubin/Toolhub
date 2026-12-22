import { SquareTerminal } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const curlBuilderManifest = {
  slug: "curl-builder",
  path: "/tools/curl-builder",
  name: "cURL & Fetch Snippet Builder",
  description:
    "Build cURL, JavaScript fetch, Python requests, and HTTPie snippets from a method, URL, headers, auth, and body without sending any request.",
  collection: "developer-data",
  icon: SquareTerminal,
  tags: [
    "curl builder",
    "curl generator",
    "fetch snippet",
    "python requests generator",
    "httpie command",
    "http request builder",
    "api request snippet",
  ],
  actions: ["generate", "convert"],
  topics: ["developer", "data"],
  inputTypes: ["text", "json"],
  outputTypes: ["text"],
  capabilities: ["copy", "download", "live-preview"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "Request snippets are generated as text in your browser from the fields you enter. No request is sent and no input leaves your device.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details: "Request fields and generated snippets remain in page memory and are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["json-formatter", "webhook-signature-verifier", "utm-stripper"],
  releasedAt: "2026-12-20",
  reviewedAt: "2026-12-20",
  limits: [
    { label: "URL length", value: "Up to 2,048 characters per request URL" },
    { label: "Headers", value: "Up to 50 request headers" },
    { label: "Body size", value: "Up to 200 KB of request body text" },
    { label: "Execution", value: "Text generation only; snippets are never executed and no network request is sent" },
  ],
  seoMeta: {
    title: "cURL and Fetch Snippet Builder - HTTP Request Generator",
    description:
      "Turn a method, URL, headers, auth, and body into ready-to-copy cURL, JavaScript fetch, Python requests, or HTTPie commands entirely on-device.",
    primaryKeyword: "curl fetch snippet builder",
    keywords: [
      "curl fetch snippet builder",
      "curl command generator",
      "javascript fetch snippet",
      "python requests generator",
      "httpie command builder",
      "http request snippet maker",
    ],
    canonicalPath: "/tools/curl-builder",
    indexable: true,
  },
} satisfies ToolDescriptor;
