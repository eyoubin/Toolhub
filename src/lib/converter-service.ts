"use client";

import type { WorkerRequest, WorkerResponse } from "@/tools/latin-cyrillic/engine/protocol";

export type ConverterBackend = "pending" | "worker" | "main";

/**
 * Module-level converter service: owns the Web Worker lifecycle and exposes
 * it to React through useSyncExternalStore. Falls back to main-thread
 * execution when worker construction fails.
 */

let worker: Worker | null = null;
let backend: ConverterBackend = "pending";
let seq = 0;

const listeners = new Set<() => void>();
const pending = new Map<
  number,
  { resolve: (value: unknown) => void; reject: (error: Error) => void }
>();

function notify() {
  for (const listener of listeners) listener();
}

function ensureWorker() {
  if (backend !== "pending" || typeof window === "undefined") return;
  try {
    worker = new Worker(
      new URL(
        "../tools/latin-cyrillic/workers/converter.worker.ts",
        import.meta.url,
      ),
    );
    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const handler = pending.get(event.data.id);
      if (!handler) return;
      pending.delete(event.data.id);
      if (event.data.ok) {
        handler.resolve(event.data.result);
      } else {
        const error = new Error(event.data.error) as Error & {
          findings?: string[];
        };
        error.findings = event.data.findings;
        handler.reject(error);
      }
    };
    worker.onerror = () => {
      // Worker crashed — degrade to main thread for future calls.
      worker = null;
      backend = "main";
      notify();
    };
    backend = "worker";
  } catch {
    worker = null;
    backend = "main";
  }
  notify();
}

function subscribe(listener: () => void): () => void {
  ensureWorker();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getBackend(): ConverterBackend {
  return backend;
}

export function getServerBackend(): ConverterBackend {
  return "pending";
}

export function runConversion<T>(
  type: WorkerRequest["type"],
  payload: unknown,
): Promise<T> {
  ensureWorker();
  if (worker) {
    const id = ++seq;
    return new Promise<T>((resolve, reject) => {
      pending.set(id, {
        resolve: resolve as (value: unknown) => void,
        reject,
      });
      worker!.postMessage({ id, type, payload } as WorkerRequest);
    });
  }
  return runOnMainThread<T>(type, payload);
}

async function runOnMainThread<T>(
  type: WorkerRequest["type"],
  payload: unknown,
): Promise<T> {
  const engine = await import("@/tools/latin-cyrillic/engine");
  return new Promise<T>((resolve, reject) => {
    const schedule =
      typeof requestIdleCallback === "function"
        ? requestIdleCallback
        : (cb: () => void) => setTimeout(cb, 0);
    schedule(() => {
      try {
        resolve(
          engine.runOperation({ id: 0, type, payload } as WorkerRequest) as T,
        );
      } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error));
        const withFindings = err as Error & { findings?: string[] };
        if (
          typeof error === "object" &&
          error !== null &&
          "findings" in error
        ) {
          withFindings.findings = (error as { findings?: string[] }).findings;
        }
        reject(withFindings);
      }
    });
  });
}

export { subscribe as subscribeToBackend };
