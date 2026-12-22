import { DOMParser } from "@xmldom/xmldom";
import * as xpath from "xpath";

export type IndentOption = "2" | "4" | "tab";
export type FormatMode = "format" | "minify";

export interface ValidationIssue {
  line: number | null;
  column: number | null;
  message: string;
  level?: "warning" | "error" | "fatalError";
}

export type XPathResultKind =
  | "element"
  | "attribute"
  | "text"
  | "comment"
  | "cdata"
  | "processing-instruction"
  | "string"
  | "number"
  | "boolean"
  | "other";

export interface XPathMatch {
  kind: XPathResultKind;
  name: string;
  value: string;
  path: string;
}

export interface XPathEvaluation {
  matches: XPathMatch[];
  count: number;
  total: number;
  truncated: boolean;
  primitive?: { kind: "string" | "number" | "boolean"; value: string };
}

export const XPATH_MATCH_LIMIT = 200;
export const LIMITS_COPY =
  "Formatting normalizes line breaks and indentation. Mixed-content text is preserved verbatim, while whitespace-only text between child elements may be removed. DTD and entity declarations are rejected before parsing, so external entities are never fetched or resolved. XPath 1.0 expressions are evaluated locally against the parsed document; results are capped in the display.";

export class XPathUnsupportedError extends Error {}

type XmlDocument = ReturnType<DOMParser["parseFromString"]>;

interface AnyNode {
  nodeType: number;
  nodeName: string;
  nodeValue: string | null;
  textContent: string | null;
  parentNode: AnyNode | null;
  ownerElement?: AnyNode | null;
  childNodes?: { length: number; item: (index: number) => unknown };
  attributes?: { length: number; item: (index: number) => { name: string; value: string } | null };
  documentElement?: AnyNode | null;
}

function asNode(value: unknown): AnyNode | null {
  if (!value || typeof value !== "object") return null;
  return value as AnyNode;
}

function childNodesOf(node: AnyNode): AnyNode[] {
  const result: AnyNode[] = [];
  const length = node.childNodes?.length ?? 0;
  for (let index = 0; index < length; index += 1) {
    const child = asNode(node.childNodes?.item(index));
    if (child) result.push(child);
  }
  return result;
}

function attributesOf(node: AnyNode): Array<{ name: string; value: string }> {
  const result: Array<{ name: string; value: string }> = [];
  const length = node.attributes?.length ?? 0;
  for (let index = 0; index < length; index += 1) {
    const attribute = node.attributes?.item(index);
    if (attribute) result.push({ name: attribute.name, value: attribute.value });
  }
  return result;
}

function lineColumnFor(text: string, index: number): { line: number; column: number } {
  const before = text.slice(0, Math.max(index, 0));
  const lines = before.split(/\r\n|\r|\n/);
  return { line: lines.length, column: (lines[lines.length - 1] ?? "").length + 1 };
}

function declarationIssue(text: string): ValidationIssue | null {
  const match = /<!\s*(?:DOCTYPE|ENTITY)\b/i.exec(text);
  if (!match) return null;
  const location = lineColumnFor(text, match.index);
  return {
    line: location.line,
    column: location.column,
    message: "DTD and entity declarations are not accepted in this workspace.",
  };
}

function parseXml(text: string): { ok: true; document: XmlDocument } | { ok: false; issues: ValidationIssue[] } {
  const early = declarationIssue(text);
  if (early) return { ok: false, issues: [early] };
  if (text.trim() === "") {
    return { ok: false, issues: [{ line: null, column: null, message: "Enter an XML document." }] };
  }

  const issues: ValidationIssue[] = [];
  const parser = new DOMParser({
    locator: true,
    onError: (level, message, context) => {
      const locator = (context as { locator?: { lineNumber?: number; columnNumber?: number } }).locator;
      issues.push({
        line: locator?.lineNumber ?? null,
        column: locator?.columnNumber ?? null,
        message,
        level,
      });
    },
  });

  let document: XmlDocument;
  try {
    document = parser.parseFromString(text, "application/xml");
  } catch (error) {
    const locator = (error as { locator?: { lineNumber?: number; columnNumber?: number } }).locator;
    issues.push({
      line: locator?.lineNumber ?? null,
      column: locator?.columnNumber ?? null,
      message: error instanceof Error ? error.message : "The XML could not be parsed.",
      level: "fatalError",
    });
    return { ok: false, issues };
  }

  const root = asNode(document);
  if (!root?.documentElement) {
    issues.push({ line: null, column: null, message: "The document has no root element." });
  }
  if (issues.length > 0) return { ok: false, issues };
  return { ok: true, document };
}

