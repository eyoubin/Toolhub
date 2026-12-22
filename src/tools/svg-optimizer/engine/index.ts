import { DOMParser, XMLSerializer } from "@xmldom/xmldom";

export const MAX_SVG_BYTES = 5 * 1024 * 1024;

export interface SvgOptimizeSuccess {
  ok: true;
  output: string;
  originalBytes: number;
  optimizedBytes: number;
  savingsBytes: number;
  savingsPercent: number;
  removed: string[];
  warnings: string[];
}

export type SvgOptimizeResult =
  | SvgOptimizeSuccess
  | { ok: false; error: string };

interface AnyNode {
  nodeType: number;
  nodeName: string;
  localName?: string | null;
  nodeValue?: string | null;
  documentElement?: AnyNode | null;
  childNodes?: { length: number; item: (index: number) => unknown };
  attributes?: {
    length: number;
    item: (index: number) => { name: string; localName?: string | null; value: string } | null;
  };
  removeChild?: (child: AnyNode) => unknown;
  removeAttribute?: (name: string) => void;
}

type XmlDocument = ReturnType<DOMParser["parseFromString"]>;

interface SanitizeSuccess {
  ok: true;
  output: string;
  removed: string[];
  warnings: string[];
}

type SanitizeResult = SanitizeSuccess | { ok: false; error: string };

function asNode(value: unknown): AnyNode | null {
  if (!value || typeof value !== "object") return null;
  return value as AnyNode;
}

function childrenOf(node: AnyNode): AnyNode[] {
  const children: AnyNode[] = [];
  const length = node.childNodes?.length ?? 0;
  for (let index = 0; index < length; index += 1) {
    const child = asNode(node.childNodes?.item(index));
    if (child) children.push(child);
  }
  return children;
}

function attributesOf(node: AnyNode): Array<{ name: string; localName: string; value: string }> {
  const attributes: Array<{ name: string; localName: string; value: string }> = [];
  const length = node.attributes?.length ?? 0;
  for (let index = 0; index < length; index += 1) {
    const attribute = node.attributes?.item(index);
    if (attribute) {
      attributes.push({
        name: attribute.name,
        localName: attribute.localName ?? attribute.name,
        value: attribute.value,
      });
    }
  }
  return attributes;
}

function parseSvg(source: string): { ok: true; document: XmlDocument; warnings: string[] } | { ok: false; error: string } {
  if (source.trim() === "") return { ok: false, error: "Enter SVG markup or open an .svg file." };
  if (/<!\s*(?:DOCTYPE|ENTITY)\b/i.test(source)) {
    return { ok: false, error: "DTD and entity declarations are not accepted in this workspace." };
  }

  const warnings: string[] = [];
  const errors: string[] = [];
  const parser = new DOMParser({
    locator: true,
    onError: (level, message) => {
      if (level === "warning") warnings.push(message);
      else errors.push(message);
    },
  });

  let document: XmlDocument;
  try {
    document = parser.parseFromString(source, "image/svg+xml");
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "The SVG could not be parsed." };
  }

  if (errors.length > 0) return { ok: false, error: errors.join("; ") };
  const root = asNode(document)?.documentElement ?? null;
  if (!root) return { ok: false, error: "The document has no root element." };
  const localName = (root.localName ?? root.nodeName).toLowerCase();
  if (localName !== "svg") return { ok: false, error: "The root element must be <svg>." };
  return { ok: true, document, warnings };
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

