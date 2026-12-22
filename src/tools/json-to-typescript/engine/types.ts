export type DeclarationStyle = "interface" | "type";
export type NullableStyle = "union" | "optional";

export interface InferOptions {
  rootName?: string;
  style?: DeclarationStyle;
  exportNames?: boolean;
  nullableStyle?: NullableStyle;
}

export interface InferStats {
  typeCount: number;
  unionCount: number;
}

export interface InferSuccess {
  ok: true;
  code: string;
  stats: InferStats;
  warnings: string[];
}

export interface InferFailure {
  ok: false;
  error: string;
  line?: number;
  column?: number;
}

export type InferResult = InferSuccess | InferFailure;