export function validateXml(text: string): { ok: true; document: XmlDocument } | { ok: false; issues: ValidationIssue[] } {
  return parseXml(text);
}

function escapeText(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function escapeAttribute(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/"/g, "&quot;")
    .replace(/\t/g, "&#9;")
    .replace(/\n/g, "&#10;")
    .replace(/\r/g, "&#13;");
}

function indentUnit(indent: IndentOption): string {
  if (indent === "tab") return "\t";
  return " ".repeat(indent === "4" ? 4 : 2);
}

function childToString(node: AnyNode, level: number, indent: string, pretty: boolean): string {
  switch (node.nodeType) {
    case 1:
      return elementToString(node, level, indent, pretty);
    case 3:
      return escapeText(node.nodeValue ?? "");
    case 4:
      return `<![CDATA[${node.nodeValue ?? ""}]]>`;
    case 7:
      return `<?${node.nodeName}${node.nodeValue ? ` ${node.nodeValue}` : ""}?>`;
    case 8:
      return `<!--${node.nodeValue ?? ""}-->`;
    default:
      return node.nodeValue ?? "";
  }
}

function elementToString(node: AnyNode, level: number, indent: string, pretty: boolean): string {
  const tag = node.nodeName;
  const attributes = attributesOf(node)
    .map((attribute) => ` ${attribute.name}="${escapeAttribute(attribute.value)}"`)
    .join("");
  const children = childNodesOf(node);
  const start = `<${tag}${attributes}>`;
  if (children.length === 0) return `<${tag}${attributes}/>`;

  const hasElementChildren = children.some((child) => child.nodeType === 1);
  const hasText = children.some(
    (child) =>
      (child.nodeType === 3 || child.nodeType === 4) &&
      (child.nodeValue ?? "").trim() !== "",
  );

  if (!hasElementChildren || hasText) {
    const inner = children.map((child) => childToString(child, level + 1, indent, false)).join("");
    return `${start}${inner}</${tag}>`;
  }

  const meaningful = children.filter(
    (child) => !(child.nodeType === 3 && (child.nodeValue ?? "").trim() === ""),
  );

  if (!pretty) {
    const inner = meaningful.map((child) => childToString(child, level + 1, indent, false)).join("");
    return `${start}${inner}</${tag}>`;
  }

  const inner = meaningful
    .map((child) => `${indent.repeat(level + 1)}${childToString(child, level + 1, indent, true)}`)
    .join("\n");

  return `${start}\n${inner}\n${indent.repeat(level)}</${tag}>`;
}

function documentToString(document: XmlDocument, options: { mode: FormatMode; indent: IndentOption }): string {
  const root = asNode(document);
  if (!root) return "";
  const pretty = options.mode === "format";
  const indent = indentUnit(options.indent);
  return childNodesOf(root)
    .map((child) => childToString(child, 0, indent, pretty))
    .filter((value) => value !== "")
    .join(pretty ? "\n" : "");
}

export function formatXml(
  text: string,
  options: { mode: FormatMode; indent: IndentOption },
): { ok: true; output: string } | { ok: false; issues: ValidationIssue[] } {
  const parsed = parseXml(text);
  if (!parsed.ok) return parsed;
  return { ok: true, output: documentToString(parsed.document, options) };
}

export function minifyXml(text: string): { ok: true; output: string } | { ok: false; issues: ValidationIssue[] } {
  return formatXml(text, { mode: "minify", indent: "2" });
}

function collectNamespaces(document: AnyNode): Record<string, string> {
  const map: Record<string, string> = {};
  const visit = (node: AnyNode): void => {
    if (node.nodeType === 1) {
      for (const attribute of attributesOf(node)) {
        if (attribute.name === "xmlns") map[""] = attribute.value;
        if (attribute.name.startsWith("xmlns:")) {
          map[attribute.name.slice("xmlns:".length)] = attribute.value;
        }
      }
    }
    for (const child of childNodesOf(node)) visit(child);
  };
  visit(document);
  return map;
}

function pathFor(node: AnyNode): string {
  const parts: string[] = [];
  let current: AnyNode | null = node;
  while (current && current.nodeType !== 9) {
    if (current.nodeType === 2) {
      parts.unshift(`@${current.nodeName}`);
      current = current.ownerElement ?? null;
      continue;
    }
    if (current.nodeType === 1) {
      const parent = current.parentNode;
      const name = current.nodeName;
      let position = 1;
      if (parent) {
        for (const sibling of childNodesOf(parent)) {
          if (sibling === current) break;
          if (sibling.nodeType === 1 && sibling.nodeName === name) position += 1;
        }
      }
      parts.unshift(`${name}[${position}]`);
    } else {
      const parent = current.parentNode;
      const label =
        current.nodeType === 3
          ? "text()"
          : current.nodeType === 4
            ? "cdata-section()"
            : current.nodeType === 8
              ? "comment()"
              : current.nodeType === 7
                ? "processing-instruction()"
                : "node()";
      let position = 1;
      if (parent) {
        for (const sibling of childNodesOf(parent)) {
          if (sibling === current) break;
          if (sibling.nodeType === current.nodeType) position += 1;
        }
      }
      parts.unshift(`${label}[${position}]`);
    }
    current = current.parentNode;
  }
  return `/${parts.join("/")}`;
}

function matchFromNode(node: AnyNode): XPathMatch {
  let kind: XPathResultKind = "other";
  if (node.nodeType === 1) kind = "element";
  else if (node.nodeType === 2) kind = "attribute";
  else if (node.nodeType === 3) kind = "text";
  else if (node.nodeType === 4) kind = "cdata";
  else if (node.nodeType === 7) kind = "processing-instruction";
  else if (node.nodeType === 8) kind = "comment";

  return {
    kind,
    name: node.nodeName || kind,
    value: node.nodeType === 1 ? (node.textContent ?? "") : (node.nodeValue ?? ""),
    path: pathFor(node),
  };
}

function primitiveKind(value: string | number | boolean): "string" | "number" | "boolean" {
  if (typeof value === "string") return "string";
  if (typeof value === "number") return "number";
  return "boolean";
}

export function evaluateXPath(
  text: string,
  expression: string,
): { ok: true; evaluation: XPathEvaluation } | { ok: false; error: string } {
  const query = expression.trim();
  if (query === "") return { ok: false, error: "Enter an XPath 1.0 expression." };
  const parsed = parseXml(text);
  if (!parsed.ok) {
    return { ok: false, error: parsed.issues[0]?.message ?? "The XML could not be parsed." };
  }

  const root = asNode(parsed.document);
  if (!root) return { ok: false, error: "The XML could not be parsed." };

  try {
    const namespaces = collectNamespaces(root);
    const resolver = {
      lookupNamespaceURI(prefix: string | null | undefined): string | null {
        return prefix ? namespaces[prefix] ?? null : namespaces[""] ?? null;
      },
    };
    const raw = xpath.selectWithResolver(
      query,
      parsed.document as unknown as Node,
      resolver,
    );

    if (Array.isArray(raw)) {
      const nodes = raw.map((node) => asNode(node)).filter((node): node is AnyNode => node !== null);
      const shown = nodes.slice(0, XPATH_MATCH_LIMIT);
      return {
        ok: true,
        evaluation: {
          matches: shown.map(matchFromNode),
          count: shown.length,
          total: nodes.length,
          truncated: nodes.length > shown.length,
        },
      };
    }

    if (typeof raw === "string" || typeof raw === "number" || typeof raw === "boolean") {
      const kind = primitiveKind(raw);
      const value = String(raw);
      return {
        ok: true,
        evaluation: {
          matches: [{ kind, name: "result", value, path: "/" }],
          count: 1,
          total: 1,
          truncated: false,
          primitive: { kind, value },
        },
      };
    }

    return {
      ok: true,
      evaluation: { matches: [], count: 0, total: 0, truncated: false },
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.toLowerCase().includes("expression")) {
      throw new XPathUnsupportedError(`Invalid XPath expression: ${message}`);
    }
    return { ok: false, error: `XPath could not be evaluated: ${message}` };
  }
}
