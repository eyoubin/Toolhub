import type { JsonLdObject } from "@/lib/seo";
import { serializeJsonLd } from "@/lib/seo";

export interface JsonLdProps {
  data: JsonLdObject | readonly JsonLdObject[] | undefined;
}

/** Render sanitized structured data. Undefined builders intentionally render nothing. */
export function JsonLd({ data }: JsonLdProps) {
  if (!data) return null;

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}
