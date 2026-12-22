// @vitest-environment jsdom
import * as React from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { OutputPageRef, PreviewDocument, PreviewRenderResult, RenderPageRequest } from "../engine";
import { PageReaderDialog } from "../components/page-preview";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const mountedRoots: { root: Root; container: HTMLDivElement }[] = [];

afterEach(() => {
  for (const { root, container } of mountedRoots.splice(0)) {
    act(() => root.unmount());
    container.remove();
  }
});

function render(element: React.ReactElement): { root: Root; container: HTMLDivElement } {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(element));
  mountedRoots.push({ root, container });
  return { root, container };
}

const entry: OutputPageRef = {
  fileId: "file-1",
  fileName: "sample.pdf",
  pageKey: "page-1",
  sourceIndex: 0,
  baseRotation: 0,
  rotationDelta: 0,
  rotation: 0,
  outputIndex: 0,
};

describe("PageReaderDialog first open", () => {
  it("renders once the portal canvas mounts", async () => {
    const requests: RenderPageRequest[] = [];
    let resolveRender: (value: Extract<PreviewRenderResult, { ok: true }>) => void = () => undefined;
    const session: PreviewDocument = {
      renderPage: (request) => {
        requests.push(request);
        const promise = new Promise<Extract<PreviewRenderResult, { ok: true }>>((resolve) => {
          resolveRender = resolve;
        });
        return { promise, cancel: vi.fn() };
      },
      destroy: vi.fn(),
      destroyed: false,
    };
    const props = {
      onOpenChange: vi.fn(),
      entry,
      session,
      position: 0,
      total: 2,
      onPrevious: vi.fn(),
      onNext: vi.fn(),
    };

    const { root } = render(
      React.createElement(PageReaderDialog, { open: false, ...props }),
    );

    act(() => {
      root.render(React.createElement(PageReaderDialog, { open: true, ...props }));
    });

    expect(requests).toHaveLength(1);
    expect(requests[0]?.pageIndex).toBe(0);

    await act(async () => {
      resolveRender({
        ok: true,
        size: {
          cssWidth: 100,
          cssHeight: 140,
          pixelWidth: 100,
          pixelHeight: 140,
          scale: 1,
          rotation: 0,
          devicePixelRatio: 1,
        },
      });
      await Promise.resolve();
    });

    expect(document.body.textContent).not.toContain("Rendering page preview...");
    const canvas = document.body.querySelector("canvas");
    expect(canvas?.className).toContain("block");
  });

  it("navigates back with ArrowLeft on document.body after reaching the last page", async () => {
    const session: PreviewDocument = {
      renderPage: () => ({
        promise: Promise.resolve({
          ok: true,
          size: {
            cssWidth: 100,
            cssHeight: 140,
            pixelWidth: 100,
            pixelHeight: 140,
            scale: 1,
            rotation: 0,
            devicePixelRatio: 1,
          },
        }) as Promise<Extract<PreviewRenderResult, { ok: true }>>,
        cancel: vi.fn(),
      }),
      destroy: vi.fn(),
      destroyed: false,
    };
    const entries: OutputPageRef[] = [
      { ...entry, pageKey: "page-2", sourceIndex: 1, outputIndex: 1 },
      entry,
    ];

    function Harness() {
      const [position, setPosition] = React.useState(0);
      return React.createElement(PageReaderDialog, {
        open: true,
        onOpenChange: vi.fn(),
        entry: entries[position] ?? entry,
        session,
        position,
        total: 2,
        onPrevious: () => setPosition((value) => Math.max(0, value - 1)),
        onNext: () => setPosition((value) => Math.min(entries.length - 1, value + 1)),
      });
    }

    render(React.createElement(Harness));

    await act(async () => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
      await Promise.resolve();
    });
    expect(document.body.textContent).toContain("Page 2 of 2");

    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    await act(async () => {
      document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
      await Promise.resolve();
    });
    expect(document.body.textContent).toContain("Page 1 of 2");
  });
});