import type { ToolDescriptor, ToolSlug } from "@/lib/registry";
import { latinCyrillicManifest } from "./latin-cyrillic/manifest";
import { htmlTranslateManifest } from "./html-translate/manifest";
import { creativeToTemplateManifest } from "./creative-to-template/manifest";
import { emailHeaderReverseManifest } from "./email-header-reverse/manifest";
import { ipRangeLookupManifest } from "./ip-range-lookup/manifest";
import { goodwordsManifest } from "./goodwords/manifest";
import { htmlViewerManifest } from "./html-viewer/manifest";
import { rdnsCheckerManifest } from "./rdns-checker/manifest";
import { senderScoreManifest } from "./sender-score/manifest";
import { portCheckerManifest } from "./port-checker/manifest";
import { spamTriggerManifest } from "./spam-trigger-checker/manifest";
import { emailDnsManifest } from "./email-dns-analyzer/manifest";
import { spintaxStudioManifest } from "./spintax-studio/manifest";
import { textDiffManifest } from "./text-diff/manifest";
import { listCleanerManifest } from "./list-cleaner/manifest";
import { csvJsonManifest } from "./csv-json/manifest";
import { markdownToHtmlManifest } from "./markdown-to-html/manifest";
import { hashGeneratorManifest } from "./hash-generator/manifest";
import { jwtDecoderManifest } from "./jwt-decoder/manifest";
import { subnetCalculatorManifest } from "./subnet-calculator/manifest";
import { dnsLookupManifest } from "./dns-lookup/manifest";
import { jsonFormatterManifest } from "./json-formatter/manifest";
import { regexTesterManifest } from "./regex-tester/manifest";
import { spreadsheetConverterManifest } from "./spreadsheet-converter/manifest";
import { spfRecordBuilderManifest } from "./spf-record-builder/manifest";
import { dmarcPolicyGeneratorManifest } from "./dmarc-policy-generator/manifest";
import { listUnsubscribeGeneratorManifest } from "./list-unsubscribe-generator/manifest";
import { ipv6SubnetCalculatorManifest } from "./ipv6-subnet-calculator/manifest";
import { timestampConverterManifest } from "./timestamp-converter/manifest";
import { trackingPixelDetectorManifest } from "./tracking-pixel-detector/manifest";
import { webhookSignatureVerifierManifest } from "./webhook-signature-verifier/manifest";
import { arfParserManifest } from "./arf-parser/manifest";
import { emlInspectorManifest } from "./eml-inspector/manifest";
import { utmStripperManifest } from "./utm-stripper/manifest";
import { secretLeakScannerManifest } from "./secret-leak-scanner/manifest";
import { logLineParserManifest } from "./log-line-parser/manifest";
import { jsonSchemaValidatorManifest } from "./json-schema-validator/manifest";
import { icsBuilderManifest } from "./ics-builder/manifest";
import { caaRecordBuilderManifest } from "./caa-record-builder/manifest";
import { xmlFormatterManifest } from "./xml-formatter/manifest";
import { cronHelperManifest } from "./cron-helper/manifest";
import { jsonToTypescriptManifest } from "./json-to-typescript/manifest";
import { svgOptimizerManifest } from "./svg-optimizer/manifest";
import { threadSplitterManifest } from "./thread-splitter/manifest";
import { pdfToMarkdownManifest } from "./pdf-to-markdown/manifest";
import { pdfPageToolkitManifest } from "./pdf-page-toolkit/manifest";
import { htmlTableExtractorManifest } from "./html-table-extractor/manifest";
import { yamlJsonManifest } from "./yaml-json/manifest";
import { bounceDsnParserManifest } from "./bounce-dsn-parser/manifest";
import { jsonDiffManifest } from "./json-diff/manifest";
import { jsonpathTesterManifest } from "./jsonpath-tester/manifest";
import { jsonSchemaMockManifest } from "./json-schema-mock/manifest";
import { timezoneConverterManifest } from "./timezone-converter/manifest";
import { fileHashVerifierManifest } from "./file-hash-verifier/manifest";
import { zipInspectorManifest } from "./zip-inspector/manifest";
import { exifViewerManifest } from "./exif-viewer/manifest";
import { imageConverterManifest } from "./image-converter/manifest";
import { dkimGeneratorManifest } from "./dkim-generator/manifest";
import { subjectPreviewManifest } from "./subject-preview/manifest";
import { socialLinkInspectorManifest } from "./social-link-inspector/manifest";
import { linkVaultManifest } from "./link-vault/manifest";
import { socialLinkExtractorManifest } from "./social-link-extractor/manifest";
import { embedCodeBuilderManifest } from "./embed-code-builder/manifest";
import { textInspectorManifest } from "./text-inspector/manifest";
import { regexLibraryManifest } from "./regex-library/manifest";
import { curlBuilderManifest } from "./curl-builder/manifest";
import { sqlFormatterManifest } from "./sql-formatter/manifest";
import { homoglyphCheckerManifest } from "./homoglyph-checker/manifest";

