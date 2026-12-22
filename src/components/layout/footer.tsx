import Link from "next/link";
import { TOOL_COLLECTIONS } from "@/lib/registry";
import { tools } from "@/tools";
import { BrandMark } from "./brand-mark";
import { ShortcutsFooterButton } from "./shortcuts-overlay";

export function Footer() {
  return (
    <footer className="border-t bg-card/35">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.2fr_1fr_1fr] lg:px-8">
        <div className="max-w-sm">
          <div className="flex items-center gap-2.5 text-sm font-semibold tracking-tight">
            <BrandMark />
            ToolHub
          </div>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            A local-first precision workbench for email, network, content, and
            developer operations. Every tool declares its data boundary.
          </p>
          <p className="mt-4 font-mono text-[11px] text-muted-foreground">
            {tools.length} workspaces · no sign-in
          </p>
        </div>

        <nav aria-labelledby="footer-collections">
          <h2 id="footer-collections" className="text-sm font-semibold">
            Collections
          </h2>
          <ul className="mt-4 space-y-2.5 text-sm text-muted-foreground">
            {TOOL_COLLECTIONS.map((collection) => (
              <li key={collection.id}>
                <Link
                  href={`/collections/${collection.id}`}
                  className="transition-colors hover:text-foreground"
                >
                  {collection.label}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/tools" className="font-medium text-link hover:underline hover:underline-offset-4">
                Browse all tools
              </Link>
            </li>
          </ul>
        </nav>

        <nav aria-labelledby="footer-trust">
          <h2 id="footer-trust" className="text-sm font-semibold">
            Trust & product
          </h2>
          <ul className="mt-4 space-y-2.5 text-sm text-muted-foreground">
            <li><Link href="/privacy" className="hover:text-foreground">Data & privacy</Link></li>
            <li><Link href="/acceptable-use" className="hover:text-foreground">Acceptable use</Link></li>
            <li><Link href="/accessibility" className="hover:text-foreground">Accessibility</Link></li>
            <li><Link href="/about" className="hover:text-foreground">About ToolHub</Link></li>
          </ul>
        </nav>
      </div>

      <div className="border-t">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>© 2026 ToolHub. Built for transparent utility.</p>
          <div className="flex items-center gap-2">
            <p>Processing varies by tool and is disclosed before use.</p>
            <ShortcutsFooterButton />
          </div>
        </div>
      </div>
    </footer>
  );
}