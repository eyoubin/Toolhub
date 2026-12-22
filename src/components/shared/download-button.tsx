"use client";

import { Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function DownloadButton({
  text,
  filename = "converted.txt",
  label = "Download",
}: {
  text: string;
  filename?: string;
  label?: string;
}) {
  const download = () => {
    if (!text) return;
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success(`Saved ${filename}`);
  };

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={download}
      disabled={!text}
      aria-label={label}
    >
      <Download aria-hidden />
      {label}
    </Button>
  );
}
