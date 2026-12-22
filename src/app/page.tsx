import { HomeView } from "@/components/home/home-view";
import { JsonLd } from "@/components/seo/json-ld";
import { buildWebsiteJsonLd, createSeoMetadata } from "@/lib/seo";

export const metadata = createSeoMetadata({
  title: "ToolHub — precision tools with clear data boundaries",
  description:
    "Focused workspaces for email, network, content, and developer operations. Every tool clearly states what leaves your device.",
  path: "/",
  keywords: [
    "professional web tools",
    "developer tools",
    "email deliverability tools",
    "network diagnostics",
  ],
});

export default function HomePage() {
  return (
    <>
      <JsonLd data={buildWebsiteJsonLd()} />
      <HomeView />
    </>
  );
}
