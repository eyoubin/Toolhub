export const MAX_SCHEMA_BYTES = 512 * 1024;
export const MAX_DEPTH = 20;
export const MAX_ARRAY_ITEMS = 100;
export const MAX_NODES = 10000;
export const DEFAULT_ARRAY_ITEMS = 2;
export const DEFAULT_SEED = "toolhub-demo";

export interface MockOptions {
  seed?: string;
  includeOptional?: boolean;
  maxBytes?: number;
  maxDepth?: number;
  maxArrayItems?: number;
  maxNodes?: number;
}

export type MockResult =
  | {
      state: "success";
      value: unknown;
      output: string;
      seed: string;
      warnings: string[];
      usedNodes: number;
    }
  | { state: "parse-error"; message: string; line: number; column: number }
  | { state: "too-large"; byteLength: number; maxBytes: number }
  | { state: "empty-input" };

export function inputByteLength(input: string): number {
  return new TextEncoder().encode(input).length;
}