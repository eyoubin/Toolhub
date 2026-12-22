"use client";

import * as React from "react";
import { Download, KeyRound, Loader2, ShieldAlert, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CopyButton } from "@/components/shared/copy-button";
import { generateDkimKeypair, type DkimKeypairSuccess } from "../engine";

export default function DkimGeneratorTool() {
  const [selector, setSelector] = React.useState("mail");
  const [domain, setDomain] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<DkimKeypairSuccess | null>(null);

  async function handleGenerate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const next = await generateDkimKeypair({ selector, domain });
      if (next.ok) {
        setResult(next);
      } else {
        setError(next.message);
      }
    } finally {
      setBusy(false);
    }
  }

  function downloadPrivateKey() {
    if (!result) return;
    const blob = new Blob([result.privateKeyPem], {
      type: "application/x-pem-file;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${result.selector}.private.key.pem`;
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success(`Saved ${anchor.download}`);
  }

  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          Keys are generated locally in your browser with WebCrypto. The private key is never sent
          to ToolHub and is never stored. Copy or download it now and keep it secret; reloading or
          leaving this page discards it.
        </span>
      </p>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-3">
          <form onSubmit={handleGenerate} className="rounded-xl border bg-card p-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="dkim-selector" className="text-xs text-muted-foreground">
                  Selector
                </Label>
                <Input
                  id="dkim-selector"
                  value={selector}
                  onChange={(event) => setSelector(event.target.value)}
                  placeholder="mail"
                  className="font-mono text-xs"
                  spellCheck={false}
                  autoComplete="off"
                  disabled={busy}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="dkim-domain" className="text-xs text-muted-foreground">
                  Domain
                </Label>
                <Input
                  id="dkim-domain"
                  value={domain}
                  onChange={(event) => setDomain(event.target.value)}
                  placeholder="example.com"
                  className="font-mono text-xs"
                  spellCheck={false}
                  autoComplete="off"
                  disabled={busy}
                  aria-describedby="dkim-domain-hint"
                />
              </div>
            </div>
            <p id="dkim-domain-hint" className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
              The TXT record is published at selector._domainkey.domain. The selector must already
              match what your mail server or signing service is configured to use.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button type="submit" disabled={busy} aria-busy={busy}>
                {busy ? (
                  <Loader2 className="animate-spin" aria-hidden />
                ) : (
                  <KeyRound aria-hidden />
                )}
                {busy ? "Generating keypair in your browser..." : "Generate 2048-bit keypair"}
              </Button>
              <span className="text-[11px] text-muted-foreground">RSA 2048-bit, SHA-256, PKCS8 private key</span>
            </div>
          </form>

          {error ? (
            <div
              role="alert"
              aria-live="assertive"
              className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs leading-relaxed text-destructive"
            >
              <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>{error}</span>
            </div>
          ) : null}

          <div className="rounded-xl border bg-card p-3 text-xs leading-relaxed text-muted-foreground">
            <p className="font-medium text-foreground">Publishing checklist</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-4">
              <li>Publish only the public TXT record at the DNS name shown on the right.</li>
              <li>
                Keep the private key on your mail server or signing service; do not paste it into
                DNS or share it.
              </li>
              <li>
                DNS TXT strings are limited to 255 characters, so long keys are split into multiple
                quoted strings in one record. Some DNS panels accept the single unquoted value
                instead.
              </li>
              <li>
                Your DNS panel may also need zone-file parentheses around quoted chunks; use the
                panel&apos;s own TXT editor when it manages quoting for you.
              </li>
            </ul>
          </div>
        </div>

        <div className="min-w-0 space-y-3" aria-live="polite">
          {busy ? (
            <div className="rounded-xl border bg-card px-3 py-6 text-center text-xs text-muted-foreground">
              Generating a 2048-bit RSA keypair locally. This can take a moment.
            </div>
          ) : null}

          {!busy && !result ? (
            <div className="rounded-xl border bg-card px-3 py-6 text-center text-xs text-muted-foreground">
              Enter a selector and domain, then generate to see the DNS TXT name, quoted TXT record
              value, private key PEM, and public key.
            </div>
          ) : null}

          {result ? (
            <>
              <section className="rounded-xl border bg-card">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
                  <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    DNS TXT record name
                  </span>
                  <CopyButton text={result.fqdn} label="Copy name" />
                </div>
                <pre className="overflow-x-auto px-3 py-3 font-mono text-xs leading-relaxed break-all whitespace-pre-wrap">
                  {result.fqdn}
                </pre>
              </section>

              <section className="rounded-xl border bg-card">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
                  <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    TXT record value (quoted strings)
                  </span>
                  <CopyButton text={result.record.quotedRecord} label="Copy TXT value" />
                </div>
                <pre className="max-h-56 overflow-auto px-3 py-3 font-mono text-xs leading-relaxed break-all whitespace-pre-wrap">
                  {result.record.quotedRecord}
                </pre>
                <p className="border-t px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
                  {result.record.quotedChunks.length} quoted string
                  {result.record.quotedChunks.length === 1 ? "" : "s"}, each 255 characters or fewer,
                  forming one TXT record. Some DNS panels accept a single unquoted string.
                </p>
                <div className="border-t px-3 py-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-muted-foreground">
                      Single unquoted value
                    </span>
                    <CopyButton text={result.record.recordValue} label="Copy unquoted value" />
                  </div>
                  <pre className="mt-2 max-h-32 overflow-auto rounded-md bg-muted/50 p-2 font-mono text-[11px] leading-relaxed break-all whitespace-pre-wrap">
                    {result.record.recordValue}
                  </pre>
                </div>
              </section>

              <section className="rounded-xl border border-amber-500/40 bg-card">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/30 px-3 py-2">
                  <span className="text-xs font-medium uppercase tracking-wide text-amber-800 dark:text-amber-300">
                    Private key (PKCS8 PEM)
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    <CopyButton text={result.privateKeyPem} label="Copy private key" />
                    <Button variant="outline" size="sm" onClick={downloadPrivateKey}>
                      <Download aria-hidden />
                      Download PEM
                    </Button>
                  </div>
                </div>
                <pre className="max-h-64 overflow-auto px-3 py-3 font-mono text-[11px] leading-relaxed break-all whitespace-pre-wrap">
                  {result.privateKeyPem}
                </pre>
                <p className="border-t border-amber-500/30 px-3 py-2 text-[11px] leading-relaxed text-amber-800 dark:text-amber-300">
                  Downloads as {result.selector}.private.key.pem. Publish only the public TXT
                  record; keep this private key on your mail server or signing service and never
                  share it.
                </p>
              </section>

              <section className="rounded-xl border bg-card">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
                  <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Public key (SPKI PEM)
                  </span>
                  <CopyButton text={result.publicKeyPem} label="Copy public key" />
                </div>
                <pre className="max-h-48 overflow-auto px-3 py-3 font-mono text-[11px] leading-relaxed break-all whitespace-pre-wrap">
                  {result.publicKeyPem}
                </pre>
                <p className="border-t px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
                  Base64 p= value: <span className="font-mono break-all">{result.publicKeyBase64}</span>
                </p>
              </section>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}