/**
 * Lightweight public catalog. Descriptors contain serializable public facts and
 * icon components only; executable tool implementations live in runtime.tsx.
 */
export const tools = [
  latinCyrillicManifest,
  htmlTranslateManifest,
  creativeToTemplateManifest,
  emailHeaderReverseManifest,
  ipRangeLookupManifest,
  goodwordsManifest,
  htmlViewerManifest,
  rdnsCheckerManifest,
  senderScoreManifest,
  portCheckerManifest,
  spamTriggerManifest,
  emailDnsManifest,
  spintaxStudioManifest,
  textDiffManifest,
  listCleanerManifest,
  csvJsonManifest,
  markdownToHtmlManifest,
  hashGeneratorManifest,
  jwtDecoderManifest,
  subnetCalculatorManifest,
  dnsLookupManifest,
  jsonFormatterManifest,
  regexTesterManifest,
  spreadsheetConverterManifest,
  spfRecordBuilderManifest,
  dmarcPolicyGeneratorManifest,
  listUnsubscribeGeneratorManifest,
  ipv6SubnetCalculatorManifest,
  timestampConverterManifest,
  trackingPixelDetectorManifest,
  webhookSignatureVerifierManifest,
  arfParserManifest,
  emlInspectorManifest,
  utmStripperManifest,
  secretLeakScannerManifest,
  logLineParserManifest,
  jsonSchemaValidatorManifest,
  icsBuilderManifest,
  caaRecordBuilderManifest,
  xmlFormatterManifest,
  cronHelperManifest,
  jsonToTypescriptManifest,
  svgOptimizerManifest,
  threadSplitterManifest,
  pdfToMarkdownManifest,
  pdfPageToolkitManifest,
  htmlTableExtractorManifest,
  yamlJsonManifest,
  bounceDsnParserManifest,
  jsonDiffManifest,
  jsonpathTesterManifest,
  jsonSchemaMockManifest,
  timezoneConverterManifest,
  fileHashVerifierManifest,
  zipInspectorManifest,
  exifViewerManifest,
  imageConverterManifest,
  dkimGeneratorManifest,
  subjectPreviewManifest,
  socialLinkInspectorManifest,
  linkVaultManifest,
  socialLinkExtractorManifest,
  embedCodeBuilderManifest,
  textInspectorManifest,
  regexLibraryManifest,
  curlBuilderManifest,
  sqlFormatterManifest,
  homoglyphCheckerManifest,
] as const satisfies readonly ToolDescriptor[];

const toolBySlug = new Map<ToolSlug, ToolDescriptor>(
  tools.map((tool) => [tool.slug, tool]),
);

export const isToolSlug = (slug: string): slug is ToolSlug =>
  toolBySlug.has(slug as ToolSlug);

export const getTool = (slug: string): ToolDescriptor | undefined =>
  isToolSlug(slug) ? toolBySlug.get(slug) : undefined;
