const LOCAL_SITE_URL = "http://localhost:3211";
const SITE_URL_ENV_KEYS = [
  "SITE_URL",
  "NEXT_PUBLIC_SITE_URL",
  "VERCEL_PROJECT_PRODUCTION_URL",
  "VERCEL_URL",
] as const;

export const SITE_NAME = "ToolHub";
export const SITE_SHORT_NAME = "ToolHub";
export const SITE_LOCALE = "en_US";
export const SITE_LANGUAGE = "en";
export const SITE_DESCRIPTION =
  "Focused workspaces for email, network, content, and developer operations, with clear data boundaries.";
export const SITE_TAGLINE = "Useful tools. Clear data boundaries.";
export const SOCIAL_IMAGE_ALT = `${SITE_NAME} — ${SITE_TAGLINE}`;
export const SOCIAL_IMAGE_SIZE = { width: 1200, height: 630 } as const;

function isLocalHostname(hostname: string): boolean {
  const normalized = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  return (
    normalized === "localhost" ||
    normalized === "127.0.0.1" ||
    normalized.startsWith("127.") ||
    normalized === "0.0.0.0" ||
    normalized === "::1" ||
    normalized === "::" ||
    normalized.endsWith(".localhost")
  );
}

function normalizeSiteUrl(value: string | undefined): URL | undefined {
  const candidate = value?.trim();
  if (!candidate || candidate.startsWith("//")) return undefined;

  try {
    const withProtocol = /^https?:\/\//i.test(candidate)
      ? candidate
      : `https://${candidate}`;
    const url = new URL(withProtocol);
    const rawPath = url.pathname;
    const normalizedPath = rawPath.replace(/\/+$/, "") || "/";

    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return undefined;
    }
    if (
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      normalizedPath !== "/" ||
      (rawPath !== "/" && !/^\/{2,}$/.test(rawPath))
    ) {
      return undefined;
    }
    if (
      process.env.NODE_ENV === "production" &&
      (url.protocol !== "https:" || isLocalHostname(url.hostname))
    ) {
      return undefined;
    }

    url.pathname = "/";
    return url;
  } catch {
    return undefined;
  }
}

function configuredSiteUrl(): URL | undefined {
  for (const key of SITE_URL_ENV_KEYS) {
    const url = normalizeSiteUrl(process.env[key]);
    if (url) return url;
  }
  return undefined;
}

/**
 * Returns a validated canonical origin. Local development and tests safely fall
 * back to localhost; production must provide a valid public SITE_URL (or one of
 * the supported deployment URL variables) so bad canonicals cannot ship.
 */
export function getSiteUrl(): URL {
  const configured = configuredSiteUrl();
  if (configured) return configured;

  if (process.env.NODE_ENV !== "production") {
    return new URL(LOCAL_SITE_URL);
  }

  throw new Error(
    "A valid public SITE_URL is required in production (https://example.com).",
  );
}

export function absoluteUrl(path: string | URL = "/"): string {
  if (path instanceof URL) return path.toString();

  const candidate = path.trim();
  if (/^https?:\/\//i.test(candidate)) {
    const external = new URL(candidate);
    if (
      (external.protocol !== "http:" && external.protocol !== "https:") ||
      external.username ||
      external.password
    ) {
      throw new TypeError(`Invalid absolute URL: ${path}`);
    }
    return external.toString();
  }

  if (!candidate.startsWith("/") || candidate.startsWith("//")) {
    throw new TypeError(`Site URLs must use a root-relative path: ${path}`);
  }

  const base = getSiteUrl();
  return new URL(candidate || "/", base).toString();
}
