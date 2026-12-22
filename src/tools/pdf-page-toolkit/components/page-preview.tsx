"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { OutputPageRef, PreviewDocument, Rotation } from "../engine";

const THUMBNAIL_WIDTH = 112;
const THUMBNAIL_MAX_HEIGHT = 144;

type PreviewStatus = "idle" | "loading" | "ready" | "error";

interface PreviewOutcome {
  key: string;
  status: "ready" | "error";
}

export interface PageThumbnailProps {
  session: PreviewDocument | null;
  pageIndex: number;
  baseRotation: Rotation;
  rotationDelta: Rotation;
  onOpen: () => void;
  openLabel?: string;
  selected?: boolean;
}

export function PageThumbnail({
  session,
  pageIndex,
  baseRotation,
  rotationDelta,
  onOpen,
  openLabel,
  selected = false,
}: PageThumbnailProps) {
  const containerRef = React.useRef<HTMLButtonElement | null>(null);
  const [canvas, setCanvas] = React.useState<HTMLCanvasElement | null>(null);
  const [inView, setInView] = React.useState(
    () => typeof IntersectionObserver === "undefined",
  );
  const [outcome, setOutcome] = React.useState<PreviewOutcome | null>(null);

  const previewKey = `${pageIndex}:${baseRotation}:${rotationDelta}`;
  const status: PreviewStatus = !inView
    ? "idle"
    : !session
      ? "error"
      : outcome && outcome.key === previewKey
        ? outcome.status
        : "loading";

  React.useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const node = containerRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        if (entry) setInView(entry.isIntersecting);
      },
      { rootMargin: "160px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  React.useEffect(() => {
    if (!inView || !session || !canvas) return;
    let active = true;
    const key = previewKey;
    const handle = session.renderPage({
      canvas,
      pageIndex,
      baseRotation,
      plannedDelta: rotationDelta,
      maxCssWidth: THUMBNAIL_WIDTH,
      maxCssHeight: THUMBNAIL_MAX_HEIGHT,
    });
    void handle.promise.then((result) => {
      if (!active) return;
      if (result.ok) {
        setOutcome({ key, status: "ready" });
      } else if (result.reason === "cancelled" || result.reason === "destroyed") {
        return;
      } else {
        setOutcome({ key, status: "error" });
      }
    });
    return () => {
      active = false;
      handle.cancel();
    };
  }, [inView, session, pageIndex, baseRotation, rotationDelta, previewKey, canvas]);

  const unavailable = inView && status === "error";
  const showCanvas = inView;

  return (
    <button
      type="button"
      ref={containerRef}
      onClick={onOpen}
      aria-label={openLabel ?? `Open preview of page ${pageIndex + 1}`}
      title="Preview page"
      className={cn(
        "relative flex h-36 w-28 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-md border bg-muted/30 p-0 text-left transition-colors hover:border-primary/60 hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        selected && "border-primary ring-2 ring-primary/50",
      )}
    >
      {showCanvas ? (
        <canvas
          ref={setCanvas}
          className={cn(
            "max-h-full max-w-full rounded-sm bg-white",
            status === "ready" ? "block" : "hidden",
          )}
          aria-hidden="true"
        />
      ) : null}
      {unavailable ? (
        <span className="px-1 text-center text-[10px] leading-tight text-muted-foreground">
          Preview unavailable
        </span>
      ) : status === "ready" ? null : (
        <span
          className="flex flex-col items-center justify-center gap-1 text-muted-foreground"
          aria-hidden="true"
        >
          {inView ? <Loader2 className="size-4 animate-spin" /> : null}
        </span>
      )}
      <span className="sr-only">Loading page preview</span>
    </button>
  );
}

export interface PageReaderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entry: OutputPageRef | null;
  session: PreviewDocument | null;
  position: number;
  total: number;
  onPrevious: () => void;
  onNext: () => void;
}

