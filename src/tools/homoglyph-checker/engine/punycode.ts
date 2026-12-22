const BASE = 36;
const TMIN = 1;
const TMAX = 26;
const SKEW = 38;
const DAMP = 700;
const INITIAL_BIAS = 72;
const INITIAL_N = 0x80;
const MAX_INT = 2147483647;

export type PunycodeResult =
  | { ok: true; unicode: string }
  | { ok: false; message: string };

function fail(message: string): PunycodeResult {
  return { ok: false, message };
}

function adapt(delta: number, numPoints: number, firstTime: boolean): number {
  let value = firstTime ? Math.floor(delta / DAMP) : Math.floor(delta / 2);
  value += Math.floor(value / numPoints);
  let k = 0;
  while (value > Math.floor(((BASE - TMIN) * TMAX) / 2)) {
    value = Math.floor(value / (BASE - TMIN));
    k += BASE;
  }
  return k + Math.floor(((BASE - TMIN + 1) * value) / (value + SKEW));
}

function digitValue(code: number): number {
  if (code >= 0x30 && code <= 0x39) return code - 0x30 + 26;
  if (code >= 0x61 && code <= 0x7a) return code - 0x61;
  return -1;
}

/**
 * RFC 3492 Bootstring decoder for a single DNS label such as "xn--bcher-kva".
 * ASCII labels are lowercased before decoding; malformed input and overflow
 * are reported as errors instead of throwing.
 */
export function decodePunycodeLabel(label: string): PunycodeResult {
  if (typeof label !== "string" || label.length === 0) {
    return fail("empty label");
  }
  const lower = label.toLowerCase();
  if (!lower.startsWith("xn--")) {
    return fail("label does not start with xn--");
  }
  const body = lower.slice(4);
  if (body.length === 0) {
    return fail("empty punycode payload");
  }
  for (let i = 0; i < body.length; i++) {
    if (body.charCodeAt(i) > 0x7f) {
      return fail("punycode payload must be ASCII");
    }
  }

  const output: number[] = [];
  const delimiter = body.lastIndexOf("-");
  const basicPart = delimiter >= 0 ? body.slice(0, delimiter) : "";
  for (let i = 0; i < basicPart.length; i++) {
    output.push(basicPart.charCodeAt(i));
  }

  let index = delimiter >= 0 ? delimiter + 1 : 0;
  let n = INITIAL_N;
  let i = 0;
  let bias = INITIAL_BIAS;

  while (index < body.length) {
    const oldi = i;
    let w = 1;
    let k = BASE;
    for (;;) {
      if (index >= body.length) {
        return fail("truncated punycode sequence");
      }
      const digit = digitValue(body.charCodeAt(index));
      index += 1;
      if (digit < 0) {
        return fail("invalid punycode digit");
      }
      if (digit > Math.floor((MAX_INT - i) / w)) {
        return fail("punycode overflow");
      }
      i += digit * w;
      const t = k <= bias ? TMIN : k >= bias + TMAX ? TMAX : k - bias;
      if (digit < t) break;
      if (w > Math.floor(MAX_INT / (BASE - t))) {
        return fail("punycode overflow");
      }
      w *= BASE - t;
      k += BASE;
    }

    const numPoints = output.length + 1;
    bias = adapt(i - oldi, numPoints, oldi === 0);
    const nDelta = Math.floor(i / numPoints);
    if (nDelta > MAX_INT - n) {
      return fail("punycode overflow");
    }
    n += nDelta;
    i %= numPoints;
    if (n > 0x10ffff || (n >= 0xd800 && n <= 0xdfff)) {
      return fail("decoded code point out of range");
    }
    output.splice(i, 0, n);
    i += 1;
  }

  if (output.length === 0) {
    return fail("empty punycode label");
  }
  return { ok: true, unicode: String.fromCodePoint(...output) };
}