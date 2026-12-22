"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { copyTextToClipboard } from "@/lib/clipboard";
import { Button } from "@/components/ui/button";

export function CopyButton({
  text,
  label = "Copy",
  onCopied,
}: {
  text: string;
  label?: string;
  onCopied?: () => void;
}) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    if (!text) return;
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopied(true);
      toast.success(`Copied ${text.length.toLocaleString("en-US")} characters to the clipboard`);
      onCopied?.();
      setTimeout(() => setCopied(false), 1500);
    } else {
      toast.error("Copy failed — select the text manually and press Ctrl+C");
    }
  };

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={copy}
      disabled={!text}
      aria-label={label}
    >
      {copied ? (
        <Check className="text-emerald-500" aria-hidden />
      ) : (
        <Copy aria-hidden />
      )}
      {label}
    </Button>
  );
}
