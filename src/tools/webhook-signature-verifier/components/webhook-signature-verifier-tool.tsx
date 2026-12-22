"use client";

import * as React from "react";
import { Eye, EyeOff, KeyRound, ShieldCheck, TriangleAlert } from "lucide-react";
import {
  DEFAULT_STRIPE_TOLERANCE_SECONDS,
  SCHEME_HEADER_PLACEHOLDERS,
  SCHEME_LABELS,
  TIMING_SAFE_COMPARE_NOTE,
  WEBHOOK_SCHEMES,
  verifyWebhookSignature,
  type VerificationStatus,
  type WebhookScheme,
  type WebhookVerificationResult,
} from "../engine/verify";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { CopyButton } from "@/components/shared/copy-button";

const SCHEME_SECRET_PLACEHOLDERS: Record<WebhookScheme, string> = {
  stripe: "whsec_test_123",
  github: "github_webhook_secret_test",
  shopify: "shpss_test_secret",
  "generic-hmac-sha256": "shared_secret_test",
  "generic-hmac-sha1": "shared_secret_test",
};

const SCHEME_PAYLOAD_PLACEHOLDERS: Record<WebhookScheme, string> = {
  stripe: '{"id":"evt_test_123","type":"payment_intent.succeeded"}',
  github: '{"zen":"Keep it simple.","hook_id":123456}',
  shopify: '{"id":1234567890,"email":"buyer@example.com"}',
  "generic-hmac-sha256": "Exact raw request body",
  "generic-hmac-sha1": "Exact raw request body",
};

const SCHEME_HEADER_HELP: Record<WebhookScheme, string> = {
  stripe: "Paste the Stripe-Signature value with its t= timestamp and v1= signature.",
  github: "Paste X-Hub-Signature-256 (sha256=) or the legacy X-Hub-Signature (sha1=).",
  shopify: "Paste the X-Shopify-Hmac-SHA256 value, which is base64 encoded.",
  "generic-hmac-sha256": "Paste a hexadecimal HMAC-SHA256 digest.",
  "generic-hmac-sha1": "Paste a hexadecimal HMAC-SHA1 digest.",
};

const STATUS_COPY: Record<
  VerificationStatus,
  { title: string; className: string }
> = {
  match: {
    title: "Signature matches",
    className:
      "border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300",
  },
  "old-timestamp": {
    title: "Signature matches - old timestamp warning",
    className: "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300",
  },
  mismatch: {
    title: "Signature does not match",
    className: "border-destructive/40 bg-destructive/10 text-destructive",
  },
  invalid: {
    title: "Invalid signature header",
    className: "border-destructive/40 bg-destructive/10 text-destructive",
  },
};

function resultLine(result: WebhookVerificationResult): string {
  if (result.status === "invalid") {
    return `Invalid ${SCHEME_LABELS[result.scheme]} signature header: ${result.error?.message ?? "Unknown parse error."}`;
  }
  const verdict =
    result.status === "match"
      ? "Match"
      : result.status === "old-timestamp"
        ? "Match with old timestamp warning"
        : "Mismatch";
  const timestamp = result.timestamp
    ? `; timestamp age ${result.timestamp.ageSeconds} seconds (tolerance ${result.timestamp.toleranceSeconds} seconds)`
    : "";
  return `${verdict} - ${SCHEME_LABELS[result.scheme]} HMAC-${result.algorithm === "SHA-1" ? "SHA1" : "SHA256"} (${result.encoding}); computed ${result.formattedDigest}${timestamp}`;
}

