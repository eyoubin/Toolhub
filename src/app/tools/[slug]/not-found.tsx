import Link from "next/link";
import { en } from "@/i18n/dictionaries/en";
import { Button } from "@/components/ui/button";

export default function ToolNotFound() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col items-center px-4 py-24 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">
        {en.tool.notFoundTitle}
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {en.tool.notFoundBody}
      </p>
      <Button asChild className="mt-6">
        <Link href="/">{en.tool.backHome}</Link>
      </Button>
    </div>
  );
}
