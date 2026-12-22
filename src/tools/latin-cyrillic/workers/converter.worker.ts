/// <reference lib="webworker" />

import { runOperation } from "../engine";
import type { WorkerRequest, WorkerResponse } from "../engine/protocol";

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const request = event.data;
  const started = performance.now();
  let response: WorkerResponse;
  try {
    const result = runOperation(request);
    response = { id: request.id, ok: true, result, ms: performance.now() - started };
  } catch (error) {
    response = {
      id: request.id,
      ok: false,
      error: error instanceof Error ? error.message : String(error),
      findings:
        error instanceof Error && "findings" in error
          ? ((error as { findings: string[] }).findings ?? [])
          : undefined,
    };
  }
  self.postMessage(response);
};