export default function WebhookSignatureVerifierTool() {
  const [scheme, setScheme] = React.useState<WebhookScheme>("stripe");
  const [payload, setPayload] = React.useState("");
  const [secret, setSecret] = React.useState("");
  const [showSecret, setShowSecret] = React.useState(false);
  const [signatureHeader, setSignatureHeader] = React.useState("");
  const [tolerance, setTolerance] = React.useState(
    DEFAULT_STRIPE_TOLERANCE_SECONDS,
  );
  const [result, setResult] = React.useState<WebhookVerificationResult | null>(
    null,
  );
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const secretEmpty = secret.length === 0;

  function clearOutcome() {
    setResult(null);
    setError(null);
  }

  function changeScheme(value: string) {
    setScheme(value as WebhookScheme);
    clearOutcome();
  }

  async function handleVerify(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const next = await verifyWebhookSignature({
        payload,
        secret,
        scheme,
        signatureHeader,
        stripeToleranceSeconds: tolerance,
      });
      setResult(next);
    } catch (caught) {
      setResult(null);
      setError(
        caught instanceof Error
          ? caught.message
          : "Signature verification failed in this browser.",
      );
    } finally {
      setBusy(false);
    }
  }

  function clearAll() {
    setScheme("stripe");
    setPayload("");
    setSecret("");
    setShowSecret(false);
    setSignatureHeader("");
    setTolerance(DEFAULT_STRIPE_TOLERANCE_SECONDS);
    clearOutcome();
  }

  const status = result ? STATUS_COPY[result.status] : null;

  return (
    <div className="space-y-4">
      <p className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        HMAC verification runs on this device with WebCrypto. The secret never
        leaves this browser tab; nothing is transmitted.
      </p>

      <form onSubmit={handleVerify} className="space-y-4" autoComplete="off">
        <div className="grid gap-3 rounded-xl border bg-card p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
          <div className="space-y-1.5">
            <Label htmlFor="wsv-scheme" className="text-xs text-muted-foreground">
              Provider scheme
            </Label>
            <Select value={scheme} onValueChange={changeScheme}>
              <SelectTrigger id="wsv-scheme" size="sm" className="w-full sm:w-72">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {WEBHOOK_SCHEMES.map((value) => (
                  <SelectItem key={value} value={value}>
                    {SCHEME_LABELS[value]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {scheme === "stripe" ? (
            <div className="space-y-1.5">
              <Label htmlFor="wsv-tolerance" className="text-xs text-muted-foreground">
                Timestamp tolerance (seconds)
              </Label>
              <Input
                id="wsv-tolerance"
                type="number"
                min={0}
                step={1}
                value={Number.isFinite(tolerance) ? tolerance : ""}
                onChange={(event) => {
                  setTolerance(event.target.valueAsNumber);
                  clearOutcome();
                }}
                className="h-8 w-full font-mono text-xs sm:w-36"
              />
            </div>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="wsv-payload" className="text-xs text-muted-foreground">
            Raw payload (exact request body)
          </Label>
          <Textarea
            id="wsv-payload"
            value={payload}
            onChange={(event) => {
              setPayload(event.target.value);
              clearOutcome();
            }}
            placeholder={SCHEME_PAYLOAD_PLACEHOLDERS[scheme]}
            className="h-32 resize-y font-mono text-xs"
            spellCheck={false}
          />
          <p className="text-[11px] text-muted-foreground">
            Paste the unmodified body. Whitespace and newlines are signed; an empty
            body is valid.
          </p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="wsv-secret" className="text-xs text-muted-foreground">
            Shared signing secret
          </Label>
          <div className="relative">
            <Input
              id="wsv-secret"
              type={showSecret ? "text" : "password"}
              value={secret}
              onChange={(event) => {
                setSecret(event.target.value);
                clearOutcome();
              }}
              placeholder={SCHEME_SECRET_PLACEHOLDERS[scheme]}
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              className="pr-10 font-mono text-xs"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={() => setShowSecret((visible) => !visible)}
              className="absolute top-1/2 right-1 -translate-y-1/2"
              aria-label={showSecret ? "Hide secret" : "Show secret"}
              aria-pressed={showSecret}
            >
              {showSecret ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
            </Button>
          </div>
          {secretEmpty ? (
            <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-amber-700 dark:text-amber-300">
              <TriangleAlert className="mt-0.5 size-3 shrink-0" aria-hidden />
              Empty secret is accepted by HMAC but is insecure. Use the exact
              signing secret from the provider.
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="wsv-signature" className="text-xs text-muted-foreground">
            Signature header value
          </Label>
          <Input
            id="wsv-signature"
            value={signatureHeader}
            onChange={(event) => {
              setSignatureHeader(event.target.value);
              clearOutcome();
            }}
            placeholder={SCHEME_HEADER_PLACEHOLDERS[scheme]}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className="font-mono text-xs"
          />
          <p className="text-[11px] text-muted-foreground">
            {SCHEME_HEADER_HELP[scheme]} Paste the value only, not the header name.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" size="sm" disabled={busy}>
            <ShieldCheck aria-hidden />
            {busy ? "Verifying..." : "Verify signature"}
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={clearAll}>
            <KeyRound aria-hidden /> Clear
          </Button>
        </div>
      </form>

      {error ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {error}
        </p>
      ) : null}

      {result && status ? (
        <div
          aria-live="polite"
          className={`space-y-3 rounded-xl border p-3 ${status.className}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold">{status.title}</p>
            <CopyButton text={resultLine(result)} label="Copy result" />
          </div>

          <p className="text-xs">
            Scheme: <span className="font-medium">{SCHEME_LABELS[result.scheme]}</span>
            {result.algorithm ? ` - HMAC-${result.algorithm.replace("-", "")}` : ""}
            {result.encoding ? ` - ${result.encoding}` : ""}
          </p>

          {result.error ? <p className="text-xs">{result.error.message}</p> : null}

          {result.digest ? (
            <div className="space-y-1">
              <p className="text-[10px] font-medium uppercase tracking-wide opacity-80">
                Computed digest ({result.encoding})
              </p>
              <p className="break-all rounded-md bg-background/60 px-2 py-1.5 font-mono text-[11px] text-foreground">
                {result.digest}
              </p>
              {result.formattedDigest !== result.digest ? (
                <>
                  <p className="text-[10px] font-medium uppercase tracking-wide opacity-80">
                    Header form
                  </p>
                  <p className="break-all rounded-md bg-background/60 px-2 py-1.5 font-mono text-[11px] text-foreground">
                    {result.formattedDigest}
                  </p>
                </>
              ) : null}
            </div>
          ) : null}

          {result.timestamp ? (
            <p className="text-xs">
              Timestamp t={result.timestamp.unixSeconds}; age at verification:{" "}
              <span className="font-mono">
                {result.timestamp.ageSeconds.toLocaleString("en-US")} seconds
              </span>{" "}
              (tolerance {result.timestamp.toleranceSeconds.toLocaleString("en-US")}{" "}
              seconds)
            </p>
          ) : null}

          {result.warnings.length > 0 ? (
            <ul className="space-y-1">
              {result.warnings.map((warning) => (
                <li
                  key={warning.code}
                  className="flex items-start gap-1.5 text-xs leading-relaxed"
                >
                  <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                  {warning.message}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      <p className="text-[11px] leading-relaxed text-muted-foreground">
        {TIMING_SAFE_COMPARE_NOTE}
      </p>
    </div>
  );
}