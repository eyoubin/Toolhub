import type { MetadataRoute } from "next";
import {
  SITE_DESCRIPTION,
  SITE_LANGUAGE,
  SITE_NAME,
  SITE_SHORT_NAME,
} from "@/lib/site";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: `${SITE_NAME} â€” Precision Workbench`,
    short_name: SITE_SHORT_NAME,
    description: SITE_DESCRIPTION,
    start_url: "/",
    scope: "/",
    lang: SITE_LANGUAGE,
    dir: "ltr",
    display: "standalone",
    background_color: "#fcfcfd",
    theme_color: "#0a0d16",
    categories: ["utilities", "productivity", "developer tools"],
    icons: [
      {
        src: "/favicon.ico",
        sizes: "any",
        type: "image/x-icon",
        purpose: "any",
      },
    ],
  };
}

