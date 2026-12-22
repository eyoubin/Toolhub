/**
 * Clipboard copy that works everywhere. The async Clipboard API only
 * exists in secure contexts (HTTPS or localhost) — on plain-HTTP LAN
 * addresses like http://192.168.0.163:3211 `navigator.clipboard` is
 * undefined and writes throw. Fall back to the legacy textarea +
 * execCommand path, which still works there inside a user gesture.
 *
 * Returns true when the text actually reached the clipboard, false when
 * both paths were blocked — callers show an honest failure message.
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (
    typeof navigator !== "undefined" &&
    navigator.clipboard &&
    window.isSecureContext
  ) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Permission denied or transient failure — try the legacy path below.
    }
  }
  return legacyCopy(text);
}

function legacyCopy(text: string): boolean {
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.top = "-9999px";
    textarea.style.left = "-9999px";
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
