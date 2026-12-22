import Link from "next/link";
import { TOOL_COLLECTIONS } from "@/lib/registry";
import { CommandPalette } from "./command-palette";
import { ThemeToggle } from "./theme-toggle";
import { BrandMark } from "./brand-mark";
import { MobileNavigation } from "./mobile-navigation";
import { ShortcutsOverlay } from "./shortcuts-overlay";

const SHORT_LABEL: Record<(typeof TOOL_COLLECTIONS)[number]["id"], string> = {
  "email-deliverability": "Email",
  "network-dns": "Network",
  "text-content": "Content",
  "developer-data": "Developer",
  "files-documents": "Files",
  "media-links": "Media",
};

export function Header() {
  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/92 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2.5 text-sm font-semibold tracking-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <BrandMark />
          <span>ToolHub</span>
        </Link>

        <nav aria-label="Primary navigation" className="ml-3 hidden items-center lg:flex">
          <Link
            href="/tools"
            className="rounded-lg px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
          >
            Tools
          </Link>
          {TOOL_COLLECTIONS.map((collection) => (
            <Link
              key={collection.id}
              href={`/collections/${collection.id}`}
              className="rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              {SHORT_LABEL[collection.id]}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1.5">
          <CommandPalette />
          <ThemeToggle />
          <ShortcutsOverlay />
          <MobileNavigation />
        </div>
      </div>
    </header>
  );
}
