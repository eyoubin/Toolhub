export const MAX_URL_LENGTH = 2048;
export const MAX_HEADERS = 50;
export const MAX_BODY_BYTES = 200 * 1024;

export const HTTP_METHODS = [
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "HEAD",
  "OPTIONS",
] as const;

export type HttpMethod = (typeof HTTP_METHODS)[number];

export interface HeaderEntry {
  name: string;
  value: string;
}

export type AuthType = "none" | "basic" | "bearer";

export interface AuthInput {
  type: AuthType;
  username?: string;
  password?: string;
  token?: string;
}

export type BodyType = "none" | "json" | "text" | "form";

export interface RequestBody {
  type: BodyType;
  content: string;
}

export interface RequestInput {
  method: HttpMethod;
  url: string;
  headers: HeaderEntry[];
  auth?: AuthInput;
  body?: RequestBody;
  followRedirects?: boolean;
}

export type NormalizedAuth =
  | { type: "none" }
  | { type: "basic"; username: string; password: string }
  | { type: "bearer"; token: string };

export interface NormalizedBody {
  type: Exclude<BodyType, "none">;
  content: string;
  contentType: string;
}

export interface NormalizedRequest {
  url: string;
  method: HttpMethod;
  headers: HeaderEntry[];
  body?: NormalizedBody;
  auth: NormalizedAuth;
  followRedirects: boolean;
}

export type ValidationErrorKind =
  | "empty-url"
  | "invalid-url"
  | "unsupported-scheme"
  | "invalid-header"
  | "invalid-auth"
  | "invalid-json"
  | "too-large";

export interface ValidationError {
  ok: false;
  kind: ValidationErrorKind;
  message: string;
  field?: string;
}

export interface ValidationSuccess {
  ok: true;
  normalized: NormalizedRequest;
  warnings: string[];
}

export type ValidationResult = ValidationSuccess | ValidationError;

export interface ValidationOptions {
  maxBytes?: number;
}

export type SnippetId = "curl" | "fetch" | "python" | "httpie";

export interface Snippet {
  id: SnippetId;
  label: string;
  language: string;
  code: string;
}

export interface SnippetsSuccess {
  ok: true;
  snippets: Snippet[];
  warnings: string[];
}

export type SnippetsResult = SnippetsSuccess | ValidationError;

export const DEFAULT_CONTENT_TYPES: Record<Exclude<BodyType, "none">, string> = {
  json: "application/json",
  text: "text/plain; charset=utf-8",
  form: "application/x-www-form-urlencoded",
};