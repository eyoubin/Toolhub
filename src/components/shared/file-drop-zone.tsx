"use client";

import * as React from "react";
import { FileUp } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";

const ACCEPTED = [".txt", ".md", ".csv"];
const MAX_BYTES = 2 * 1024 * 1024;

export function FileDropZone({
  onText,
  className,
  children,
}: {
  onText: (text: string, filename: string) => void;
  className?: string;
  children: React.ReactNode;
}) {
  const [dragging, setDragging] = React.useState(false);
  const depth = React.useRef(0);

  const readFile = (file: File) => {
    const lower = file.name.toLowerCase();
    if (!ACCEPTED.some((ext) => lower.endsWith(ext))) {
      toast.error(`Unsupported file type. Accepted: ${ACCEPTED.join(", ")}`);
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error("File is larger than 2 MB");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      onText(String(reader.result ?? ""), file.name);
      toast.success(`Loaded ${file.name}`);
    };
    reader.onerror = () => toast.error(`Could not read ${file.name}`);
    reader.readAsText(file);
  };

  return (
    <div
      className={cn(className)}
      onDragEnter={(event) => {
        event.preventDefault();
        depth.current += 1;
        setDragging(true);
      }}
      onDragOver={(event) => event.preventDefault()}
      onDragLeave={(event) => {
        event.preventDefault();
        depth.current -= 1;
        if (depth.current <= 0) {
          depth.current = 0;
          setDragging(false);
        }
      }}
      onDrop={(event) => {
        event.preventDefault();
        depth.current = 0;
        setDragging(false);
        const file = event.dataTransfer.files[0];
        if (file) readFile(file);
      }}
    >
      {children}
      {dragging ? (
        <div className="pointer-events-none fixed inset-0 z-[70] flex items-center justify-center bg-background/70 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-3 rounded-xl border-2 border-dashed border-primary/60 bg-background px-10 py-8">
            <FileUp className="size-8 text-link" aria-hidden />
            <p className="text-sm font-medium">Drop a .txt / .md / .csv file</p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