function sanitizeSvg(source: string): SanitizeResult {
  const parsed = parseSvg(source);
  if (!parsed.ok) return parsed;

  const counts = { scripts: 0, handlers: 0, urls: 0 };
  const external = new Set<string>();

  const sanitizeAttributes = (element: AnyNode): void => {
    for (const attribute of attributesOf(element)) {
      const name = attribute.name.toLowerCase();
      const local = attribute.localName.toLowerCase();
      if (name.startsWith("on") || local.startsWith("on")) {
        element.removeAttribute?.(attribute.name);
        counts.handlers += 1;
        continue;
      }
      if (local === "href") {
        const value = attribute.value.trim();
        const lower = value.toLowerCase();
        if (
          lower.startsWith("javascript:") ||
          lower.startsWith("vbscript:") ||
          lower.startsWith("data:text/html") ||
          lower.startsWith("data:image/svg")
        ) {
          element.removeAttribute?.(attribute.name);
          counts.urls += 1;
          continue;
        }
        if (/^(?:https?:)?\/\//i.test(value)) external.add(value);
      }
      if (local === "style" && /url\(\s*['"]?\s*(?:javascript|vbscript|data:text\/html)/i.test(attribute.value)) {
        element.removeAttribute?.(attribute.name);
        counts.urls += 1;
      }
    }
  };

  const visit = (node: AnyNode): void => {
    for (const child of childrenOf(node)) {
      if (child.nodeType !== 1) continue;
      const local = (child.localName ?? child.nodeName).toLowerCase();
      if (local === "script") {
        node.removeChild?.(child);
        counts.scripts += 1;
        continue;
      }
      sanitizeAttributes(child);
      visit(child);
    }
  };

  const root = asNode(parsed.document)?.documentElement ?? null;
  if (!root) return { ok: false, error: "The document has no root element." };
  sanitizeAttributes(root);
  visit(root);

  type XmlNode = Parameters<XMLSerializer["serializeToString"]>[0];
  const output = new XMLSerializer().serializeToString(root as unknown as XmlNode);
  const removed: string[] = [];
  if (counts.scripts > 0) removed.push(`${plural(counts.scripts, "script element")} removed`);
  if (counts.handlers > 0) removed.push(`${plural(counts.handlers, "event handler attribute")} removed`);
  if (counts.urls > 0) removed.push(`${plural(counts.urls, "JavaScript URL")} removed`);

  const warnings = [...parsed.warnings];
  if (external.size > 0) {
    const refs = Array.from(external).slice(0, 5);
    for (const ref of refs) warnings.push(`External reference kept for review: ${ref}`);
    if (external.size > refs.length) {
      warnings.push(`${external.size - refs.length} more external reference${external.size - refs.length === 1 ? "" : "s"} not listed.`);
    }
  }

  return { ok: true, output, removed, warnings };
}

function textBytes(value: string): number {
  return new TextEncoder().encode(value).length;
}

export function svgToDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export async function optimizeSvg(source: string): Promise<SvgOptimizeResult> {
  const originalBytes = textBytes(source);
  if (originalBytes > MAX_SVG_BYTES) {
    return {
      ok: false,
      error: `SVG input is ${originalBytes.toLocaleString()} bytes. The limit is ${MAX_SVG_BYTES.toLocaleString()} bytes.`,
    };
  }

  const first = sanitizeSvg(source);
  if (!first.ok) return first;

  let optimized: string;
  try {
    const { optimize } = await import("svgo/browser");
    const result = optimize(first.output, {
      multipass: true,
      plugins: [{ name: "preset-default" }, "removeScripts"],
    });
    optimized = result.data;
  } catch (error) {
    return {
      ok: false,
      error: `SVGO could not optimize this SVG: ${error instanceof Error ? error.message : String(error)}`,
    };
  }

  const second = sanitizeSvg(optimized);
  if (!second.ok) {
    return { ok: false, error: `The optimized result failed verification: ${second.error}` };
  }

  const output = second.output;
  const optimizedBytes = textBytes(output);
  const savingsBytes = originalBytes - optimizedBytes;
  const savingsPercent = originalBytes > 0 ? (savingsBytes / originalBytes) * 100 : 0;
  const removed = Array.from(new Set([...first.removed, ...second.removed]));
  const warnings = Array.from(new Set([...first.warnings, ...second.warnings]));

  return {
    ok: true,
    output,
    originalBytes,
    optimizedBytes,
    savingsBytes,
    savingsPercent,
    removed,
    warnings,
  };
}
