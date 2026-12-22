"use client";

import * as React from "react";
import type { WorkerRequest } from "@/tools/latin-cyrillic/engine/protocol";
import {
  getBackend,
  getServerBackend,
  runConversion,
  subscribeToBackend,
} from "./converter-service";

/**
 * Thin React binding over the converter service. The worker lifecycle lives
 * in the service (external store); components subscribe to the backend
 * state via useSyncExternalStore.
 */
export function useConverter() {
  const workerState = React.useSyncExternalStore(
    subscribeToBackend,
    getBackend,
    getServerBackend,
  );
  const run = React.useCallback(
    <T,>(type: WorkerRequest["type"], payload: unknown) =>
      runConversion<T>(type, payload),
    [],
  );
  return { run, workerState };
}
