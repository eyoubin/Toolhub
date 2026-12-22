export const KEY_BITS = 2048;
export const MAX_SELECTOR_LENGTH = 63;
export const MAX_DOMAIN_LENGTH = 253;
export const TXT_CHUNK = 255;
export const PUBLIC_EXPONENT = [1, 0, 1] as const;

export interface DkimRecordInput {
  selector: string;
  domain: string;
  publicKeyBase64: string;
}

export type DkimRecordErrorKind = "invalid-selector" | "invalid-domain" | "invalid-key";

export interface DkimRecordSuccess {
  ok: true;
  selector: string;
  domain: string;
  fqdn: string;
  recordValue: string;
  quotedChunks: string[];
  quotedRecord: string;
}

export interface DkimRecordFailure {
  ok: false;
  kind: DkimRecordErrorKind;
  message: string;
}

export type DkimRecordResult = DkimRecordSuccess | DkimRecordFailure;

export interface DkimKeypairOptions {
  selector?: string;
  domain?: string;
}

export interface DkimKeypairSuccess {
  ok: true;
  selector: string;
  domain: string;
  fqdn: string;
  publicKeyBase64: string;
  publicKeyPem: string;
  privateKeyPem: string;
  record: DkimRecordSuccess;
}

export type DkimKeypairErrorKind =
  | "unsupported"
  | "generation-failed"
  | "invalid-selector"
  | "invalid-domain";

export interface DkimKeypairFailure {
  ok: false;
  kind: DkimKeypairErrorKind;
  message: string;
}

export type DkimKeypairResult = DkimKeypairSuccess | DkimKeypairFailure;