export function PageReaderDialog({
  open,
  onOpenChange,
  entry,
  session,
  position,
  total,
  onPrevious,
  onNext,
}: PageReaderDialogProps) {
  const [canvas, setCanvas] = React.useState<HTMLCanvasElement | null>(null);
  const [outcome, setOutcome] = React.useState<PreviewOutcome | null>(null);

  const renderKey =
    open && entry
      ? `${entry.fileId}:${entry.pageKey}:${entry.baseRotation}:${entry.rotationDelta}`
      : "";
  const status: PreviewStatus =
    !open || !entry
      ? "idle"
      : !session
        ? "error"
        : outcome && outcome.key === renderKey
          ? outcome.status
          : "loading";

  React.useEffect(() => {
    if (!open || !entry || !session || !canvas) return;
    let active = true;
    const key = renderKey;
    const viewportWidth = typeof window !== "undefined" ? window.innerWidth : 1024;
    const viewportHeight = typeof window !== "undefined" ? window.innerHeight : 768;
    const maxCssWidth = Math.max(200, Math.min(760, viewportWidth - 96));
    const maxCssHeight = Math.max(160, Math.round(viewportHeight * 0.7));
    const handle = session.renderPage({
      canvas,
      pageIndex: entry.sourceIndex,
      baseRotation: entry.baseRotation,
      plannedDelta: entry.rotationDelta,
      maxCssWidth,
      maxCssHeight,
    });
    void handle.promise.then((result) => {
      if (!active) return;
      if (result.ok) {
        setOutcome({ key, status: "ready" });
      } else if (result.reason === "cancelled" || result.reason === "destroyed") {
        return;
      } else {
        setOutcome({ key, status: "error" });
      }
    });
    return () => {
      active = false;
      handle.cancel();
    };
  }, [open, entry, session, renderKey, canvas]);

  React.useEffect(() => {
    if (!open || !entry) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target;
      if (target instanceof HTMLElement) {
        const tag = target.tagName;
        if (
          tag === "INPUT" ||
          tag === "TEXTAREA" ||
          tag === "SELECT" ||
          target.isContentEditable
        ) {
          return;
        }
      }
      if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
        if (position > 0) {
          event.preventDefault();
          onPrevious();
        }
      } else if (event.key === "ArrowRight" || event.key === "ArrowDown") {
        if (position < total - 1) {
          event.preventDefault();
          onNext();
        }
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, entry, position, total, onPrevious, onNext]);

  return (
    <Dialog open={open && entry !== null} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        {entry ? (
          <>
            <DialogHeader>
              <DialogTitle className="pr-8">
                {`${entry.fileName} - Page ${entry.sourceIndex + 1}`}
              </DialogTitle>
              <DialogDescription>
                {`Output page ${position + 1} of ${total}. Rendered locally in this browser at its current rotation.`}
              </DialogDescription>
            </DialogHeader>
            <div className="relative flex min-h-[220px] items-center justify-center overflow-hidden rounded-lg border bg-muted/20 p-2">
              <canvas
                ref={setCanvas}
                className={cn(
                  "max-h-[70vh] max-w-full rounded bg-white shadow-sm",
                  status === "ready" ? "block" : "hidden",
                )}
                aria-label={`Preview of page ${entry.sourceIndex + 1} from ${entry.fileName}`}
              />
              {status === "error" || !session ? (
                <p className="p-6 text-center text-xs text-muted-foreground">
                  Preview unavailable
                </p>
              ) : status === "ready" ? null : (
                <p
                  role="status"
                  className="flex items-center gap-2 p-6 text-xs text-muted-foreground"
                >
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                  Rendering page preview...
                </p>
              )}
            </div>
            <DialogFooter className="items-center sm:justify-between">
              <Button
                type="button"
                variant="outline"
                onClick={onPrevious}
                disabled={position <= 0}
                aria-label="Previous page"
              >
                <ChevronLeft aria-hidden />
                Previous
              </Button>
              <span
                className="font-mono text-xs text-muted-foreground"
                aria-live="polite"
              >
                {`Page ${position + 1} of ${total}`}
              </span>
              <Button
                type="button"
                variant="outline"
                onClick={onNext}
                disabled={position >= total - 1}
                aria-label="Next page"
              >
                Next
                <ChevronRight aria-hidden />
              </Button>
            </DialogFooter>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}