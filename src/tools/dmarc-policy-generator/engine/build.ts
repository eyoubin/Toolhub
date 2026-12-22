/**
 * DMARC Policy Generator engine — pure `v=DMARC1` record synthesis from
 * form fields, mirroring the pct / rua validation the Email DNS Analyzer
 * applies to published records. Scope kept tight: rf and ri are omitted.
 */

export type DmarcPolicy = "none" | "quarantine" | "reject";
export type DmarcAlignment = "r" | "s";
export type DmarcFoToken = "0" | "1" | "d" | "s";

export const DMARC_POLICIES: readonly DmarcPolicy[] = ["none", "quarantine", "reject"];
const FO_TOKENS: readonly DmarcFoToken[] = ["0", "1", "d", "s"];

const RUA_ADDRESS_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export interface DmarcBuildInput {
  policy: DmarcPolicy;
  subdomainPolicy?: DmarcPolicy | null;
  /** integer 0-100; only meaningful with quarantine/reject */
  pct?: number | null;
  rua?: readonly string[];
  adkim?: DmarcAlignment | null;
  aspf?: DmarcAlignment | null;
  /** colon-joined combination of 0/1/d/s, e.g. "1:d" */
  fo?: string | null;
}

export interface DmarcBuildResult {
  record: string;
  errors: string[];
  warnings: string[];
  valid: boolean;
}

export interface DmarcPreset {
  id: "monitor" | "quarantine" | "enforce";
  label: string;
  apply: Pick<DmarcBuildInput, "policy" | "subdomainPolicy" | "pct">;
}

export const DMARC_PRESETS: readonly DmarcPreset[] = [
  {
    id: "monitor",
    label: "Monitor",
    apply: { policy: "none", subdomainPolicy: null, pct: null },
  },
  {
    id: "quarantine",
    label: "Quarantine",
    apply: { policy: "quarantine", subdomainPolicy: null, pct: 100 },
  },
  {
    id: "enforce",
    label: "Enforce",
    apply: { policy: "reject", subdomainPolicy: null, pct: null },
  },
];

function isPolicy(value: unknown): value is DmarcPolicy {
  return value === "none" || value === "quarantine" || value === "reject";
}

function isAlignment(value: unknown): value is DmarcAlignment {
  return value === "r" || value === "s";
}

/** Validates one rua entry: a mailto: URI whose target is a plausible mailbox. */
export function validateRua(raw: string): string | null {
  const value = raw.trim();
  if (!value.toLowerCase().startsWith("mailto:")) {
    return `"${value}" is not a mailto: URI — aggregate reports go to mailto: destinations`;
  }
  const address = value.slice("mailto:".length).split("?")[0] ?? "";
  if (!RUA_ADDRESS_RE.test(address)) {
    return `"${value}" does not contain a valid destination address`;
  }
  return null;
}

export function buildDmarcRecord(input: DmarcBuildInput): DmarcBuildResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const parts: string[] = ["v=DMARC1"];

  if (!isPolicy(input.policy)) {
    errors.push("p must be none, quarantine, or reject.");
  } else {
    parts.push(`p=${input.policy}`);
  }

  if (input.subdomainPolicy != null) {
    if (!isPolicy(input.subdomainPolicy)) {
      errors.push("sp must be none, quarantine, or reject.");
    } else {
      parts.push(`sp=${input.subdomainPolicy}`);
    }
  }

  if (input.pct != null) {
    const pct = Number(input.pct);
    if (!Number.isSafeInteger(pct) || pct < 0 || pct > 100) {
      errors.push(`pct must be an integer from 0-100, found ${String(input.pct)}`);
    } else {
      parts.push(`pct=${pct}`);
      if (input.policy === "none") {
        warnings.push(
          "pct only shapes quarantine/reject handling — with p=none it changes nothing, so leave it out until you move past monitoring.",
        );
      }
    }
  }

  if (input.rua && input.rua.some((uri) => uri.trim() !== "")) {
    const destinations: string[] = [];
    for (const raw of input.rua) {
      if (raw.trim() === "") continue;
      const problem = validateRua(raw);
      if (problem) {
        errors.push(problem);
        continue;
      }
      destinations.push(raw.trim());
    }
    if (destinations.length > 0) parts.push(`rua=${destinations.join(",")}`);
    if (input.policy === "none" && destinations.length > 0) {
      warnings.push(
        "Monitor publishes reports-only policy — check the rua mailbox weekly and confirm reports actually arrive before escalating the policy.",
      );
    }
  }

  if (input.adkim != null) {
    if (!isAlignment(input.adkim)) {
      errors.push("adkim must be r (relaxed) or s (strict).");
    } else {
      parts.push(`adkim=${input.adkim}`);
    }
  }
  if (input.aspf != null) {
    if (!isAlignment(input.aspf)) {
      errors.push("aspf must be r (relaxed) or s (strict).");
    } else {
      parts.push(`aspf=${input.aspf}`);
    }
  }

  if (input.fo != null && input.fo.trim() !== "") {
    const tokens = input.fo.trim().toLowerCase().split(":").map((t) => t.trim());
    if (tokens.some((token) => !(FO_TOKENS as readonly string[]).includes(token))) {
      errors.push(
        `fo accepts colon-joined combinations of 0, 1, d, and s — found "${input.fo}"`,
      );
    } else {
      parts.push(`fo=${tokens.join(":")}`);
    }
  }

  return {
    record: parts.join("; "),
    errors,
    warnings,
    valid: errors.length === 0,
  };
}
