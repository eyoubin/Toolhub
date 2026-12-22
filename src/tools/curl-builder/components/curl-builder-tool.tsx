"use client";

import * as React from "react";
import {
  CircleAlert,
  CodeXml,
  Download,
  Plus,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import {
  buildSnippets,
  HTTP_METHODS,
  MAX_BODY_BYTES,
  MAX_HEADERS,
  MAX_URL_LENGTH,
  type AuthInput,
  type AuthType,
  type BodyType,
  type HttpMethod,
  type Snippet,
  type SnippetId,
  type SnippetsResult,
  type ValidationErrorKind,
} from "../engine";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { CopyButton } from "@/components/shared/copy-button";

interface HeaderRow {
  id: number;
  name: string;
  value: string;
}

const ERROR_LABELS: Record<ValidationErrorKind, string> = {
  "empty-url": "Missing URL",
  "invalid-url": "Invalid URL",
  "unsupported-scheme": "Unsupported URL scheme",
  "invalid-header": "Invalid header",
  "invalid-auth": "Invalid auth",
  "invalid-json": "Invalid JSON body",
  "too-large": "Input too large",
};

const TAB_LABELS: Record<SnippetId, string> = {
  curl: "cURL",
  fetch: "fetch",
  python: "Python",
  httpie: "HTTPie",
};

const DOWNLOAD_EXTENSIONS: Record<SnippetId, string> = {
  curl: "sh",
  fetch: "js",
  python: "py",
  httpie: "http",
};

const DOWNLOAD_MIME_TYPES: Record<SnippetId, string> = {
  curl: "text/x-shellscript;charset=utf-8",
  fetch: "text/javascript;charset=utf-8",
  python: "text/x-python;charset=utf-8",
  httpie: "text/plain;charset=utf-8",
};

const BODY_PLACEHOLDERS: Record<Exclude<BodyType, "none">, string> = {
  json: '{\n  "name": "value"\n}',
  text: "Plain text body",
  form: "key=value&other=value",
};

function toAuthInput(
  type: AuthType,
  username: string,
  password: string,
  token: string,
): AuthInput {
  if (type === "basic") {
    return { type: "basic", username, password };
  }
  if (type === "bearer") {
    return { type: "bearer", token };
  }
  return { type: "none" };
}

export default function CurlBuilderTool() {
  const [method, setMethod] = React.useState<HttpMethod>("GET");
  const [url, setUrl] = React.useState("");
  const [headers, setHeaders] = React.useState<HeaderRow[]>(() => [
    { id: 0, name: "", value: "" },
  ]);
  const nextHeaderId = React.useRef(1);
  const [authType, setAuthType] = React.useState<AuthType>("none");
  const [username, setUsername] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [token, setToken] = React.useState("");
  const [bodyType, setBodyType] = React.useState<BodyType>("none");
  const [bodyContent, setBodyContent] = React.useState("");
  const [followRedirects, setFollowRedirects] = React.useState(false);
  const [activeSnippet, setActiveSnippet] = React.useState<SnippetId>("curl");
  const [submitted, setSubmitted] = React.useState(false);
  const [announce, setAnnounce] = React.useState("");
  const outputRef = React.useRef<HTMLDivElement | null>(null);

  const bodyBytes = React.useMemo(
    () => new TextEncoder().encode(bodyContent).length,
    [bodyContent],
  );

  const result = React.useMemo<SnippetsResult>(
    () =>
      buildSnippets({
        method,
        url,
        headers: headers.map((row) => ({ name: row.name, value: row.value })),
        auth: toAuthInput(authType, username, password, token),
        body: bodyType === "none" ? undefined : { type: bodyType, content: bodyContent },
        followRedirects,
      }),
    [
      method,
      url,
      headers,
      authType,
      username,
      password,
      token,
      bodyType,
      bodyContent,
      followRedirects,
    ],
  );

  const inlineJsonError =
    bodyType === "json" &&
    !result.ok &&
    result.kind === "invalid-json" &&
    (bodyContent.trim() !== "" || submitted)
      ? result.message
      : null;
  const showErrorPanel = !result.ok && (url.trim() !== "" || submitted);

  function updateHeader(id: number, field: "name" | "value", value: string) {
    setHeaders((current) =>
      current.map((row) => (row.id === id ? { ...row, [field]: value } : row)),
    );
  }

  function addHeader() {
    setHeaders((current) => {
      if (current.length >= MAX_HEADERS) {
        return current;
      }
      const row: HeaderRow = { id: nextHeaderId.current, name: "", value: "" };
      nextHeaderId.current += 1;
      return [...current, row];
    });
  }

  function removeHeader(id: number) {
    setHeaders((current) => current.filter((row) => row.id !== id));
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
    if (result.ok) {
      setAnnounce(
        `Generated ${result.snippets.length} request snippets as text. Nothing was sent.`,
      );
      outputRef.current?.scrollIntoView({ block: "nearest" });
    } else {
      setAnnounce(`Error: ${result.message}`);
    }
  }

  function downloadSnippet(snippet: Snippet) {
    const extension = DOWNLOAD_EXTENSIONS[snippet.id];
    const filename = `request.${extension}`;
    const blob = new Blob([snippet.code], {
      type: DOWNLOAD_MIME_TYPES[snippet.id],
    });
    const blobUrl = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = blobUrl;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(blobUrl);
    toast.success(`Saved ${filename}`);
  }

  return (
    <div className="min-w-0 space-y-4">
      <div aria-live="polite" className="sr-only">
        {announce}
      </div>

      <p className="flex items-start gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          Builds text only and sends nothing. No request is made from this page and no
          field leaves your device. Generated snippets can contain secrets such as
          tokens or passwords, so keep them local and review them before sharing.
        </span>
      </p>

      <form
        onSubmit={handleSubmit}
        className="min-w-0 space-y-4 rounded-xl border bg-card p-3 sm:p-4"
      >
        <div className="min-w-0 space-y-1.5">
          <Label htmlFor="curl-url" className="text-xs">
            Method and URL
          </Label>
          <div className="flex min-w-0 flex-col gap-2 sm:flex-row">
            <Select
              value={method}
              onValueChange={(value) => setMethod(value as HttpMethod)}
            >
              <SelectTrigger
                id="curl-method"
                size="sm"
                className="w-full font-mono text-xs sm:w-32"
                aria-label="HTTP method"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {HTTP_METHODS.map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input
              id="curl-url"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              maxLength={MAX_URL_LENGTH}
              placeholder="https://api.example.com/v1/items"
              className="min-w-0 font-mono text-xs"
              spellCheck={false}
              autoComplete="off"
              inputMode="url"
              aria-describedby="curl-url-hint"
            />
          </div>
          <p
            id="curl-url-hint"
            className="text-xs leading-relaxed text-muted-foreground"
          >
            Scheme defaults to https:// when omitted. URLs are capped at{" "}
            {MAX_URL_LENGTH.toLocaleString("en-US")} characters (
            {url.length.toLocaleString("en-US")} used).
          </p>
        </div>

        <fieldset className="min-w-0 space-y-2 rounded-lg border p-3">
          <legend className="px-1 text-xs font-medium">Headers</legend>
          {headers.length === 0 ? (
            <p className="text-xs leading-relaxed text-muted-foreground">
              No headers added.
            </p>
          ) : (
            <div className="min-w-0 space-y-2">
              {headers.map((row, index) => (
                <div
                  key={row.id}
                  className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center"
                >
                  <Input
                    value={row.name}
                    onChange={(event) =>
                      updateHeader(row.id, "name", event.target.value)
                    }
                    placeholder="Header name"
                    aria-label={`Header ${index + 1} name`}
                    className="min-w-0 font-mono text-xs sm:w-44"
                    spellCheck={false}
                    autoComplete="off"
                  />
                  <Input
                    value={row.value}
                    onChange={(event) =>
                      updateHeader(row.id, "value", event.target.value)
                    }
                    placeholder="Header value"
                    aria-label={`Header ${index + 1} value`}
                    className="min-w-0 flex-1 font-mono text-xs"
                    spellCheck={false}
                    autoComplete="off"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => removeHeader(row.id)}
                    aria-label={`Remove header ${index + 1}`}
                    className="self-start sm:self-auto"
                  >
                    <Trash2 aria-hidden />
                  </Button>
                </div>
              ))}
            </div>
          )}
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
            <p className="text-xs leading-relaxed text-muted-foreground">
              Empty rows are ignored. Duplicate names are kept in order. Max{" "}
              {MAX_HEADERS}.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addHeader}
              disabled={headers.length >= MAX_HEADERS}
            >
              <Plus aria-hidden />
              Add header
            </Button>
          </div>
        </fieldset>

        <div className="min-w-0 space-y-3">
          <div className="min-w-0 space-y-1.5">
            <Label htmlFor="curl-auth" className="text-xs">
              Authentication
            </Label>
            <Select
              value={authType}
              onValueChange={(value) => setAuthType(value as AuthType)}
            >
              <SelectTrigger
                id="curl-auth"
                size="sm"
                className="w-full font-mono text-xs sm:w-56"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None</SelectItem>
                <SelectItem value="basic">Basic auth</SelectItem>
                <SelectItem value="bearer">Bearer token</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {authType === "basic" ? (
            <div className="grid min-w-0 gap-2 sm:grid-cols-2">
              <div className="min-w-0 space-y-1.5">
                <Label
                  htmlFor="curl-username"
                  className="text-xs text-muted-foreground"
                >
                  Username
                </Label>
                <Input
                  id="curl-username"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  className="min-w-0 font-mono text-xs"
                  spellCheck={false}
                  autoComplete="off"
                />
              </div>
              <div className="min-w-0 space-y-1.5">
                <Label
                  htmlFor="curl-password"
                  className="text-xs text-muted-foreground"
                >
                  Password (optional)
                </Label>
                <Input
                  id="curl-password"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="min-w-0 font-mono text-xs"
                  spellCheck={false}
                  autoComplete="off"
                />
              </div>
            </div>
          ) : null}

          {authType === "bearer" ? (
            <div className="min-w-0 space-y-1.5">
              <Label
                htmlFor="curl-token"
                className="text-xs text-muted-foreground"
              >
                Bearer token
              </Label>
              <Input
                id="curl-token"
                type="password"
                value={token}
                onChange={(event) => setToken(event.target.value)}
                className="min-w-0 font-mono text-xs"
                spellCheck={false}
                autoComplete="off"
              />
            </div>
          ) : null}
        </div>

        <div className="min-w-0 space-y-3">
          <div className="min-w-0 space-y-1.5">
            <Label htmlFor="curl-body-type" className="text-xs">
              Request body
            </Label>
            <Select
              value={bodyType}
              onValueChange={(value) => setBodyType(value as BodyType)}
            >
              <SelectTrigger
                id="curl-body-type"
                size="sm"
                className="w-full font-mono text-xs sm:w-56"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None</SelectItem>
                <SelectItem value="json">JSON</SelectItem>
                <SelectItem value="text">Plain text</SelectItem>
                <SelectItem value="form">Form (urlencoded)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {bodyType !== "none" ? (
            <div className="min-w-0 space-y-1.5">
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                <Label htmlFor="curl-body" className="text-xs text-muted-foreground">
                  Body content
                </Label>
                <span
                  className={cn(
                    "text-xs tabular-nums",
                    bodyBytes > MAX_BODY_BYTES
                      ? "text-destructive"
                      : "text-muted-foreground",
                  )}
                >
                  {bodyBytes.toLocaleString("en-US")} /{" "}
                  {MAX_BODY_BYTES.toLocaleString("en-US")} bytes
                </span>
              </div>
              <Textarea
                id="curl-body"
                value={bodyContent}
                onChange={(event) => setBodyContent(event.target.value)}
                rows={6}
                maxLength={MAX_BODY_BYTES}
                placeholder={BODY_PLACEHOLDERS[bodyType]}
                className="min-h-28 font-mono text-xs"
                spellCheck={false}
                aria-invalid={inlineJsonError ? true : undefined}
                aria-describedby={
                  inlineJsonError
                    ? "curl-body-hint curl-body-error"
                    : "curl-body-hint"
                }
              />
              {inlineJsonError ? (
                <p
                  id="curl-body-error"
                  role="alert"
                  className="break-words text-xs leading-relaxed text-destructive"
                >
                  {inlineJsonError}
                </p>
              ) : null}
              <p
                id="curl-body-hint"
                className="text-xs leading-relaxed text-muted-foreground"
              >
                Up to 200 KB (204,800 bytes). Content-Type defaults are added unless
                you provide your own Content-Type header.
              </p>
            </div>
          ) : null}
        </div>

        <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
          <div className="flex max-w-full items-center gap-2">
            <Switch
              id="curl-follow-redirects"
              checked={followRedirects}
              onCheckedChange={setFollowRedirects}
            />
            <Label
              htmlFor="curl-follow-redirects"
              className="text-xs leading-snug whitespace-normal"
            >
              Follow redirects (-L, --follow)
            </Label>
          </div>
          <Button type="submit" className="w-full sm:w-auto">
            <CodeXml aria-hidden />
            Build snippets
          </Button>
        </div>
      </form>

      {showErrorPanel && !result.ok ? (
        <div
          role="alert"
          className="rounded-xl border border-destructive/40 bg-destructive/5 p-4"
        >
          <div className="flex items-start gap-2">
            <CircleAlert
              className="mt-0.5 size-4 shrink-0 text-destructive"
              aria-hidden
            />
            <div className="min-w-0 space-y-1">
              <p className="text-sm font-medium text-destructive">
                {ERROR_LABELS[result.kind]}
              </p>
              <p className="break-words text-sm leading-relaxed text-muted-foreground">
                {result.message}
              </p>
            </div>
          </div>
        </div>
      ) : null}

      {!result.ok && !showErrorPanel ? (
        <p className="rounded-xl border border-dashed px-4 py-6 text-center text-xs leading-relaxed text-muted-foreground">
          Enter a URL to generate cURL, JavaScript fetch, Python requests, and HTTPie
          snippets. Nothing is sent.
        </p>
      ) : null}

      {result.ok ? (
        <div ref={outputRef} className="min-w-0 space-y-3">
          {result.warnings.length > 0 ? (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-900 dark:text-amber-200">
              <p className="font-medium">Warnings</p>
              <ul className="mt-1 list-disc space-y-1 pl-4">
                {result.warnings.map((warning) => (
                  <li key={warning} className="break-words">
                    {warning}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <Tabs
            value={activeSnippet}
            onValueChange={(value) => setActiveSnippet(value as SnippetId)}
            className="min-w-0"
          >
            <div className="min-w-0 overflow-hidden rounded-xl border bg-card">
              <div className="border-b p-2">
                <TabsList className="max-w-full justify-start overflow-x-auto">
                  {result.snippets.map((snippet) => (
                    <TabsTrigger
                      key={snippet.id}
                      value={snippet.id}
                      className="px-2 text-xs sm:text-sm"
                    >
                      {TAB_LABELS[snippet.id]}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </div>
              {result.snippets.map((snippet) => {
                const extension = DOWNLOAD_EXTENSIONS[snippet.id];
                return (
                  <TabsContent
                    key={snippet.id}
                    value={snippet.id}
                    className="min-w-0"
                  >
                    <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
                      <span className="min-w-0 break-words text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        {snippet.label} ({snippet.language})
                      </span>
                      <div className="flex flex-wrap items-center gap-1">
                        <CopyButton
                          text={snippet.code}
                          label={`Copy ${TAB_LABELS[snippet.id]}`}
                        />
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => downloadSnippet(snippet)}
                          aria-label={`Download ${snippet.label} as ${extension}`}
                        >
                          <Download aria-hidden />
                          Download .{extension}
                        </Button>
                      </div>
                    </div>
                    <div className="min-w-0 max-w-full overflow-x-auto">
                      <pre
                        className="w-max min-w-full whitespace-pre p-3 font-mono text-xs leading-relaxed"
                        tabIndex={0}
                        aria-label={`Generated ${snippet.label} snippet`}
                      >
                        {snippet.code}
                      </pre>
                    </div>
                    <div className="border-t px-3 py-1.5 text-xs text-muted-foreground">
                      {snippet.code.length.toLocaleString("en-US")} characters | text
                      only, never executed here
                    </div>
                  </TabsContent>
                );
              })}
            </div>
          </Tabs>

          <p className="text-xs leading-relaxed text-muted-foreground">
            Snippets are plain text. Review URLs, headers, and secrets before running
            them in your own terminal or codebase.
          </p>
        </div>
      ) : null}
    </div>
  );
}