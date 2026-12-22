import { FileSpreadsheet } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const spreadsheetConverterManifest = {
  slug: "spreadsheet-converter",
  path: "/tools/spreadsheet-converter",
  name: "Spreadsheet Converter",
  description:
    "Open an XLSX, XLS, XLSM, or ODS workbook in your browser, pick a sheet, and convert it to CSV or JSON with header-row handling — the file never leaves your device.",
  collection: "files-documents",
  icon: FileSpreadsheet,
  tags: [
    "xlsx to csv",
    "xlsx to json",
    "excel converter",
    "ods converter",
    "spreadsheet to csv",
    "workbook",
    "sheet export",
  ],
  actions: ["convert"],
  topics: ["data", "developer"],
  inputTypes: ["file", "csv", "json"],
  outputTypes: ["csv", "json"],
  capabilities: ["copy", "download", "file-input", "live-preview", "progress"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "Workbook parsing and CSV/JSON conversion run in your browser using SheetJS. The workbook is read locally and is not sent to ToolHub or another provider.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details:
        "Workbook bytes and converted output are not retained by ToolHub; they exist only in this tab until you close it.",
      providerControlled: false,
    },
  },
  relatedTools: ["csv-json", "json-formatter", "hash-generator"],
  releasedAt: "2026-11-18",
  reviewedAt: "2026-11-18",
  limits: [
    {
      label: "Max workbook size",
      value: "10 MB in-browser",
    },
    {
      label: "Rows serialized",
      value: "200,000 per sheet (truncated with notice)",
    },
    {
      label: "Formats parsed",
      value: "XLSX, XLS, XLSM, ODS",
    },
    {
      label: "Date serialization",
      value: "ISO YYYY-MM-DD (THH:MM:SS with time)",
    },
    {
      label: "Merged cells",
      value: "Only the top-left cell keeps a value",
    },
  ],
  seoMeta: {
    title: "XLSX to CSV or JSON Converter",
    description:
      "Convert Excel XLSX, XLS, XLSM, and ODS workbooks to CSV or JSON in your browser. Pick a sheet, control header rows, and export without uploading the file anywhere.",
    primaryKeyword: "xlsx to csv converter",
    keywords: [
      "xlsx to csv converter",
      "xlsx to json",
      "excel to csv converter",
      "ods to csv",
      "spreadsheet converter online",
    ],
    canonicalPath: "/tools/spreadsheet-converter",
    indexable: true,
  },
} satisfies ToolDescriptor;
