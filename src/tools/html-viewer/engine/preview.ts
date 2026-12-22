import { isFullDocument } from "@/lib/html-text";

/**
 * The preview is intentionally offline. Inline styles are needed for email
 * creatives, but executable content, forms, nested documents, network calls,
 * and remote assets are denied. Embedded data/blob images remain visible.
 */
export const PREVIEW_CONTENT_SECURITY_POLICY = [
  "default-src 'none'",
  "script-src 'none'",
  "style-src 'unsafe-inline'",
  "img-src data: blob:",
  "font-src data:",
  "media-src data: blob:",
  "connect-src 'none'",
  "frame-src 'none'",
  "object-src 'none'",
  "worker-src 'none'",
  "form-action 'none'",
  "base-uri 'none'",
].join("; ");

/**
 * Same-origin access is needed only so the parent can implement Live Edit.
 * Never add allow-scripts or popup/navigation permissions: the input is
 * arbitrary HTML and srcDoc otherwise inherits the application's origin.
 */
export const PREVIEW_IFRAME_SANDBOX = "allow-same-origin";

function previewHead(zoom: number, editable: boolean): string {
  const csp =
    `<meta http-equiv="Content-Security-Policy" ` +
    `content="${PREVIEW_CONTENT_SECURITY_POLICY}">`;
  const baseStyle =
    `<style data-toolhub-view>html{zoom:${zoom}%}body{margin:8px}</style>`;
  const editStyle = editable
    ? `<style data-toolhub-edit>` +
      `body[contenteditable="true"] *:hover{outline:1px dashed rgba(59,130,246,.55)}` +
      `body[contenteditable="true"] img:hover,body[contenteditable="true"] a:hover{cursor:pointer}` +
      `</style>`
    : "";
  return csp + baseStyle + editStyle;
}

function markBodyEditable(html: string, editable: boolean): string {
  if (!editable) return html;
  return html.replace(/<body([^>]*)>/i, '<body$1 contenteditable="true">');
}

/**
 * Builds the srcDoc for the sandboxed preview iframe. The CSP is inserted as
 * the first child of head so an untrusted link/script/image earlier in the
 * supplied document cannot start loading before the policy is parsed.
 */
export function buildPreviewSrcDoc(
  html: string,
  zoomPct: number,
  editable: boolean,
): string {
  const zoom = Math.min(300, Math.max(25, Math.round(zoomPct)));
  const head = previewHead(zoom, editable);

  if (isFullDocument(html)) {
    let documentHtml: string;
    if (/<head(?:\s[^>]*)?>/i.test(html)) {
      documentHtml = html.replace(
        /<head(?:\s[^>]*)?>/i,
        (openingHead) => `${openingHead}${head}`,
      );
    } else if (/<html(?:\s[^>]*)?>/i.test(html)) {
      documentHtml = html.replace(
        /<html(?:\s[^>]*)?>/i,
        (openingHtml) => `${openingHtml}<head>${head}</head>`,
      );
    } else {
      // A doctype-only "full document" still gets a real protected wrapper.
      documentHtml = `<!DOCTYPE html><html><head>${head}</head><body>${html}</body></html>`;
    }
    return markBodyEditable(documentHtml, editable);
  }

  return (
    `<!DOCTYPE html><html><head><meta charset="utf-8">${head}</head>` +
    `<body${editable ? ' contenteditable="true"' : ""}>${html}</body></html>`
  );
}

/**
 * Serializes the (possibly edited) preview document back to HTML text,
 * preserving whether the original input was a full document.
 */
export function serializePreviewDocument(
  doc: Document,
  wasFullDocument: boolean,
): string {
  if (wasFullDocument) {
    const doctype = doc.doctype ? `<!DOCTYPE ${doc.doctype.name}>\n` : "";
    return doctype + doc.documentElement.outerHTML;
  }
  return doc.body.innerHTML;
}
