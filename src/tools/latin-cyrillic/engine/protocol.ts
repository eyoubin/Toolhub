import type { Direction } from "./types";
import type { HomoglyphScope, SwapTwinsResult } from "./homoglyphs";
import type {
  NormalizeResult,
  NormalizeStrategy,
} from "./normalizer";
import type { AnalysisResult } from "./detector";
import type { ConvertResult } from "./transliterator";
import type { GenerateResult } from "./generator";
import type { DiffSegment } from "./diff";

export interface ConvertPayload {
  text: string;
  standardId: string;
  direction: Direction;
  preserveExcluded: boolean;
}

export interface TwinsPayload {
  text: string;
  direction: Direction;
  scope: HomoglyphScope;
}

export interface NormalizePayload {
  text: string;
  strategy: NormalizeStrategy;
  scope: HomoglyphScope;
}

export interface GeneratePayload {
  text: string;
  ratio: number;
  scope: HomoglyphScope;
}

export interface DiffPayload {
  before: string;
  after: string;
}

export type WorkerRequest =
  | { id: number; type: "convert"; payload: ConvertPayload }
  | { id: number; type: "twins"; payload: TwinsPayload }
  | { id: number; type: "analyze"; payload: { text: string } }
  | { id: number; type: "normalize"; payload: NormalizePayload }
  | { id: number; type: "generate"; payload: GeneratePayload }
  | { id: number; type: "diff"; payload: DiffPayload };

export type WorkerResult =
  | ConvertResult
  | SwapTwinsResult
  | AnalysisResult
  | NormalizeResult
  | GenerateResult
  | { segments: DiffSegment[] };

export type WorkerResponse =
  | { id: number; ok: true; result: WorkerResult; ms: number }
  | { id: number; ok: false; error: string; findings?: string[] };
