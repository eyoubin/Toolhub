import type { Metadata } from "next";
import { IBM_Plex_Sans, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";
import { AppShell } from "@/components/layout/app-shell";
import { en } from "@/i18n/dictionaries/en";
import { getSiteUrl } from "@/lib/site";

const plexSans = IBM_Plex_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["500"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: getSiteUrl(),
  title: {
    default: `${en.brand} — ${en.layout.titleSuffix}`,
    template: `%s · ${en.brand}`,
  },
  description: en.layout.description,
  applicationName: en.brand,
  manifest: "/manifest.webmanifest",
  alternates: { canonical: "/" },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    siteName: en.brand,
    title: `${en.brand} — ${en.layout.titleSuffix}`,
    description: en.layout.description,
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "ToolHub — Useful tools. Clear data boundaries." }],
  },
  twitter: {
    card: "summary_large_image",
    title: `${en.brand} — ${en.layout.titleSuffix}`,
    description: en.layout.description,
    images: ["/twitter-image"],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      data-scroll-behavior="smooth"
      className={`${plexSans.variable} ${plexMono.variable} antialiased`}
    >
      <body className="min-h-svh">
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}
